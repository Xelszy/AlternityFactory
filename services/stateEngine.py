"""
State Engine

Deterministic state update logic (non-LLM).
Applies state changes from the Judge Agent to the World State.
"""

from typing import List, Dict, Optional, Literal
from dataclasses import dataclass
from datetime import datetime
import math

from worldState import WorldState, WorldObject, ObjectStatus, world_state_store
from occlusionRules import is_persistent_object, should_persist_object

@dataclass
class StateChange:
    action: Literal['add', 'update', 'remove', 'occlusion_change']
    object_id: Optional[str] = None
    object_class: Optional[str] = None
    new_status: Optional[ObjectStatus] = None
    new_position: Optional[tuple[float, float]] = None
    new_confidence: Optional[float] = None
    supporting_object: Optional[str] = None
    metadata: Optional[Dict] = None
    reasoning: Optional[str] = None

@dataclass
class ValidationResult:
    valid: bool
    errors: List[str]
    warnings: List[str]

class StateEngine:
    """World State Update Engine"""
    
    def apply_changes(
        self,
        current_state: WorldState,
        changes: List[StateChange]
    ) -> WorldState:
        """Apply state changes to world state"""
        # Clone state to avoid mutations
        new_state = WorldState(
            scene_id=current_state.scene_id,
            camera=current_state.camera,
            objects=current_state.objects.copy(),
            timestamp=datetime.now().timestamp(),
            frame_number=(current_state.frame_number or 0) + 1
        )
        
        # Apply each change
        for change in changes:
            if change.action == 'add':
                self._handle_add(new_state, change)
            elif change.action == 'update':
                self._handle_update(new_state, change)
            elif change.action == 'remove':
                self._handle_remove(new_state, change)
            elif change.action == 'occlusion_change':
                self._handle_occlusion_change(new_state, change)
        
        return new_state
    
    def _handle_add(self, state: WorldState, change: StateChange):
        """Add new object to state"""
        if not change.object_class:
            print("⚠️ Cannot add object without class")
            return
        
        object_id = change.object_id or f"{change.object_class}_{int(datetime.now().timestamp())}"
        
        # Check if object already exists
        existing = next((obj for obj in state.objects if obj.id == object_id), None)
        if existing:
            print(f"⚠️ Object {object_id} already exists, updating instead")
            self._handle_update(state, change)
            return
        
        new_object = WorldObject(
            id=object_id,
            object_class=change.object_class,
            position=change.new_position or (0.5, 0.5),
            status=change.new_status or 'present',
            confidence=change.new_confidence or 0.8,
            supporting_object=change.supporting_object,
            last_seen=datetime.now().timestamp(),
            metadata=change.metadata or {}
        )
        
        state.objects.append(new_object)
    
    def _handle_update(self, state: WorldState, change: StateChange):
        """Update existing object"""
        obj = next(
            (o for o in state.objects 
             if o.id == change.object_id or o.object_class == change.object_class),
            None
        )
        
        if not obj:
            print(f"⚠️ Object not found for update: {change}")
            return
        
        # Update properties
        if change.new_status is not None:
            obj.status = change.new_status
        if change.new_position is not None:
            obj.position = change.new_position
        if change.new_confidence is not None:
            obj.confidence = change.new_confidence
        if change.supporting_object is not None:
            obj.supporting_object = change.supporting_object
        if change.metadata is not None:
            obj.metadata.update(change.metadata)
        
        obj.last_seen = datetime.now().timestamp()
    
    def _handle_remove(self, state: WorldState, change: StateChange):
        """Remove object from state"""
        if not change.object_id and not change.object_class:
            print("⚠️ Cannot remove object without ID or class")
            return
        
        obj = next(
            (o for o in state.objects 
             if o.id == change.object_id or o.object_class == change.object_class),
            None
        )
        
        if obj:
            obj.status = 'removed'
            obj.last_seen = datetime.now().timestamp()
    
    def _handle_occlusion_change(self, state: WorldState, change: StateChange):
        """Handle occlusion state change"""
        obj = next(
            (o for o in state.objects 
             if o.id == change.object_id or o.object_class == change.object_class),
            None
        )
        
        if not obj:
            print(f"⚠️ Object not found for occlusion change: {change}")
            return
        
        # Toggle between present and occluded
        if change.new_status == 'occluded':
            obj.status = 'occluded'
            if change.supporting_object:
                obj.supporting_object = change.supporting_object
        elif change.new_status == 'present':
            obj.status = 'present'
            obj.supporting_object = None
        
        obj.last_seen = datetime.now().timestamp()
    
    def validate_consistency(self, state: WorldState) -> ValidationResult:
        """Validate state consistency"""
        errors = []
        warnings = []
        
        # Check for logical contradictions
        for obj in state.objects:
            # Check confidence bounds
            if obj.confidence < 0 or obj.confidence > 1:
                errors.append(f"Object {obj.id} has invalid confidence: {obj.confidence}")
            
            # Check position bounds
            x, y = obj.position
            if x < 0 or x > 1 or y < 0 or y > 1:
                errors.append(f"Object {obj.id} has invalid position: [{x}, {y}]")
            
            # Check supporting object exists
            if obj.supporting_object:
                support_exists = any(o.id == obj.supporting_object for o in state.objects)
                if not support_exists:
                    warnings.append(
                        f"Object {obj.id} references non-existent supporting object: {obj.supporting_object}"
                    )
            
            # Check for persistent objects marked as removed
            if is_persistent_object(obj.object_class) and obj.status == 'removed':
                warnings.append(
                    f"Persistent object {obj.id} ({obj.object_class}) marked as removed - verify intentional"
                )
        
        return ValidationResult(
            valid=len(errors) == 0,
            errors=errors,
            warnings=warnings
        )
    
    def prune_removed_objects(
        self,
        state: WorldState,
        max_age: float = 60.0  # 1 minute
    ) -> WorldState:
        """Prune old removed objects to keep state clean"""
        now = datetime.now().timestamp()
        
        new_objects = [
            obj for obj in state.objects
            if obj.status != 'removed' or (now - (obj.last_seen or now)) < max_age
        ]
        
        return WorldState(
            scene_id=state.scene_id,
            camera=state.camera,
            objects=new_objects,
            timestamp=state.timestamp,
            frame_number=state.frame_number
        )
    
    def update_unseen_objects(
        self,
        state: WorldState,
        visible_object_ids: List[str],
        current_frame: int
    ) -> List[StateChange]:
        """Handle object permanence - update unseen objects"""
        changes = []
        now = datetime.now().timestamp()
        
        for obj in state.objects:
            # Skip removed objects
            if obj.status == 'removed':
                continue
            
            is_visible = obj.id in visible_object_ids
            
            if not is_visible and obj.status == 'present':
                # Object was present but now not visible
                frames_unseen = current_frame - (state.frame_number or 0)
                
                if should_persist_object(obj.object_class, frames_unseen, obj.confidence):
                    changes.append(StateChange(
                        action='occlusion_change',
                        object_id=obj.id,
                        new_status='occluded',
                        reasoning=f"Object not visible but persists (confidence: {obj.confidence})"
                    ))
                elif not is_persistent_object(obj.object_class):
                    changes.append(StateChange(
                        action='remove',
                        object_id=obj.id,
                        reasoning=f"Object not visible for {frames_unseen} frames, low confidence"
                    ))
            
            elif is_visible and obj.status == 'occluded':
                # Object was occluded but now visible again
                changes.append(StateChange(
                    action='occlusion_change',
                    object_id=obj.id,
                    new_status='present',
                    reasoning='Object now visible, was previously occluded'
                ))
        
        return changes
    
    def merge_detected_objects(
        self,
        state: WorldState,
        detected_objects: List[Dict]
    ) -> List[StateChange]:
        """Merge detected objects with world state"""
        changes = []
        
        for detected in detected_objects:
            # Try to match with existing object
            existing = next(
                (obj for obj in state.objects
                 if obj.object_class == detected['class'] and
                 self._are_positions_close(obj.position, tuple(detected['position']))),
                None
            )
            
            if existing:
                # Update existing object
                changes.append(StateChange(
                    action='update',
                    object_id=existing.id,
                    new_position=tuple(detected['position']),
                    new_confidence=detected['confidence'],
                    new_status='present',
                    reasoning='Updated from detection'
                ))
            else:
                # Add new object
                changes.append(StateChange(
                    action='add',
                    object_class=detected['class'],
                    new_position=tuple(detected['position']),
                    new_confidence=detected['confidence'],
                    new_status='present',
                    reasoning='New object detected'
                ))
        
        return changes
    
    def _are_positions_close(
        self,
        pos1: tuple[float, float],
        pos2: tuple[float, float],
        threshold: float = 0.1
    ) -> bool:
        """Check if two positions are close (within threshold)"""
        x1, y1 = pos1
        x2, y2 = pos2
        distance = math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
        return distance < threshold
