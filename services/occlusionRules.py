"""
Occlusion Rules

Domain-specific rules for object relationships, occlusion patterns,
and validation constraints used by the Judge Agent for reasoning.
"""

from typing import List, Dict, Optional
from dataclasses import dataclass

@dataclass
class OcclusionRule:
    requires: Optional[List[str]] = None
    occludes: Optional[List[str]] = None
    reveals: Optional[List[str]] = None
    incompatible_with: Optional[List[str]] = None

@dataclass
class SceneRule:
    condition: str
    action: str
    priority: int

# Object relationship rules
OCCLUSION_RULES: Dict[str, OcclusionRule] = {
    # Person states
    'seated_person': OcclusionRule(
        requires=['chair', 'seat'],
        occludes=['chair_base', 'chair_legs', 'seat_surface']
    ),
    'standing_person': OcclusionRule(
        reveals=['chair', 'seat']
    ),
    'lying_person': OcclusionRule(
        requires=['bed', 'couch', 'floor'],
        occludes=['bed_surface', 'couch_surface']
    ),
    'chair_with_person': OcclusionRule(
        occludes=['chair_seat']
    ),
    'table_with_items': OcclusionRule(
        occludes=['table_surface']
    ),
    'person_behind_object': OcclusionRule(
        occludes=['person_lower_body']
    ),
    'object_in_container': OcclusionRule(
        occludes=['container_interior']
    )
}

# Scene validation rules
SCENE_RULES: List[SceneRule] = [
    SceneRule(
        condition='seated person exists',
        action='chair or seat must exist in world state',
        priority=10
    ),
    SceneRule(
        condition='person stands up',
        action='reveal previously occluded chair',
        priority=9
    ),
    SceneRule(
        condition='object not visible for 3+ frames',
        action='mark as potentially removed, verify with context',
        priority=5
    ),
    SceneRule(
        condition='new object appears',
        action='verify it was previously occluded or newly introduced',
        priority=8
    ),
    SceneRule(
        condition='object position changes significantly',
        action='validate against camera movement or explicit instruction',
        priority=7
    )
]

# Object permanence constraints
class PermanenceRules:
    UNSEEN_FRAME_THRESHOLD = 3
    MIN_CONFIDENCE_FOR_PERSISTENCE = 0.6
    
    PERSISTENT_CLASSES = [
        'furniture', 'chair', 'table', 'bed', 'wall',
        'door', 'window', 'floor'
    ]
    
    TRANSIENT_CLASSES = [
        'shadow', 'reflection', 'light_ray', 'particle'
    ]

def is_persistent_object(object_class: str) -> bool:
    """Check if an object class is persistent"""
    return any(
        persistent.lower() in object_class.lower()
        for persistent in PermanenceRules.PERSISTENT_CLASSES
    )

def is_transient_object(object_class: str) -> bool:
    """Check if an object class is transient"""
    return any(
        transient.lower() in object_class.lower()
        for transient in PermanenceRules.TRANSIENT_CLASSES
    )

def get_occlusion_rule(state: str) -> Optional[OcclusionRule]:
    """Get occlusion rule for a state"""
    return OCCLUSION_RULES.get(state)

def get_applicable_rules(condition: str) -> List[SceneRule]:
    """Get applicable scene rules for a condition"""
    matching_rules = [
        rule for rule in SCENE_RULES
        if rule.condition.lower() in condition.lower()
    ]
    return sorted(matching_rules, key=lambda r: r.priority, reverse=True)

def should_persist_object(
    object_class: str,
    frames_unseen: int,
    confidence: float
) -> bool:
    """Validate object persistence"""
    # Transient objects don't persist
    if is_transient_object(object_class):
        return False
    
    # Persistent objects always persist unless confidence is very low
    if is_persistent_object(object_class):
        return confidence >= PermanenceRules.MIN_CONFIDENCE_FOR_PERSISTENCE
    
    # Other objects persist based on frames unseen and confidence
    return (
        frames_unseen < PermanenceRules.UNSEEN_FRAME_THRESHOLD and
        confidence >= PermanenceRules.MIN_CONFIDENCE_FOR_PERSISTENCE
    )

def get_required_objects(state: str) -> List[str]:
    """Get required objects for a state"""
    rule = get_occlusion_rule(state)
    return rule.requires if rule and rule.requires else []

def get_occluded_objects_for_state(state: str) -> List[str]:
    """Get occluded objects for a state"""
    rule = get_occlusion_rule(state)
    return rule.occludes if rule and rule.occludes else []

def get_revealed_objects(state: str) -> List[str]:
    """Get revealed objects for a state"""
    rule = get_occlusion_rule(state)
    return rule.reveals if rule and rule.reveals else []
