/**
 * World-Aware Agent Integration
 * 
 * Integration layer that connects the World-Aware Agent system
 * with the existing Gemini service architecture.
 */

import { worldStateStore, WorldState, CameraState } from './worldState';
import { PerceptionLayer, DetectedObject } from './perceptionLayer';
import { JudgeAgent, JudgeDecision } from './judgeAgent';
import { StateEngine, StateChange } from './stateEngine';

export interface WorldAwareValidationResult {
    is_valid: boolean;
    score: number;
    issues: string[];
    world_state: WorldState;
    judge_decision: JudgeDecision;
}

/**
 * World-Aware Agent Integration
 * Replaces JUDGE_C_MODEL with comprehensive world reasoning
 */
export class WorldAwareAgent {
    private perception: PerceptionLayer;
    private judge: JudgeAgent;
    private stateEngine: StateEngine;
    private currentSceneId: string | null = null;

    constructor(client: any, judgeModel: string = 'gemini-2.5-pro') {
        this.perception = new PerceptionLayer('gemini-2.5-flash');
        this.judge = new JudgeAgent(client, judgeModel);
        this.stateEngine = new StateEngine();
    }

    /**
     * Initialize world state for a scene
     */
    initializeScene(
        sceneId: string,
        setting: string,
        camera: CameraState = { type: 'static', pose: 'front' }
    ): void {
        this.currentSceneId = sceneId;
        worldStateStore.getOrCreateState(sceneId, camera);
        console.log(`   [🌍 World] Initialized scene: ${sceneId}`);
    }

    /**
     * Validate image with world-aware reasoning
     * This replaces the JUDGE_C_MODEL functionality
     */
    async validateWithWorldReasoning(
        imageBytes: Uint8Array | string,
        client: any,
        sceneContext: string,
        userInstruction?: string
    ): Promise<WorldAwareValidationResult> {
        if (!this.currentSceneId) {
            console.warn('[⚠️ World] No scene initialized, creating default');
            this.initializeScene('default_scene', sceneContext);
        }

        const sceneId = this.currentSceneId!;

        console.log(`   [🌍 World] Validating scene ${sceneId}...`, { flush: true });

        try {
            // Step 1: Perception - Detect visible objects
            console.log(`   [👁️ Perception] Analyzing...`);
            const perceptionResult = await this.perception.detectVisibleObjects(
                imageBytes,
                client,
                sceneContext
            );

            const visibleCount = perceptionResult.visible_objects.length;
            console.log(`   [👁️ Perception] Found ${visibleCount} visible objects`);

            // Step 2: Get current world state
            const currentState = worldStateStore.getCurrentState();
            if (!currentState) {
                throw new Error('World state not found');
            }

            // Step 3: Judge Agent - Reason about world consistency
            console.log(`   [🕵️ Judge] Reasoning...`);
            const judgeDecision = await this.judge.reasonAboutWorld({
                visible_objects: perceptionResult.visible_objects,
                world_state: currentState,
                scene_context: sceneContext,
                user_instruction: userInstruction,
                previous_frames_count: currentState.frame_number
            });

            console.log(`   [🕵️ Judge] Confidence: ${judgeDecision.confidence.toFixed(2)}`);
            if (judgeDecision.state_changes.length > 0) {
                console.log(`   [🕵️ Judge] Proposed ${judgeDecision.state_changes.length} state changes`);
            }

            // Step 4: Apply state changes via StateEngine
            let updatedState = currentState;
            if (judgeDecision.state_changes.length > 0) {
                console.log(`   [⚙️ Engine] Applying state changes...`);
                updatedState = this.stateEngine.applyChanges(
                    currentState,
                    judgeDecision.state_changes
                );

                // Validate consistency
                const validation = this.stateEngine.validateConsistency(updatedState);
                if (!validation.valid) {
                    console.warn(`   [⚠️ Engine] Validation errors:`, validation.errors);
                    judgeDecision.issues.push(...validation.errors);
                }
                if (validation.warnings.length > 0) {
                    console.warn(`   [⚠️ Engine] Warnings:`, validation.warnings);
                }

                // Update world state store
                worldStateStore.updateState(sceneId, updatedState);
                console.log(`   [✅ Engine] State updated`);
            }

            // Step 5: Calculate validation score
            // Based on judge confidence and consistency
            const score = this.calculateValidationScore(
                judgeDecision,
                perceptionResult.visible_objects,
                updatedState
            );

            const is_valid = (
                score >= 0.80 &&
                judgeDecision.issues.length === 0 &&
                judgeDecision.confidence >= 0.7
            );

            console.log(`   [🌍 World] Score: ${score.toFixed(2)}, Valid: ${is_valid ? '✅' : '❌'}`);

            return {
                is_valid,
                score,
                issues: judgeDecision.issues,
                world_state: updatedState,
                judge_decision: judgeDecision
            };

        } catch (error) {
            console.error(`   [❌ World] Validation failed:`, error);

            const currentState = worldStateStore.getCurrentState() || worldStateStore.getOrCreateState(
                this.currentSceneId!,
                { type: 'static', pose: 'front' }
            );

            return {
                is_valid: false,
                score: 0.0,
                issues: [`World validation error: ${error}`],
                world_state: currentState,
                judge_decision: {
                    state_changes: [],
                    reasoning: 'Error occurred',
                    confidence: 0.0,
                    issues: [String(error)]
                }
            };
        }
    }

