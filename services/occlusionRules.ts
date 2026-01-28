/**
 * Occlusion Rules
 * 
 * Domain-specific rules for object relationships, occlusion patterns,
 * and validation constraints used by the Judge Agent for reasoning.
 */

export interface OcclusionRule {
    requires?: string[]; // Objects that must exist for this state
    occludes?: string[]; // Objects that become occluded
    reveals?: string[]; // Objects that become visible
    incompatible_with?: string[]; // States that cannot coexist
}

export interface SceneRule {
    condition: string;
    action: string;
    priority: number; // Higher = more important
}

/**
 * Object relationship rules
 */
export const OCCLUSION_RULES: Record<string, OcclusionRule> = {
    // Person states
    seated_person: {
        requires: ['chair', 'seat'],
        occludes: ['chair_base', 'chair_legs', 'seat_surface']
    },

    standing_person: {
        reveals: ['chair', 'seat']
    },

    lying_person: {
        requires: ['bed', 'couch', 'floor'],
        occludes: ['bed_surface', 'couch_surface']
    },

    // Furniture relationships
    chair_with_person: {
        occludes: ['chair_seat']
    },

    table_with_items: {
        occludes: ['table_surface']
    },

    // Spatial relationships
    person_behind_object: {
        occludes: ['person_lower_body']
    },

    object_in_container: {
        occludes: ['container_interior']
    }
};

/**
 * Scene validation rules
 */
export const SCENE_RULES: SceneRule[] = [
    {
        condition: 'seated person exists',
        action: 'chair or seat must exist in world state',
        priority: 10
    },
    {
        condition: 'person stands up',
        action: 'reveal previously occluded chair',
        priority: 9
    },
    {
        condition: 'object not visible for 3+ frames',
        action: 'mark as potentially removed, verify with context',
        priority: 5
    },
    {
        condition: 'new object appears',
        action: 'verify it was previously occluded or newly introduced',
        priority: 8
    },
    {
        condition: 'object position changes significantly',
        action: 'validate against camera movement or explicit instruction',
        priority: 7
    }
];

/**
 * Object permanence constraints
 */
export const PERMANENCE_RULES = {
    // How many frames before considering an object truly removed
    UNSEEN_FRAME_THRESHOLD: 3,

    // Minimum confidence to persist occluded object
    MIN_CONFIDENCE_FOR_PERSISTENCE: 0.6,

    // Objects that should always persist unless explicitly removed
    PERSISTENT_CLASSES: [
        'furniture',
        'chair',
        'table',
        'bed',
        'wall',
        'door',
        'window',
        'floor'
    ],

    // Objects that can disappear naturally
    TRANSIENT_CLASSES: [
        'shadow',
        'reflection',
        'light_ray',
        'particle'
    ]
};

/**
 * Check if an object class is persistent
 */
export function isPersistentObject(objectClass: string): boolean {
    return PERMANENCE_RULES.PERSISTENT_CLASSES.some(
        persistent => objectClass.toLowerCase().includes(persistent.toLowerCase())
    );
}

/**
 * Check if an object class is transient
 */
export function isTransientObject(objectClass: string): boolean {
    return PERMANENCE_RULES.TRANSIENT_CLASSES.some(
        transient => objectClass.toLowerCase().includes(transient.toLowerCase())
    );
}

/**
 * Get occlusion rule for a state
 */
export function getOcclusionRule(state: string): OcclusionRule | null {
    return OCCLUSION_RULES[state] || null;
}

/**
 * Get applicable scene rules for a condition
 */
export function getApplicableRules(condition: string): SceneRule[] {
    return SCENE_RULES.filter(rule =>
        condition.toLowerCase().includes(rule.condition.toLowerCase())
    ).sort((a, b) => b.priority - a.priority);
}

/**
 * Validate object persistence
 */
export function shouldPersistObject(
    objectClass: string,
    framesUnseen: number,
    confidence: number
): boolean {
    // Transient objects don't persist
    if (isTransientObject(objectClass)) {
        return false;
    }

    // Persistent objects always persist unless confidence is very low
    if (isPersistentObject(objectClass)) {
        return confidence >= PERMANENCE_RULES.MIN_CONFIDENCE_FOR_PERSISTENCE;
    }

    // Other objects persist based on frames unseen and confidence
    return (
        framesUnseen < PERMANENCE_RULES.UNSEEN_FRAME_THRESHOLD &&
        confidence >= PERMANENCE_RULES.MIN_CONFIDENCE_FOR_PERSISTENCE
    );
}

/**
 * Get required objects for a state
 */
export function getRequiredObjects(state: string): string[] {
    const rule = getOcclusionRule(state);
    return rule?.requires || [];
}

/**
 * Get occluded objects for a state
 */
export function getOccludedObjects(state: string): string[] {
    const rule = getOcclusionRule(state);
    return rule?.occludes || [];
}

/**
 * Get revealed objects for a state
 */
export function getRevealedObjects(state: string): string[] {
    const rule = getOcclusionRule(state);
    return rule?.reveals || [];
}
