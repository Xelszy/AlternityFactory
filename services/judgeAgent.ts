/**
 * Judge Agent
 * 
 * World reasoning agent that replaces JUDGE_C_MODEL.
 * Reasons about object permanence, occlusion, and consistency.
 */

import { WorldState, WorldObject } from './worldState';
import { DetectedObject } from './perceptionLayer';
import { StateChange } from './stateEngine';
import { OCCLUSION_RULES, SCENE_RULES, getApplicableRules } from './occlusionRules';

export interface JudgeInput {
    visible_objects: DetectedObject[];
    world_state: WorldState;
    scene_context: string;
    user_instruction?: string;
    previous_frames_count?: number;
}

export interface JudgeDecision {
    state_changes: StateChange[];
    reasoning: string;
    confidence: number;
    issues: string[];
}

/**
 * Judge Agent for World Reasoning
 */
export class JudgeAgent {
    private client: any;
    private modelName: string;

    constructor(client: any, modelName: string = 'gemini-2.5-pro') {
        this.client = client;
        this.modelName = modelName;
    }

    /**
     * Safe JSON parsing
     */
    private safeParseJSON(text: string): any {
        try {
            let clean = text.trim();

            // Remove markdown code blocks
            if (clean.startsWith('```')) {
                clean = clean.replace(/```json\s*/g, '').replace(/```\s*$/g, '');
            }

            const data = JSON.parse(clean);

            // Handle array wrapped responses
            if (Array.isArray(data) && data.length > 0) {
                return data[0];
            }

            return data;
        } catch (error) {
            console.error('Failed to parse judge response:', error);
            return { state_changes: [], reasoning: 'Parse error', confidence: 0.0 };
        }
    }

    /**
     * Main reasoning function
     */
    async reasonAboutWorld(input: JudgeInput): Promise<JudgeDecision> {
        const prompt = this.buildJudgePrompt(input);

        try {
            const response = await this.client.models.generateContent({
                model: this.modelName,
                contents: [
                    {
                        role: 'user',
                        parts: [{ text: prompt }]
                    }
                ],
                generationConfig: {
                    temperature: 0.1, // Low temperature for consistency
                    responseMimeType: 'application/json'
                }
            });

            const result = this.safeParseJSON(
                response.response?.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
            );

            return {
                state_changes: result.state_changes || [],
                reasoning: result.reasoning || 'No reasoning provided',
                confidence: result.confidence || 0.5,
                issues: result.issues || []
            };

        } catch (error) {
            console.error('Judge agent error:', error);
            return {
                state_changes: [],
                reasoning: `Error: ${error}`,
                confidence: 0.0,
                issues: ['Judge agent failed']
            };
        }
    }

