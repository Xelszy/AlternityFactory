"""
World-Aware Agent Integration

Integration layer that connects the World-Aware Agent system
with the existing Gemini service architecture.

This is the main entry point that replaces JUDGE_C_MODEL.
"""

from typing import Dict, List, Optional, Any
from dataclasses import dataclass
from datetime import datetime

from worldState import worldStateStore, WorldState, CameraState, world_state_store
from perceptionLayer import PerceptionLayer, DetectedObject
from judgeAgent import JudgeAgent, JudgeDecision, JudgeInput
from stateEngine import StateEngine, StateChange

@dataclass
class WorldAwareValidationResult:
    is_valid: bool
    score: float
    issues: List[str]
    world_state: WorldState
    judge_decision: JudgeDecision

class WorldAwareAgent:
    """
    World-Aware Agent Integration
    Replaces JUDGE_C_MODEL with comprehensive world reasoning
    """
    
    def __init__(self, client: Any, judge_model: str = 'gemini-2.5-pro'):
        self.perception = PerceptionLayer('gemini-2.5-flash')
        self.judge = JudgeAgent(client, judge_model)
        self.state_engine = StateEngine()
        self.current_scene_id: Optional[str] = None
    
    def initialize_scene(
        self,
        scene_id: str,
        setting: str,
        camera: Optional[CameraState] = None
    ):
        """Initialize world state for a scene"""
        if camera is None:
            camera = CameraState(type='static', pose='front')
        
        self.current_scene_id = scene_id
        world_state_store.get_or_create_state(scene_id, camera)
        print(f"   [🌍 World] Initialized scene: {scene_id}")
    
    async def validate_with_world_reasoning(
        self,
        image_bytes: bytes,
        client: Any,
        scene_context: str,
        user_instruction: Optional[str] = None
    ) -> WorldAwareValidationResult:
        """
        Validate image with world-aware reasoning
        This replaces the JUDGE_C_MODEL functionality
        """
        if not self.current_scene_id:
            print("[⚠️ World] No scene initialized, creating default")
            self.initialize_scene('default_scene', scene_context)
        
        scene_id = self.current_scene_id
        
        print(f"   [🌍 World] Validating scene {scene_id}...")
        
        try:
            # Step 1: Perception - Detect visible objects
            print(f"   [👁️ Perception] Analyzing...")
            perception_result = await self.perception.detect_visible_objects(
                image_bytes,
                client,
                scene_context
            )
            
            visible_count = len(perception_result.visible_objects)
            print(f"   [👁️ Perception] Found {visible_count} visible objects")
            
            # Step 2: Get current world state
            current_state = world_state_store.get_current_state()
            if not current_state:
                raise Exception('World state not found')
            
            # Step 3: Judge Agent - Reason about world consistency
            print(f"   [🕵️ Judge] Reasoning...")
            judge_input = JudgeInput(
                visible_objects=perception_result.visible_objects,
                world_state=current_state,
                scene_context=scene_context,
                user_instruction=user_instruction,
                previous_frames_count=current_state.frame_number
            )
            judge_decision = await self.judge.reason_about_world(judge_input)
            
            print(f"   [🕵️ Judge] Confidence: {judge_decision.confidence:.2f}")
            if judge_decision.state_changes:
                print(f"   [🕵️ Judge] Proposed {len(judge_decision.state_changes)} state changes")
            
            # Step 4: Apply state changes via StateEngine
            updated_state = current_state
            if judge_decision.state_changes:
                print(f"   [⚙️ Engine] Applying state changes...")
                updated_state = self.state_engine.apply_changes(
                    current_state,
                    judge_decision.state_changes
                )
                
                # Validate consistency
                validation = self.state_engine.validate_consistency(updated_state)
                if not validation.valid:
                    print(f"   [⚠️ Engine] Validation errors: {validation.errors}")
                    judge_decision.issues.extend(validation.errors)
                if validation.warnings:
                    print(f"   [⚠️ Engine] Warnings: {validation.warnings}")
                
                # Update world state store
                world_state_store.update_state(scene_id, updated_state)
                print(f"   [✅ Engine] State updated")
            
            # Step 5: Calculate validation score
            score = self._calculate_validation_score(
                judge_decision,
                perception_result.visible_objects,
                updated_state
            )
            
            is_valid = (
                score >= 0.80 and
                len(judge_decision.issues) == 0 and
                judge_decision.confidence >= 0.7
            )
            
            print(f"   [🌍 World] Score: {score:.2f}, Valid: {'✅' if is_valid else '❌'}")
            
            return WorldAwareValidationResult(
                is_valid=is_valid,
                score=score,
                issues=judge_decision.issues,
                world_state=updated_state,
                judge_decision=judge_decision
            )
            
        except Exception as e:
            print(f"   [❌ World] Validation failed: {e}")
            
            current_state = world_state_store.get_current_state()
            if not current_state:
                current_state = world_state_store.get_or_create_state(
                    self.current_scene_id,
                    CameraState(type='static', pose='front')
                )
            
            return WorldAwareValidationResult(
                is_valid=False,
                score=0.0,
                issues=[f"World validation error: {e}"],
                world_state=current_state,
                judge_decision=JudgeDecision(
                    state_changes=[],
                    reasoning='Error occurred',
                    confidence=0.0,
                    issues=[str(e)]
                )
            )
    
    def _calculate_validation_score(
        self,
        decision: JudgeDecision,
        visible_objects: List[DetectedObject],
        world_state: WorldState
    ) -> float:
        """Calculate validation score based on judge decision and consistency"""
        # Base score from judge confidence
        score = decision.confidence
        
        # Penalty for issues
        issue_penalty = min(len(decision.issues) * 0.1, 0.3)
        score -= issue_penalty
        
        # Bonus for object consistency
        visible_count = len(visible_objects)
        world_present_count = len([
            obj for obj in world_state.objects
            if obj.status == 'present'
        ])
        
        if visible_count > 0 and world_present_count > 0:
            consistency = min(visible_count, world_present_count) / max(visible_count, world_present_count)
            score = (score + consistency) / 2
        
        return max(0.0, min(1.0, score))
    
    def get_memory_context(self, scene_id: str) -> str:
        """Get memory context for scene (backward compatible with old system)"""
        state = world_state_store.get_current_state()
        if not state or not state.objects:
            return ''
        
        present_objects = [obj for obj in state.objects if obj.status == 'present']
        occluded_objects = [obj for obj in state.objects if obj.status == 'occluded']
        
        if not present_objects and not occluded_objects:
            return ''
        
        context = '\n🔒 WORLD STATE CONSISTENCY:\n'
        
        if present_objects:
            context += '\n✅ PRESENT OBJECTS:\n'
            for obj in present_objects[:5]:
                context += f"  • {obj.object_class} at [{obj.position[0]:.2f}, {obj.position[1]:.2f}]\n"
        
        if occluded_objects:
            context += '\n👻 OCCLUDED OBJECTS (still exist, maintain in scene):\n'
            for obj in occluded_objects[:3]:
                behind = obj.supporting_object or 'unknown'
                context += f"  • {obj.object_class} (behind {behind})\n"
        
        return context
    
    async def extract_scene_metadata(
        self,
        image_bytes: bytes,
        client: Any,
        scene_num: int,
        setting_name: str,
        prompt: str
    ) -> Dict:
        """Extract and store scene metadata (backward compatible)"""
        try:
            # Use perception layer to detect objects
            result = await self.perception.detect_visible_objects(
                image_bytes,
                client,
                f"Scene {scene_num}: {setting_name}. {prompt}"
            )
            
            # Convert to state changes and apply
            changes = [
                StateChange(
                    action='add',
                    object_class=obj.object_class,
                    new_position=obj.position,
                    new_confidence=obj.confidence,
                    new_status='present',
                    metadata={'scene_num': scene_num, 'setting': setting_name}
                )
                for obj in result.visible_objects
            ]
            
            if changes and self.current_scene_id:
                current_state = world_state_store.get_current_state()
                if current_state:
                    updated_state = self.state_engine.applyChanges(current_state, changes)
                    world_state_store.update_state(self.current_scene_id, updated_state)
            
            print(f"   [🧠 Memory] Stored {len(result.visible_objects)} objects")
            
            # Return metadata in old format for compatibility
            return {
                'objects': [
                    {
                        'name': obj.object_class,
                        'position': f"[{obj.position[0]:.2f}, {obj.position[1]:.2f}]",
                        'desc': obj.pose or 'detected object'
                    }
                    for obj in result.visible_objects
                ]
            }
            
        except Exception as e:
            print(f"   [⚠️ Memory] Extraction failed: {e}")
            return {'objects': []}
    
    def get_state_summary(self) -> str:
        """Get world state summary for debugging"""
        if not self.current_scene_id:
            return 'No active scene'
        return world_state_store.get_state_summary(self.current_scene_id)
    
    def reset(self):
        """Reset world state"""
        world_state_store.clear()
        self.current_scene_id = None
        print('   [🌍 World] State reset')
    
    def export_state(self) -> str:
        """Export current world state"""
        if not self.current_scene_id:
            return '{}'
        return world_state_store.export_state(self.current_scene_id)
