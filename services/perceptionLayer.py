"""
Perception Layer

Vision-based detection of visible objects only.
No reasoning or inference - strictly what's visible in the image.
"""

from typing import List, Dict, Optional, Any
from dataclasses import dataclass
import json
import re

@dataclass
class DetectedObject:
    object_class: str
    position: tuple[float, float]  # Center position, normalized
    confidence: float
    bbox: Optional[tuple[float, float, float, float]] = None  # [x1, y1, x2, y2]
    pose: Optional[str] = None
    attributes: Dict[str, Any] = None

@dataclass
class PerceptionResult:
    visible_objects: List[DetectedObject]
    analysis_timestamp: float
    model_used: str

class PerceptionLayer:
    """Perception Layer using Gemini Vision API"""
    
    def __init__(self, model_name: str = 'gemini-2.5-flash'):
        self.model_name = model_name
    
    def _safe_parse_json(self, text: str) -> Dict:
        """Parse JSON response safely"""
        try:
            clean = text.strip()
            
            # Remove markdown code blocks
            if clean.startswith('```'):
                clean = re.sub(r'```json\s*', '', clean)
                clean = re.sub(r'```\s*$', '', clean)
            
            data = json.loads(clean)
            
            # Handle array wrapped responses
            if isinstance(data, list) and len(data) > 0:
                return data[0]
            
            return data
        except Exception as e:
            print(f"⚠️ Failed to parse perception response: {e}")
            return {'visible_objects': []}
    
    async def detect_visible_objects(
        self,
        image_bytes: bytes,
        client: Any,
        scene_context: Optional[str] = None
    ) -> PerceptionResult:
        """
        Detect visible objects in an image
        
        Args:
            image_bytes: Image data as bytes
            client: Gemini client instance
            scene_context: Optional context about the scene
            
        Returns:
            Detected objects
        """
        from datetime import datetime
        from google.genai import types
        
        detection_prompt = f"""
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
{{
  "visible_objects": [
    {{
      "class": "person",
      "position": [0.5, 0.6],
      "confidence": 0.95,
      "pose": "sitting",
      "bbox": [0.3, 0.2, 0.7, 0.9]
    }}
  ]
}}

🎯 OBJECT CLASSES TO DETECT:
- People (with pose: sitting/standing/lying)
- Furniture (chair, table, bed, couch, etc.)
- Props (books, cups, phones, etc.)
- Environment (walls, doors, windows, floor)

{f"📝 SCENE CONTEXT:\\n{scene_context}\\n" if scene_context else ""}

Now analyze the image and report visible objects:
"""
        
        try:
            # Prepare image part
            image_part = types.Part.from_bytes(
                data=image_bytes,
                mime_type="image/png"
            )
            
            # Call Gemini Vision API
            response = await client.aio.models.generate_content(
                model=self.model_name,
                contents=[detection_prompt, image_part],
                config=types.GenerateContentConfig(
                    temperature=0.0,  # Deterministic
                    response_mime_type='application/json'
                )
            )
            
            # Parse response
            result = self._safe_parse_json(response.text)
            
            # Convert to DetectedObject instances
            detected_objects = []
            for obj_data in result.get('visible_objects', []):
                obj = DetectedObject(
                    object_class=obj_data.get('class', 'unknown'),
                    position=tuple(obj_data.get('position', [0.5, 0.5])),
                    confidence=obj_data.get('confidence', 0.5),
                    bbox=tuple(obj_data['bbox']) if 'bbox' in obj_data else None,
                    pose=obj_data.get('pose'),
                    attributes=obj_data.get('attributes', {})
                )
                detected_objects.append(obj)
            
            return PerceptionResult(
                visible_objects=detected_objects,
                analysis_timestamp=datetime.now().timestamp(),
                model_used=self.model_name
            )
            
        except Exception as e:
            print(f"❌ Perception layer error: {e}")
            return PerceptionResult(
                visible_objects=[],
                analysis_timestamp=datetime.now().timestamp(),
                model_used=self.model_name
            )
    
    async def detect_characters(
        self,
        image_bytes: bytes,
        client: Any,
        expected_characters: List[str]
    ) -> List[DetectedObject]:
        """Extract object metadata for specific characters"""
        char_list = ', '.join(expected_characters)
        prompt = f"""
🎭 CHARACTER DETECTION TASK

Detect these specific characters in the image: {char_list}

For EACH character, report:
- Whether they are visible
- Their position
- Their pose/action
- Confidence level

Output JSON:
{{
  "visible_objects": [
    {{
      "class": "person",
      "character_name": "character_name",
      "position": [x, y],
      "pose": "sitting/standing/etc",
      "confidence": 0.0-1.0
    }}
  ]
}}
"""
        
        result = await self.detect_visible_objects(image_bytes, client, prompt)
        return result.visible_objects
    
    async def is_object_visible(
        self,
        image_bytes: bytes,
        client: Any,
        object_class: str
    ) -> bool:
        """Quick check if specific object is visible"""
        result = await self.detect_visible_objects(
            image_bytes,
            client,
            f"Focus on detecting: {object_class}"
        )
        
        return any(
            object_class.lower() in obj.object_class.lower()
            for obj in result.visible_objects
        )
