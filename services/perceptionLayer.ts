/**
 * Perception Layer
 * 
 * Vision-based detection of visible objects only.
 * No reasoning or inference - strictly what's visible in the image.
 */

export interface DetectedObject {
    class: string;
    bbox?: [number, number, number, number]; // [x1, y1, x2, y2] normalized
    position: [number, number]; // Center position, normalized
    confidence: number;
    pose?: string;
    attributes?: Record<string, any>;
}

export interface PerceptionResult {
    visible_objects: DetectedObject[];
    analysis_timestamp: number;
    model_used: string;
}

/**
 * Perception Layer using Gemini Vision API
 */
export class PerceptionLayer {
    private modelName: string;

    constructor(modelName: string = 'gemini-2.5-flash') {
        this.modelName = modelName;
    }

    /**
     * Parse JSON response safely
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
            console.error('Failed to parse perception response:', error);
            return { visible_objects: [] };
        }
    }

    /**
     * Detect visible objects in an image
     * 
     * @param imageBytes - Image data as bytes
     * @param client - Gemini client instance
     * @param sceneContext - Optional context about the scene
     * @returns Detected objects
     */
    async detectVisibleObjects(
        imageBytes: Uint8Array | string,
        client: any, // Gemini client
        sceneContext?: string
    ): Promise<PerceptionResult> {
        const detectionPrompt = `
🔍 PERCEPTION TASK: Object Detection

You are a PERCEPTION SYSTEM. Your ONLY job is to detect and report visible objects in the image.

⚠️ CRITICAL RULES:
- Report ONLY what you can SEE in the image
- NO reasoning about what "should" exist
- NO inference about hidden/occluded objects
- NO assumptions about the scene

📋 DETECTION PROCESS:
1. Scan the image systematically
2. Identify all visible objects
3. Determine object classes (person, chair, table, etc.)
4. Estimate positions (normalized 0-1 coordinates)
5. Assess confidence (0.0-1.0)
6. Note poses/states if applicable

📤 OUTPUT FORMAT (JSON):
{
  "visible_objects": [
    {
      "class": "person",
      "position": [0.5, 0.6],
      "confidence": 0.95,
      "pose": "sitting",
      "bbox": [0.3, 0.2, 0.7, 0.9]
    }
  ]
}

🎯 OBJECT CLASSES TO DETECT:
- People (with pose: sitting/standing/lying)
- Furniture (chair, table, bed, couch, etc.)
- Props (books, cups, phones, etc.)
- Environment (walls, doors, windows, floor)

${sceneContext ? `\n📝 SCENE CONTEXT:\n${sceneContext}\n` : ''}

Now analyze the image and report visible objects:
`;

        try {
            // Prepare image part
            let imagePart;
            if (typeof imageBytes === 'string') {
                // Base64 string
                imagePart = {
                    inlineData: {
                        mimeType: 'image/png',
                        data: imageBytes
                    }
                };
            } else {
                // Bytes
                imagePart = {
                    inlineData: {
                        mimeType: 'image/png',
                        data: Buffer.from(imageBytes).toString('base64')
                    }
                };
            }

            // Call Gemini Vision API
            const response = await client.models.generateContent({
                model: this.modelName,
                contents: [
                    {
                        role: 'user',
                        parts: [
                            { text: detectionPrompt },
                            imagePart
                        ]
                    }
                ],
                generationConfig: {
                    temperature: 0.0, // Deterministic
                    responseMimeType: 'application/json'
                }
            });

            // Parse response
            const result = this.safeParseJSON(
                response.response?.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
            );

            return {
                visible_objects: result.visible_objects || [],
                analysis_timestamp: Date.now(),
                model_used: this.modelName
            };

        } catch (error) {
            console.error('Perception layer error:', error);
            return {
                visible_objects: [],
                analysis_timestamp: Date.now(),
                model_used: this.modelName
            };
        }
    }

    /**
     * Extract object metadata for specific characters
     * Used for character-specific detection
     */
    async detectCharacters(
        imageBytes: Uint8Array | string,
        client: any,
        expectedCharacters: string[]
    ): Promise<DetectedObject[]> {
        const charList = expectedCharacters.join(', ');
        const prompt = `
🎭 CHARACTER DETECTION TASK

Detect these specific characters in the image: ${charList}

For EACH character, report:
- Whether they are visible
- Their position
- Their pose/action
- Confidence level

Output JSON:
{
  "visible_objects": [
    {
      "class": "person",
      "character_name": "character_name",
      "position": [x, y],
      "pose": "sitting/standing/etc",
      "confidence": 0.0-1.0
    }
  ]
}
`;

        const result = await this.detectVisibleObjects(imageBytes, client, prompt);
        return result.visible_objects;
    }

    /**
     * Quick check if specific object is visible
     */
    async isObjectVisible(
        imageBytes: Uint8Array | string,
        client: any,
        objectClass: string
    ): Promise<boolean> {
        const result = await this.detectVisibleObjects(
            imageBytes,
            client,
            `Focus on detecting: ${objectClass}`
        );

        return result.visible_objects.some(
            obj => obj.class.toLowerCase().includes(objectClass.toLowerCase())
        );
    }
}
