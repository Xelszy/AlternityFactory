import JSZip from 'jszip';

// Inline Python file contents (browser-compatible - no fs module needed)
const PYTHON_FILES = {
    'worldState.py': `"""
World State Schema & Store

Manages explicit world state for object permanence and occlusion tracking.
This is the source of truth for what exists in the scene.
"""

from typing import List, Dict, Optional, Literal
from dataclasses import dataclass, field
from datetime import datetime
import json

ObjectStatus = Literal['present', 'occluded', 'removed']

@dataclass
class CameraState:
    type: Literal['static', 'moving']
    pose: str
    fov: Optional[float] = None

@dataclass
class WorldObject:
    id: str
    object_class: str
    position: tuple[float, float]
    status: ObjectStatus
    confidence: float
    supporting_object: Optional[str] = None
    last_seen: Optional[float] = None
    metadata: Dict = field(default_factory=dict)

@dataclass
class WorldState:
    scene_id: str
    camera: CameraState
    objects: List[WorldObject]
    timestamp: float
    frame_number: int = 0

class WorldStateStore:
    def __init__(self):
        self.states: Dict[str, WorldState] = {}
        self.current_scene_id: Optional[str] = None
    
    def get_or_create_state(self, scene_id: str, camera: CameraState) -> WorldState:
        if scene_id not in self.states:
            new_state = WorldState(
                scene_id=scene_id, camera=camera, objects=[],
                timestamp=datetime.now().timestamp(), frame_number=0
            )
            self.states[scene_id] = new_state
        self.current_scene_id = scene_id
        return self.states[scene_id]
    
    def get_current_state(self) -> Optional[WorldState]:
        if not self.current_scene_id:
            return None
        return self.states.get(self.current_scene_id)
    
    def update_state(self, scene_id: str, state: WorldState):
        state.timestamp = datetime.now().timestamp()
        self.states[scene_id] = state
    
    def get_objects_by_status(self, scene_id: str, status: ObjectStatus) -> List[WorldObject]:
        state = self.states.get(scene_id)
        return [obj for obj in state.objects if obj.status == status] if state else []
    
    def get_state_summary(self, scene_id: str) -> str:
        state = self.states.get(scene_id)
        if not state:
            return 'No state found'
        visible = len(self.get_objects_by_status(scene_id, 'present'))
        occluded = len(self.get_objects_by_status(scene_id, 'occluded'))
        removed = len(self.get_objects_by_status(scene_id, 'removed'))
        return f"Scene {scene_id}: {visible} visible, {occluded} occluded, {removed} removed"

world_state_store = WorldStateStore()
`,

    'occlusionRules.py': `"""Occlusion Rules - Domain-specific rules for object relationships"""
from typing import List, Dict, Optional
from dataclasses import dataclass

@dataclass
class OcclusionRule:
    requires: Optional[List[str]] = None
    occludes: Optional[List[str]] = None
    reveals: Optional[List[str]] = None

OCCLUSION_RULES: Dict[str, OcclusionRule] = {
    'seated_person': OcclusionRule(requires=['chair', 'seat'], occludes=['chair_base', 'chair_legs']),
    'standing_person': OcclusionRule(reveals=['chair', 'seat']),
    'lying_person': OcclusionRule(requires=['bed', 'couch'], occludes=['bed_surface']),
}

class PermanenceRules:
    UNSEEN_FRAME_THRESHOLD = 3
    MIN_CONFIDENCE_FOR_PERSISTENCE = 0.6
    PERSISTENT_CLASSES = ['furniture', 'chair', 'table', 'bed', 'wall', 'door', 'window', 'floor']
    TRANSIENT_CLASSES = ['shadow', 'reflection', 'light_ray', 'particle']

def is_persistent_object(object_class: str) -> bool:
    return any(p.lower() in object_class.lower() for p in PermanenceRules.PERSISTENT_CLASSES)

def should_persist_object(object_class: str, frames_unseen: int, confidence: float) -> bool:
    if any(t.lower() in object_class.lower() for t in PermanenceRules.TRANSIENT_CLASSES):
        return False
    if is_persistent_object(object_class):
        return confidence >= PermanenceRules.MIN_CONFIDENCE_FOR_PERSISTENCE
    return frames_unseen < PermanenceRules.UNSEEN_FRAME_THRESHOLD and confidence >= PermanenceRules.MIN_CONFIDENCE_FOR_PERSISTENCE
`,

    'perceptionLayer.py': `"""Perception Layer - Vision-based object detection only"""
from typing import List, Optional
from dataclasses import dataclass
import json, re
from datetime import datetime

@dataclass
class DetectedObject:
    object_class: str
    position: tuple[float, float]
    confidence: float
    pose: Optional[str] = None

@dataclass  
class PerceptionResult:
    visible_objects: List[DetectedObject]
    analysis_timestamp: float
    model_used: str

class PerceptionLayer:
    def __init__(self, model_name: str = 'gemini-2.5-flash'):
        self.model_name = model_name
    
    async def detect_visible_objects(self, image_bytes: bytes, client, scene_context: Optional[str] = None):
        from google.genai import types
        prompt = "Detect visible objects. Return JSON: {\\"visible_objects\\": [{\\"class\\": str, \\"position\\": [x,y], \\"confidence\\": float}]}"
        try:
            image_part = types.Part.from_bytes(data=image_bytes, mime_type="image/png")
            response = await client.aio.models.generate_content(
                model=self.model_name, contents=[prompt, image_part],
                config=types.GenerateContentConfig(temperature=0.0, response_mime_type='application/json')
            )
            result = json.loads(response.text.strip())
            detected = [DetectedObject(obj.get('class','unknown'), tuple(obj.get('position',[0.5,0.5])), 
                        obj.get('confidence',0.5), obj.get('pose')) for obj in result.get('visible_objects',[])]
            return PerceptionResult(detected, datetime.now().timestamp(), self.model_name)
        except Exception as e:
            print(f"Perception error: {e}")
            return PerceptionResult([], datetime.now().timestamp(), self.model_name)
`,

    'stateEngine.py': `"""State Engine - Deterministic state updates"""
from typing import List, Optional, Literal
from dataclasses import dataclass
from datetime import datetime
from worldState import WorldState, WorldObject

@dataclass
class StateChange:
    action: Literal['add', 'update', 'remove', 'occlusion_change']
    object_id: Optional[str] = None
    object_class: Optional[str] = None
    new_status: Optional[str] = None
    new_position: Optional[tuple[float, float]] = None
    new_confidence: Optional[float] = None
    reasoning: Optional[str] = None

class StateEngine:
    def apply_changes(self, current_state: WorldState, changes: List[StateChange]) -> WorldState:
        new_state = WorldState(
            scene_id=current_state.scene_id, camera=current_state.camera,
            objects=current_state.objects.copy(), timestamp=datetime.now().timestamp(),
            frame_number=(current_state.frame_number or 0) + 1
        )
        for change in changes:
            if change.action == 'add':
                obj = WorldObject(
                    id=change.object_id or f"{change.object_class}_{int(datetime.now().timestamp())}",
                    object_class=change.object_class, position=change.new_position or (0.5,0.5),
                    status=change.new_status or 'present', confidence=change.new_confidence or 0.8
                )
                new_state.objects.append(obj)
            elif change.action == 'update':
                for obj in new_state.objects:
                    if obj.id == change.object_id:
                        if change.new_status: obj.status = change.new_status
                        if change.new_position: obj.position = change.new_position
                        if change.new_confidence: obj.confidence = change.new_confidence
                        break
        return new_state
    
    def validate_consistency(self, state: WorldState):
        errors, warnings = [], []
        for obj in state.objects:
            if obj.confidence < 0 or obj.confidence > 1:
                errors.append(f"Invalid confidence: {obj.confidence}")
            x, y = obj.position
            if x < 0 or x > 1 or y < 0 or y > 1:
                errors.append(f"Invalid position: [{x}, {y}]")
        return {'valid': len(errors)==0, 'errors': errors, 'warnings': warnings}
`,

    'judgeAgent.py': `"""Judge Agent - World reasoning"""
from typing import List, Optional
from dataclasses import dataclass
import json, re
from worldState import WorldState
from perceptionLayer import DetectedObject
from stateEngine import StateChange

@dataclass
class JudgeInput:
    visible_objects: List[DetectedObject]
    world_state: WorldState
    scene_context: str
    user_instruction: Optional[str] = None

@dataclass
class JudgeDecision:
    state_changes: List[StateChange]
    reasoning: str
    confidence: float
    issues: List[str]

class JudgeAgent:
    def __init__(self, client, model_name: str = 'gemini-2.5-pro'):
        self.client = client
        self.model_name = model_name
    
    async def reason_about_world(self, input_data: JudgeInput) -> JudgeDecision:
        from google.genai import types
        prompt = f"Analyze world consistency. Visible: {[o.object_class for o in input_data.visible_objects]}. Return JSON with state_changes, reasoning, confidence, issues."
        try:
            response = await self.client.aio.models.generate_content(
                model=self.model_name, contents=[prompt],
                config=types.GenerateContentConfig(temperature=0.1, response_mime_type='application/json')
            )
            result = json.loads(response.text.strip())
            changes = [StateChange(**c) for c in result.get('state_changes',[])]
            return JudgeDecision(changes, result.get('reasoning',''), result.get('confidence',0.5), result.get('issues',[]))
        except Exception as e:
            return JudgeDecision([], f"Error: {e}", 0.0, ['Judge failed'])
`,

    'worldAwareIntegration.py': `"""World-Aware Agent Integration - Main entry point"""
from typing import Optional
from dataclasses import dataclass
from worldState import world_state_store, WorldState, CameraState
from perceptionLayer import PerceptionLayer
from judgeAgent import JudgeAgent, JudgeInput
from stateEngine import StateEngine

@dataclass
class WorldAwareValidationResult:
    is_valid: bool
    score: float
    issues: list
    world_state: WorldState
    judge_decision: any

class WorldAwareAgent:
    def __init__(self, client, judge_model: str = 'gemini-2.5-pro'):
        self.perception = PerceptionLayer('gemini-2.5-flash')
        self.judge = JudgeAgent(client, judge_model)
        self.state_engine = StateEngine()
        self.current_scene_id: Optional[str] = None
    
    def initialize_scene(self, scene_id: str, setting: str, camera=None):
        if camera is None:
            camera = CameraState(type='static', pose='front')
        self.current_scene_id = scene_id
        world_state_store.get_or_create_state(scene_id, camera)
    
    async def validate_with_world_reasoning(self, image_bytes: bytes, client, scene_context: str, user_instruction=None):
        if not self.current_scene_id:
            self.initialize_scene('default_scene', scene_context)
        
        perception = await self.perception.detect_visible_objects(image_bytes, client, scene_context)
        current_state = world_state_store.get_current_state()
        judge_input = JudgeInput(perception.visible_objects, current_state, scene_context, user_instruction)
        decision = await self.judge.reason_about_world(judge_input)
        
        if decision.state_changes:
            updated = self.state_engine.apply_changes(current_state, decision.state_changes)
            world_state_store.update_state(self.current_scene_id, updated)
        else:
            updated = current_state
        
        score = decision.confidence
        is_valid = score >= 0.80 and len(decision.issues) == 0
        return WorldAwareValidationResult(is_valid, score, decision.issues, updated, decision)
`
};

