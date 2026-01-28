"""
Judge Agent

World reasoning agent that replaces JUDGE_C_MODEL.
Reasons about object permanence, occlusion, and consistency.
"""

from typing import List, Dict, Optional, Any
from dataclasses import dataclass
import json
import re
from datetime import datetime

from worldState import WorldState, WorldObject
from perceptionLayer import DetectedObject
from stateEngine import StateChange
from occlusionRules import OCCLUSION_RULES, SCENE_RULES

@dataclass
class JudgeInput:
    visible_objects: List[DetectedObject]
    world_state: WorldState
    scene_context: str
    user_instruction: Optional[str] = None
    previous_frames_count: Optional[int] = None

@dataclass
class JudgeDecision:
    state_changes: List[StateChange]
    reasoning: str
    confidence: float
    issues: List[str]

class JudgeAgent:
    """Judge Agent for World Reasoning"""
    
    def __init__(self, client: Any, model_name: str = 'gemini-2.5-pro'):
        self.client = client
        self.model_name = model_name
    
    def _safe_parse_json(self, text: str) -> Dict:
        """Safe JSON parsing"""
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
            print(f"⚠️ Failed to parse judge response: {e}")
            return {'state_changes': [], 'reasoning': 'Parse error', 'confidence': 0.0}
    
    async def reason_about_world(self, input_data: JudgeInput) -> JudgeDecision:
        """Main reasoning function"""
        from google.genai import types
        
        prompt = self._build_judge_prompt(input_data)
        
        try:
            response = await self.client.aio.models.generate_content(
                model=self.model_name,
                contents=[prompt],
                config=types.GenerateContentConfig(
                    temperature=0.1,  # Low temperature for consistency
                    response_mime_type='application/json'
                )
            )
            
            result = self._safe_parse_json(response.text)
            
            # Convert state_changes to StateChange objects
            state_changes = []
            for change_data in result.get('state_changes', []):
                change = StateChange(
                    action=change_data.get('action', 'update'),
                    object_id=change_data.get('object_id'),
                    object_class=change_data.get('object_class'),
                    new_status=change_data.get('new_status'),
                    new_position=tuple(change_data['new_position']) if 'new_position' in change_data else None,
                    new_confidence=change_data.get('new_confidence'),
                    supporting_object=change_data.get('supporting_object'),
                    metadata=change_data.get('metadata'),
                    reasoning=change_data.get('reasoning')
                )
                state_changes.append(change)
            
            return JudgeDecision(
                state_changes=state_changes,
                reasoning=result.get('reasoning', 'No reasoning provided'),
                confidence=result.get('confidence', 0.5),
                issues=result.get('issues', [])
            )
            
        except Exception as e:
            print(f"❌ Judge agent error: {e}")
            return JudgeDecision(
                state_changes=[],
                reasoning=f"Error: {e}",
                confidence=0.0,
                issues=['Judge agent failed']
            )
    
    def _build_judge_prompt(self, input_data: JudgeInput) -> str:
        """Build comprehensive prompt for judge"""
        # Format visible objects
        visible_list = '\n'.join([
            f"- {obj.object_class} at [{obj.position[0]:.2f}, {obj.position[1]:.2f}] "
            f"(conf: {obj.confidence:.2f}){f', pose: {obj.pose}' if obj.pose else ''}"
            for obj in input_data.visible_objects
        ]) or '(No visible objects)'
        
        # Format world objects
        world_list = '\n'.join([
            f"- {obj.object_class} ({obj.status}) at [{obj.position[0]:.2f}, {obj.position[1]:.2f}] "
            f"(conf: {obj.confidence:.2f}){f', behind: {obj.supporting_object}' if obj.supporting_object else ''}"
            for obj in input_data.world_state.objects
        ]) or '(No objects in world state)'
        
        # Format rules
        rules_text = '\n'.join([
            f"{i+1}. {rule.condition} → {rule.action}"
            for i, rule in enumerate(SCENE_RULES)
        ])
        
        # Format occlusion rules
        occlusion_text = self._format_occlusion_rules()
        
        return f"""
🕵️ SCENE JUDGE AGENT - WORLD REASONING TASK

You are a Scene Judge Agent. Your job is to reason about world consistency.

⚠️ CRITICAL PRINCIPLES:
1. **Object Permanence**: Objects don't disappear unless removed
2. **Occlusion Handling**: Hidden objects still exist
3. **Consistency**: Validate state transitions logically
4. **No Image Generation**: You reason, you don't render

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 CURRENT WORLD STATE (What we know exists):
{world_list}

🔍 VISIBLE OBJECTS (What perception detected):
{visible_list}

📝 SCENE CONTEXT: {input_data.scene_context}
{f"🎬 USER INSTRUCTION: \"{input_data.user_instruction}\"" if input_data.user_instruction else ""}
{f"📹 FRAME: {input_data.previous_frames_count}" if input_data.previous_frames_count else ""}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 SCENE RULES TO APPLY:
{rules_text}

🔐 OCCLUSION PATTERNS:
{occlusion_text}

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

{{
  "state_changes": [
    {{
      "action": "update|add|remove|occlusion_change",
      "object_id": "chair_01",
      "object_class": "chair",
      "new_status": "occluded|present|removed",
      "new_position": [0.5, 0.7],
      "new_confidence": 0.85,
      "supporting_object": "person_01",
      "reasoning": "Chair occluded by seated person"
    }}
  ],
  "reasoning": "Detailed explanation of state analysis and transitions",
  "confidence": 0.0-1.0,
  "issues": ["List of any concerns or inconsistencies"]
}}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Now analyze the scene and provide your reasoning:
"""
    
    def _format_occlusion_rules(self) -> str:
        """Format occlusion rules for prompt"""
        lines = []
        for state, rule in OCCLUSION_RULES.items():
            parts = [f"• {state}:"]
            if rule.requires:
                parts.append(f"requires [{', '.join(rule.requires)}]")
            if rule.occludes:
                parts.append(f"occludes [{', '.join(rule.occludes)}]")
            if rule.reveals:
                parts.append(f"reveals [{', '.join(rule.reveals)}]")
            lines.append(' '.join(parts))
        return '\n'.join(lines)
    
    async def quick_consistency_check(
        self,
        visible_objects: List[DetectedObject],
        world_state: WorldState
    ) -> Dict[str, Any]:
        """Quick consistency check without full reasoning"""
        issues = []
        
        # Check if persistent objects disappeared
        for obj in world_state.objects:
            if obj.status == 'removed':
                continue
            
            still_visible = any(
                v.object_class == obj.object_class and
                self._are_positions_close(v.position, obj.position)
                for v in visible_objects
            )
            
            if not still_visible and obj.status == 'present':
                issues.append(f"Object {obj.object_class} disappeared without explanation")
        
        return {
            'consistent': len(issues) == 0,
            'issues': issues
        }
    
    def _are_positions_close(
        self,
        pos1: tuple[float, float],
        pos2: tuple[float, float],
        threshold: float = 0.15
    ) -> bool:
        """Helper to check if positions are close"""
        import math
        x1, y1 = pos1
        x2, y2 = pos2
        distance = math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
        return distance < threshold
