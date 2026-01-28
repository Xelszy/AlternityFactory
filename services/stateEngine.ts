/**
 * State Engine
 * 
 * Deterministic state update logic (non-LLM).
 * Applies state changes from the Judge Agent to the World State.
 */

import { WorldState, WorldObject, ObjectStatus, worldStateStore } from './worldState';
import { isPersistentObject, shouldPersistObject } from './occlusionRules';

export interface StateChange {
    action: 'add' | 'update' | 'remove' | 'occlusion_change';
    object_id?: string;
    object_class?: string;
    new_status?: ObjectStatus;
    new_position?: [number, number];
    new_confidence?: number;
    supporting_object?: string;
    metadata?: Record<string, any>;
    reasoning?: string;
}

export interface ValidationResult {
    valid: boolean;
    errors: string[];
    warnings: string[];
}

/**
 * World State Update Engine
 */
export class StateEngine {
    /**
     * Apply state changes to world state
     */
    applyChanges(
        currentState: WorldState,
        changes: StateChange[]
    ): WorldState {
        // Clone state to avoid mutations
        const newState: WorldState = {
            ...currentState,
            objects: [...currentState.objects],
            timestamp: Date.now(),
            frame_number: (currentState.frame_number || 0) + 1
        };

        // Apply each change
        for (const change of changes) {
            switch (change.action) {
                case 'add':
                    this.handleAdd(newState, change);
                    break;
                case 'update':
                    this.handleUpdate(newState, change);
                    break;
                case 'remove':
                    this.handleRemove(newState, change);
                    break;
                case 'occlusion_change':
                    this.handleOcclusionChange(newState, change);
                    break;
            }
        }

        return newState;
    }

    /**
     * Add new object to state
     */
    private handleAdd(state: WorldState, change: StateChange): void {
        if (!change.object_class) {
            console.warn('Cannot add object without class');
            return;
        }

        const objectId = change.object_id || `${change.object_class}_${Date.now()}`;

        // Check if object already exists
        const existing = state.objects.find(obj => obj.id === objectId);
        if (existing) {
            console.warn(`Object ${objectId} already exists, updating instead`);
            this.handleUpdate(state, change);
            return;
        }

        const newObject: WorldObject = {
            id: objectId,
            class: change.object_class,
            position: change.new_position || [0.5, 0.5],
            status: change.new_status || 'present',
            confidence: change.new_confidence || 0.8,
            supporting_object: change.supporting_object,
            last_seen: Date.now(),
            metadata: change.metadata
        };

        state.objects.push(newObject);
    }

    /**
     * Update existing object
     */
    private handleUpdate(state: WorldState, change: StateChange): void {
        const object = state.objects.find(obj =>
            obj.id === change.object_id || obj.class === change.object_class
        );

        if (!object) {
            console.warn(`Object not found for update:`, change);
            return;
        }

        // Update properties
        if (change.new_status !== undefined) {
            object.status = change.new_status;
        }
        if (change.new_position !== undefined) {
            object.position = change.new_position;
        }
        if (change.new_confidence !== undefined) {
            object.confidence = change.new_confidence;
        }
        if (change.supporting_object !== undefined) {
            object.supporting_object = change.supporting_object;
        }
        if (change.metadata !== undefined) {
            object.metadata = { ...object.metadata, ...change.metadata };
        }

        object.last_seen = Date.now();
    }

    /**
     * Remove object from state
     */
    private handleRemove(state: WorldState, change: StateChange): void {
        if (!change.object_id && !change.object_class) {
            console.warn('Cannot remove object without ID or class');
            return;
        }

        const object = state.objects.find(obj =>
            obj.id === change.object_id || obj.class === change.object_class
        );

        if (object) {
            object.status = 'removed';
            object.last_seen = Date.now();
        }
    }

    /**
     * Handle occlusion state change
     */
    private handleOcclusionChange(state: WorldState, change: StateChange): void {
        const object = state.objects.find(obj =>
            obj.id === change.object_id || obj.class === change.object_class
        );

        if (!object) {
            console.warn('Object not found for occlusion change:', change);
            return;
        }

        // Toggle between present and occluded
        if (change.new_status === 'occluded') {
            object.status = 'occluded';
            if (change.supporting_object) {
                object.supporting_object = change.supporting_object;
            }
        } else if (change.new_status === 'present') {
            object.status = 'present';
            object.supporting_object = undefined;
        }

        object.last_seen = Date.now();
    }