/**
 * Create ZIP package containing generated Python script and all dependencies
 * BROWSER-COMPATIBLE VERSION (no fs module)
 */
export async function createGeneratorPackage(generatedCode: string): Promise<Blob> {
    const zip = new JSZip();

    // Add main generated script
    zip.file('generator_v11_biometric_RESTORED.py', generatedCode);

    // Add services folder with inline Python files
    const servicesFolder = zip.folder('services');

    if (!servicesFolder) {
        throw new Error('Failed to create services folder in ZIP');
    }

    // Add all Python support files (from inline content)
    for (const [filename, content] of Object.entries(PYTHON_FILES)) {
        servicesFolder.file(filename, content);
    }

    // Add README
    const readme = `# AI Generator V11.0 - World-Aware Agent System

## Quick Start

### Google Colab:
\`\`\`python
# 1. Extract ZIP and upload to Colab
# 2. Add services to path
import sys
sys.path.append('/content/services')

# 3. Run generator
!python generator_v11_biometric_RESTORED.py
\`\`\`

### Local:
\`\`\`bash
python generator_v11_biometric_RESTORED.py
\`\`\`

## Requirements
- Python 3.10+
- google-genai
- PIL/Pillow
- numpy

## Features
✅ Object permanence tracking
✅ Occlusion handling
✅ Face verification (Judge D)
✅ 4-Judge ensemble validation
`;

    zip.file('README.md', readme);

    // Generate ZIP blob
    const blob = await zip.generateAsync({ type: 'blob' });
    return blob;
}