    /**
     * Build comprehensive prompt for judge
     */
    private buildJudgePrompt(input: JudgeInput): string {
        const visibleObjectsList = input.visible_objects
            .map(obj => `- ${obj.class} at [${obj.position[0].toFixed(2)}, ${obj.position[1].toFixed(2)}] (conf: ${obj.confidence.toFixed(2)})${obj.pose ? `, pose: ${obj.pose}` : ''}`)
            .join('\n');

        const worldObjectsList = input.world_state.objects
            .map(obj => `- ${obj.class} (${obj.status}) at [${obj.position[0].toFixed(2)}, ${obj.position[1].toFixed(2)}] (conf: ${obj.confidence.toFixed(2)})${obj.supporting_object ? `, behind: ${obj.supporting_object}` : ''}`)
            .join('\n');

        const rulesText = SCENE_RULES
            .map((rule, i) => `${i + 1}. ${rule.condition} → ${rule.action}`)
            .join('\n');

        return `
🕵️ SCENE JUDGE AGENT - WORLD REASONING TASK

You are a Scene Judge Agent. Your job is to reason about world consistency.

⚠️ CRITICAL PRINCIPLES:
1. **Object Permanence**: Objects don't disappear unless removed
2. **Occlusion Handling**: Hidden objects still exist
3. **Consistency**: Validate state transitions logically
4. **No Image Generation**: You reason, you don't render

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 CURRENT WORLD STATE (What we know exists):
${worldObjectsList || '(No objects in world state)'}

🔍 VISIBLE OBJECTS (What perception detected):
${visibleObjectsList || '(No visible objects)'}

📝 SCENE CONTEXT: ${input.scene_context}
${input.user_instruction ? `\n🎬 USER INSTRUCTION: "${input.user_instruction}"` : ''}
${input.previous_frames_count ? `\n📹 FRAME: ${input.previous_frames_count}` : ''}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 SCENE RULES TO APPLY:
${rulesText}

🔐 OCCLUSION PATTERNS:
${this.formatOcclusionRules()}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🎯 YOUR REASONING TASK:

1. **Compare visible vs world state**
   - Which objects from world state are NOT visible?
   - Which visible objects are NEW?

2. **Apply occlusion logic**
   - Are missing objects occluded or removed?
   - Do visible object poses explain occlusion?
   - Example: Person sitting → chair likely occluded

3. **Validate consistency**
   - Does user instruction explain changes?
   - Are there contradictions?
   - Should any objects be added/removed?

4. **Generate state changes**
   - What needs to be updated in world state?
   - What's the reasoning for each change?

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📤 OUTPUT FORMAT (JSON):

{
  "state_changes": [
    {
      "action": "update" | "add" | "remove" | "occlusion_change",
      "object_id": "chair_01",
      "object_class": "chair",
      "new_status": "occluded" | "present" | "removed",
      "new_position": [0.5, 0.7],
      "new_confidence": 0.85,
      "supporting_object": "person_01",
      "reasoning": "Chair occluded by seated person"
    }
  ],
  "reasoning": "Detailed explanation of state analysis and transitions",
  "confidence": 0.0-1.0,
  "issues": ["List of any concerns or inconsistencies"]
}

🔍 EXAMPLES:

**Example 1: Person sits down**
- Visible: person (sitting)
- World: person (standing), chair (present)
- Action: Update person pose to sitting, update chair status to occluded

**Example 2: Person stands up**
- Visible: person (standing), chair
- World: person (sitting), chair (occluded)
- Action: Update person pose to standing, update chair status to present

**Example 3: New object appears**
- Visible: book
- World: (no book)
- Action: Add book as new object OR identify as previously occluded

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Now analyze the scene and provide your reasoning:
`;
    }

    /**
     * Format occlusion rules for prompt
     */
    private formatOcclusionRules(): string {
        return Object.entries(OCCLUSION_RULES)
            .map(([state, rule]) => {
                const parts: string[] = [`• ${state}:`];
                if (rule.requires) parts.push(`requires [${rule.requires.join(', ')}]`);
                if (rule.occludes) parts.push(`occludes [${rule.occludes.join(', ')}]`);
                if (rule.reveals) parts.push(`reveals [${rule.reveals.join(', ')}]`);
                return parts.join(' ');
            })
            .join('\n');
    }

    /**
     * Quick consistency check without full reasoning
     */
    async quickConsistencyCheck(
        visibleObjects: DetectedObject[],
        worldState: WorldState
    ): Promise<{ consistent: boolean; issues: string[] }> {
        const issues: string[] = [];

        // Check if persistent objects disappeared
        for (const obj of worldState.objects) {
            if (obj.status === 'removed') continue;

            const stillVisible = visibleObjects.some(
                v => v.class === obj.class && this.arePositionsClose(v.position, obj.position)
            );

            if (!stillVisible && obj.status === 'present') {
                issues.push(`Object ${obj.class} disappeared without explanation`);
            }
        }

        return {
            consistent: issues.length === 0,
            issues
        };
    }

    /**
     * Helper to check if positions are close
     */
    private arePositionsClose(
        pos1: [number, number],
        pos2: [number, number],
        threshold: number = 0.15
    ): boolean {
        const [x1, y1] = pos1;
        const [x2, y2] = pos2;
        const distance = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
        return distance < threshold;
    }
}