    /**
     * Validate state consistency
     */
    validateConsistency(state: WorldState): ValidationResult {
        const errors: string[] = [];
        const warnings: string[] = [];

        // Check for logical contradictions
        for (const obj of state.objects) {
            // Check confidence bounds
            if (obj.confidence < 0 || obj.confidence > 1) {
                errors.push(`Object ${obj.id} has invalid confidence: ${obj.confidence}`);
            }

            // Check position bounds
            const [x, y] = obj.position;
            if (x < 0 || x > 1 || y < 0 || y > 1) {
                errors.push(`Object ${obj.id} has invalid position: [${x}, ${y}]`);
            }

            // Check supporting object exists
            if (obj.supporting_object) {
                const supportExists = state.objects.some(
                    o => o.id === obj.supporting_object
                );
                if (!supportExists) {
                    warnings.push(`Object ${obj.id} references non-existent supporting object: ${obj.supporting_object}`);
                }
            }

            // Check for persistent objects marked as removed
            if (isPersistentObject(obj.class) && obj.status === 'removed') {
                warnings.push(`Persistent object ${obj.id} (${obj.class}) marked as removed - verify this is intentional`);
            }
        }

        return {
            valid: errors.length === 0,
            errors,
            warnings
        };
    }

    /**
     * Prune old removed objects to keep state clean
     */
    pruneRemovedObjects(
        state: WorldState,
        maxAge: number = 60000 // 1 minute
    ): WorldState {
        const now = Date.now();

        const newState: WorldState = {
            ...state,
            objects: state.objects.filter(obj => {
                if (obj.status !== 'removed') return true;

                const age = now - (obj.last_seen || now);
                return age < maxAge;
            })
        };

        return newState;
    }

    /**
     * Handle object permanence - update unseen objects
     */
    updateUnseenObjects(
        state: WorldState,
        visibleObjectIds: string[],
        currentFrame: number
    ): StateChange[] {
        const changes: StateChange[] = [];
        const now = Date.now();

        for (const obj of state.objects) {
            // Skip removed objects
            if (obj.status === 'removed') continue;

            const isVisible = visibleObjectIds.includes(obj.id);

            if (!isVisible && obj.status === 'present') {
                // Object was present but now not visible - check if should be occluded
                const framesUnseen = currentFrame - (state.frame_number || 0);

                if (shouldPersistObject(obj.class, framesUnseen, obj.confidence)) {
                    changes.push({
                        action: 'occlusion_change',
                        object_id: obj.id,
                        new_status: 'occluded',
                        reasoning: `Object not visible but persists (confidence: ${obj.confidence})`
                    });
                } else if (!isPersistentObject(obj.class)) {
                    changes.push({
                        action: 'remove',
                        object_id: obj.id,
                        reasoning: `Object not visible for ${framesUnseen} frames, low confidence`
                    });
                }
            } else if (isVisible && obj.status === 'occluded') {
                // Object was occluded but now visible again
                changes.push({
                    action: 'occlusion_change',
                    object_id: obj.id,
                    new_status: 'present',
                    reasoning: 'Object now visible, was previously occluded'
                });
            }
        }

        return changes;
    }

    /**
     * Merge detected objects with world state
     */
    mergeDetectedObjects(
        state: WorldState,
        detectedObjects: Array<{
            class: string;
            position: [number, number];
            confidence: number;
        }>
    ): StateChange[] {
        const changes: StateChange[] = [];

        for (const detected of detectedObjects) {
            // Try to match with existing object
            const existing = state.objects.find(obj =>
                obj.class === detected.class &&
                this.arePositionsClose(obj.position, detected.position)
            );

            if (existing) {
                // Update existing object
                changes.push({
                    action: 'update',
                    object_id: existing.id,
                    new_position: detected.position,
                    new_confidence: detected.confidence,
                    new_status: 'present',
                    reasoning: 'Updated from detection'
                });
            } else {
                // Add new object
                changes.push({
                    action: 'add',
                    object_class: detected.class,
                    new_position: detected.position,
                    new_confidence: detected.confidence,
                    new_status: 'present',
                    reasoning: 'New object detected'
                });
            }
        }

        return changes;
    }

    /**
     * Check if two positions are close (within threshold)
     */
    private arePositionsClose(
        pos1: [number, number],
        pos2: [number, number],
        threshold: number = 0.1
    ): boolean {
        const [x1, y1] = pos1;
        const [x2, y2] = pos2;
        const distance = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
        return distance < threshold;
    }
}
