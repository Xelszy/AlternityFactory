/**
 * World State Schema & Store
 * 
 * Manages explicit world state for object permanence and occlusion tracking.
 * This is the source of truth for what exists in the scene, separate from
 * what's visible in any given frame.
 */

export type ObjectStatus = 'present' | 'occluded' | 'removed';

export interface CameraState {
    type: 'static' | 'moving';
    pose: string;
    fov?: number;
}

export interface WorldObject {
    id: string;
    class: string;
    position: [number, number]; // Normalized coordinates [0-1]
    status: ObjectStatus;
    supporting_object?: string; // ID of object this one is on/behind
    confidence: number; // 0.0-1.0
    last_seen?: number; // Timestamp
    metadata?: Record<string, any>;
}

export interface WorldState {
    scene_id: string;
    camera: CameraState;
    objects: WorldObject[];
    timestamp: number;
    frame_number?: number;
}

/**
 * World State Store
 * Persistent storage for scene state across frames
 */
export class WorldStateStore {
    private states: Map<string, WorldState>;
    private currentSceneId: string | null;

    constructor() {
        this.states = new Map();
        this.currentSceneId = null;
    }

    /**
     * Initialize or get world state for a scene
     */
    getOrCreateState(sceneId: string, camera: CameraState): WorldState {
        if (!this.states.has(sceneId)) {
            const newState: WorldState = {
                scene_id: sceneId,
                camera,
                objects: [],
                timestamp: Date.now(),
                frame_number: 0
            };
            this.states.set(sceneId, newState);
        }

        this.currentSceneId = sceneId;
        return this.states.get(sceneId)!;
    }

    /**
     * Get current world state
     */
    getCurrentState(): WorldState | null {
        if (!this.currentSceneId) return null;
        return this.states.get(this.currentSceneId) || null;
    }

    /**
     * Update world state
     */
    updateState(sceneId: string, state: WorldState): void {
        this.states.set(sceneId, {
            ...state,
            timestamp: Date.now()
        });
    }

    /**
     * Get object by ID
     */
    getObject(sceneId: string, objectId: string): WorldObject | null {
        const state = this.states.get(sceneId);
        if (!state) return null;

        return state.objects.find(obj => obj.id === objectId) || null;
    }

    /**
     * Add or update object in world state
     */
    upsertObject(sceneId: string, object: WorldObject): void {
        const state = this.states.get(sceneId);
        if (!state) {
            console.warn(`Scene ${sceneId} not found, creating new state`);
            this.getOrCreateState(sceneId, { type: 'static', pose: 'front' });
            return this.upsertObject(sceneId, object);
        }

        const existingIdx = state.objects.findIndex(obj => obj.id === object.id);

        if (existingIdx >= 0) {
            // Update existing object
            state.objects[existingIdx] = {
                ...object,
                last_seen: Date.now()
            };
        } else {
            // Add new object
            state.objects.push({
                ...object,
                last_seen: Date.now()
            });
        }

        this.updateState(sceneId, state);
    }

    /**
     * Remove object from world state
     */
    removeObject(sceneId: string, objectId: string): void {
        const state = this.states.get(sceneId);
        if (!state) return;

        const obj = state.objects.find(o => o.id === objectId);
        if (obj) {
            obj.status = 'removed';
            obj.last_seen = Date.now();
        }

        this.updateState(sceneId, state);
    }

    /**
     * Get all objects with specific status
     */
    getObjectsByStatus(sceneId: string, status: ObjectStatus): WorldObject[] {
        const state = this.states.get(sceneId);
        if (!state) return [];

        return state.objects.filter(obj => obj.status === status);
    }

    /**
     * Get visible objects (present status)
     */
    getVisibleObjects(sceneId: string): WorldObject[] {
        return this.getObjectsByStatus(sceneId, 'present');
    }

    /**
     * Get occluded objects
     */
    getOccludedObjects(sceneId: string): WorldObject[] {
        return this.getObjectsByStatus(sceneId, 'occluded');
    }

    /**
     * Export state as JSON
     */
    exportState(sceneId: string): string {
        const state = this.states.get(sceneId);
        if (!state) return '{}';

        return JSON.stringify(state, null, 2);
    }

    /**
     * Import state from JSON
     */
    importState(json: string): void {
        try {
            const state = JSON.parse(json) as WorldState;
            this.states.set(state.scene_id, state);
        } catch (error) {
            console.error('Failed to import world state:', error);
        }
    }

    /**
     * Clear all states
     */
    clear(): void {
        this.states.clear();
        this.currentSceneId = null;
    }

    /**
     * Get state summary for logging
     */
    getStateSummary(sceneId: string): string {
        const state = this.states.get(sceneId);
        if (!state) return 'No state found';

        const visible = this.getVisibleObjects(sceneId).length;
        const occluded = this.getOccludedObjects(sceneId).length;
        const removed = this.getObjectsByStatus(sceneId, 'removed').length;

        return `Scene ${sceneId}: ${visible} visible, ${occluded} occluded, ${removed} removed`;
    }
}

// Singleton instance
export const worldStateStore = new WorldStateStore();
