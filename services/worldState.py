"""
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
    position: tuple[float, float]  # Normalized coordinates [0-1]
    status: ObjectStatus
    confidence: float  # 0.0-1.0
    supporting_object: Optional[str] = None  # ID of object this one is on/behind
    last_seen: Optional[float] = None  # Timestamp
    metadata: Dict = field(default_factory=dict)

@dataclass
class WorldState:
    scene_id: str
    camera: CameraState
    objects: List[WorldObject]
    timestamp: float
    frame_number: int = 0

class WorldStateStore:
    """Persistent storage for scene state across frames"""
    
    def __init__(self):
        self.states: Dict[str, WorldState] = {}
        self.current_scene_id: Optional[str] = None
    
    def get_or_create_state(self, scene_id: str, camera: CameraState) -> WorldState:
        """Initialize or get world state for a scene"""
        if scene_id not in self.states:
            new_state = WorldState(
                scene_id=scene_id,
                camera=camera,
                objects=[],
                timestamp=datetime.now().timestamp(),
                frame_number=0
            )
            self.states[scene_id] = new_state
        
        self.current_scene_id = scene_id
        return self.states[scene_id]
    
    def get_current_state(self) -> Optional[WorldState]:
        """Get current world state"""
        if not self.current_scene_id:
            return None
        return self.states.get(self.current_scene_id)
    
    def update_state(self, scene_id: str, state: WorldState):
        """Update world state"""
        state.timestamp = datetime.now().timestamp()
        self.states[scene_id] = state
    
    def get_object(self, scene_id: str, object_id: str) -> Optional[WorldObject]:
        """Get object by ID"""
        state = self.states.get(scene_id)
        if not state:
            return None
        
        for obj in state.objects:
            if obj.id == object_id:
                return obj
        return None
    
    def upsert_object(self, scene_id: str, obj: WorldObject):
        """Add or update object in world state"""
        state = self.states.get(scene_id)
        if not state:
            print(f"⚠️ Scene {scene_id} not found, creating new state")
            self.get_or_create_state(scene_id, CameraState(type='static', pose='front'))
            return self.upsert_object(scene_id, obj)
        
        # Find existing object
        existing_idx = None
        for i, existing_obj in enumerate(state.objects):
            if existing_obj.id == obj.id:
                existing_idx = i
                break
        
        obj.last_seen = datetime.now().timestamp()
        
        if existing_idx is not None:
            # Update existing
            state.objects[existing_idx] = obj
        else:
            # Add new
            state.objects.append(obj)
        
        self.update_state(scene_id, state)
    
    def remove_object(self, scene_id: str, object_id: str):
        """Remove object from world state"""
        state = self.states.get(scene_id)
        if not state:
            return
        
        for obj in state.objects:
            if obj.id == object_id:
                obj.status = 'removed'
                obj.last_seen = datetime.now().timestamp()
                break
        
        self.update_state(scene_id, state)
    
    def get_objects_by_status(self, scene_id: str, status: ObjectStatus) -> List[WorldObject]:
        """Get all objects with specific status"""
        state = self.states.get(scene_id)
        if not state:
            return []
        
        return [obj for obj in state.objects if obj.status == status]
    
    def get_visible_objects(self, scene_id: str) -> List[WorldObject]:
        """Get visible objects (present status)"""
        return self.get_objects_by_status(scene_id, 'present')
    
    def get_occluded_objects(self, scene_id: str) -> List[WorldObject]:
        """Get occluded objects"""
        return self.get_objects_by_status(scene_id, 'occluded')
    
    def export_state(self, scene_id: str) -> str:
        """Export state as JSON"""
        state = self.states.get(scene_id)
        if not state:
            return '{}'
        
        # Convert to dict for JSON serialization
        state_dict = {
            'scene_id': state.scene_id,
            'camera': {
                'type': state.camera.type,
                'pose': state.camera.pose,
                'fov': state.camera.fov
            },
            'objects': [
                {
                    'id': obj.id,
                    'class': obj.object_class,
                    'position': list(obj.position),
                    'status': obj.status,
                    'confidence': obj.confidence,
                    'supporting_object': obj.supporting_object,
                    'last_seen': obj.last_seen,
                    'metadata': obj.metadata
                }
                for obj in state.objects
            ],
            'timestamp': state.timestamp,
            'frame_number': state.frame_number
        }
        
        return json.dumps(state_dict, indent=2)
    
    def import_state(self, json_str: str):
        """Import state from JSON"""
        try:
            data = json.loads(json_str)
            
            # Reconstruct objects
            objects = []
            for obj_data in data.get('objects', []):
                obj = WorldObject(
                    id=obj_data['id'],
                    object_class=obj_data['class'],
                    position=tuple(obj_data['position']),
                    status=obj_data['status'],
                    confidence=obj_data['confidence'],
                    supporting_object=obj_data.get('supporting_object'),
                    last_seen=obj_data.get('last_seen'),
                    metadata=obj_data.get('metadata', {})
                )
                objects.append(obj)
            
            # Reconstruct camera
            camera_data = data['camera']
            camera = CameraState(
                type=camera_data['type'],
                pose=camera_data['pose'],
                fov=camera_data.get('fov')
            )
            
            # Create state
            state = WorldState(
                scene_id=data['scene_id'],
                camera=camera,
                objects=objects,
                timestamp=data['timestamp'],
                frame_number=data.get('frame_number', 0)
            )
            
            self.states[state.scene_id] = state
            
        except Exception as e:
            print(f"❌ Failed to import world state: {e}")
    
    def clear(self):
        """Clear all states"""
        self.states.clear()
        self.current_scene_id = None
    
    def get_state_summary(self, scene_id: str) -> str:
        """Get state summary for logging"""
        state = self.states.get(scene_id)
        if not state:
            return 'No state found'
        
        visible = len(self.get_visible_objects(scene_id))
        occluded = len(self.get_occluded_objects(scene_id))
        removed = len(self.get_objects_by_status(scene_id, 'removed'))
        
        return f"Scene {scene_id}: {visible} visible, {occluded} occluded, {removed} removed"

# Singleton instance
world_state_store = WorldStateStore()