    /**
     * Calculate validation score based on judge decision and consistency
     */
    private calculateValidationScore(
        decision: JudgeDecision,
        visibleObjects: DetectedObject[],
        worldState: WorldState
    ): number {
        // Base score from judge confidence
        let score = decision.confidence;

        // Penalty for issues
        const issuePenalty = Math.min(decision.issues.length * 0.1, 0.3);
        score -= issuePenalty;

        // Bonus for object consistency
        const visibleCount = visibleObjects.length;
        const worldPresentCount = worldState.objects.filter(
            obj => obj.status === 'present'
        ).length;

        if (visibleCount > 0 && worldPresentCount > 0) {
            const consistency = Math.min(visibleCount, worldPresentCount) /
                Math.max(visibleCount, worldPresentCount);
            score = (score + consistency) / 2;
        }

        return Math.max(0, Math.min(1, score));
    }

    /**
     * Get memory context for scene (backward compatible with old system)
     */
    getMemoryContext(sceneId: string): string {
        const state = worldStateStore.getCurrentState();
        if (!state || state.objects.length === 0) {
            return '';
        }

        const presentObjects = state.objects.filter(obj => obj.status === 'present');
        const occludedObjects = state.objects.filter(obj => obj.status === 'occluded');

        if (presentObjects.length === 0 && occludedObjects.length === 0) {
            return '';
        }

        let context = '\n🔒 WORLD STATE CONSISTENCY:\n';

        if (presentObjects.length > 0) {
            context += '\n✅ PRESENT OBJECTS:\n';
            for (const obj of presentObjects.slice(0, 5)) {
                context += `  • ${obj.class} at [${obj.position[0].toFixed(2)}, ${obj.position[1].toFixed(2)}]\n`;
            }
        }

        if (occludedObjects.length > 0) {
            context += '\n👻 OCCLUDED OBJECTS (still exist, maintain in scene):\n';
            for (const obj of occludedObjects.slice(0, 3)) {
                context += `  • ${obj.class} (behind ${obj.supporting_object || 'unknown'})\n`;
            }
        }

        return context;
    }

    /**
     * Extract and store scene metadata (backward compatible)
     */
    async extractSceneMetadata(
        imageBytes: Uint8Array | string,
        client: any,
        sceneNum: number,
        settingName: string,
        prompt: string
    ): Promise<any> {
        try {
            // Use perception layer to detect objects
            const result = await this.perception.detectVisibleObjects(
                imageBytes,
                client,
                `Scene ${sceneNum}: ${settingName}. ${prompt}`
            );

            // Convert to state changes and apply
            const changes: StateChange[] = result.visible_objects.map(obj => ({
                action: 'add' as const,
                object_class: obj.class,
                new_position: obj.position,
                new_confidence: obj.confidence,
                new_status: 'present' as const,
                metadata: { scene_num: sceneNum, setting: settingName }
            }));

            if (changes.length > 0 && this.currentSceneId) {
                const currentState = worldStateStore.getCurrentState();
                if (currentState) {
                    const updatedState = this.stateEngine.applyChanges(currentState, changes);
                    worldStateStore.updateState(this.currentSceneId, updatedState);
                }
            }

            console.log(`   [🧠 Memory] Stored ${result.visible_objects.length} objects`);

            // Return metadata in old format for compatibility
            return {
                objects: result.visible_objects.map(obj => ({
                    name: obj.class,
                    position: `[${obj.position[0].toFixed(2)}, ${obj.position[1].toFixed(2)}]`,
                    desc: obj.pose || 'detected object'
                }))
            };

        } catch (error) {
            console.error(`   [⚠️ Memory] Extraction failed:`, error);
            return { objects: [] };
        }
    }

    /**
     * Get world state summary for debugging
     */
    getStateSummary(): string {
        if (!this.currentSceneId) return 'No active scene';
        return worldStateStore.getStateSummary(this.currentSceneId);
    }

    /**
     * Reset world state
     */
    reset(): void {
        worldStateStore.clear();
        this.currentSceneId = null;
        console.log('   [🌍 World] State reset');
    }

    /**
     * Export current world state
     */
    exportState(): string {
        if (!this.currentSceneId) return '{}';
        return worldStateStore.exportState(this.currentSceneId);
    }
}
