"""
Episode Memory System for Reinforcement Learning
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Tracks failures within sessions and applies punishment multipliers
for repeat offenses. Implements 3-tier severity classification.

Tier 3 (CRITICAL): outfit/face mismatch, character missing → VETO power
Tier 2 (MODERATE): anatomy errors, pose incorrect
Tier 1 (MINOR): texture issues, lighting, garbled text
"""

import re
import json
import time
from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass, field, asdict
from pathlib import Path


# ============================================================
# SEVERITY CLASSIFICATION RULES
# ============================================================

SEVERITY_RULES = {
    # TIER 3 - CRITICAL (Veto Power - automatic rejection)
    3: [
        r"outfit.*mismatch|clothing.*not.*match|wrong.*outfit|baju.*tidak.*cocok",
        r"seragam|uniform.*not|wearing.*casual|should.*be.*wearing",
        r"tidak.*sesuai.*pakaian|pakaian.*salah|baju.*beda",
        r"face.*mismatch|wrong.*face|different.*person|similarity.*<.*0\.8",
        r"character.*not.*found|missing.*character|cannot.*locate",
        r"wrong.*character|different.*character|bukan.*karakter",
        r"inconsistent.*clothing|wardrobe.*error",
    ],
    # TIER 2 - MODERATE
    2: [
        r"finger.*count|extra.*finger|6.*finger|wrong.*finger",
        r"hand.*missing|arm.*no.*hand|anatomy.*error|lacks.*hand",
        r"pose.*incorrect|position.*wrong|spatial.*error",
        r"expression.*wrong|emotion.*mismatch|wajah.*salah",
        r"not.*photorealistic|looks.*anime|cartoon|illustration",
        r"camera.*wrong|framing.*error|shot.*incorrect",
    ],
    # TIER 1 - MINOR (acceptable if score is good)
    1: [
        r"texture.*smooth|lacks.*definition|overly.*smooth",
        r"lighting.*issue|exposure.*off|color.*slightly",
        r"text.*garbled|illegible.*text|ai.*artifact",
        r"minor.*inconsistency|slightly.*off",
        r"feet.*lack|foot.*smooth|neck.*angle",
    ]
}

# Penalty values per tier
TIER_PENALTIES = {
    3: 0.30,  # Critical - severe penalty
    2: 0.15,  # Moderate - significant penalty
    1: 0.05,  # Minor - small penalty
}


# ============================================================
# DATA STRUCTURES
# ============================================================

@dataclass
class ClassifiedIssue:
    text: str
    severity: int
    is_repeat: bool = False
    repeat_count: int = 0


@dataclass
class FailureRecord:
    scene_id: str
    attempt: int
    timestamp: float
    issues: List[ClassifiedIssue]
    punishment_applied: float
    has_critical: bool
    critical_count: int
    moderate_count: int
    minor_count: int


@dataclass
class SceneMemory:
    scene_id: str
    failures: List[FailureRecord] = field(default_factory=list)
    issue_history: Dict[str, int] = field(default_factory=dict)  # issue_pattern -> count
    final_status: str = "pending"


# ============================================================
# SEVERITY CLASSIFIER
# ============================================================

class SeverityClassifier:
    """Classifies issues into severity tiers using regex patterns"""
    
    def __init__(self, rules: Dict[int, List[str]] = None):
        self.rules = rules or SEVERITY_RULES
        # Compile patterns for efficiency
        self.compiled_rules = {
            tier: [re.compile(pattern, re.IGNORECASE) for pattern in patterns]
            for tier, patterns in self.rules.items()
        }
    
    def classify(self, issue: str) -> int:
        """Classify a single issue, returns severity tier (1-3) or 0 if unknown"""
        issue_lower = issue.lower()
        
        # Check from highest severity first
        for tier in [3, 2, 1]:
            for pattern in self.compiled_rules.get(tier, []):
                if pattern.search(issue_lower):
                    return tier
        
        # Default to tier 1 (minor) for unknown issues
        return 1
    
    def classify_all(self, issues: List[str]) -> List[ClassifiedIssue]:
        """Classify all issues and return structured results"""
        return [
            ClassifiedIssue(text=issue, severity=self.classify(issue))
            for issue in issues
        ]


# ============================================================
# EPISODE MEMORY
# ============================================================

class EpisodeMemory:
    """
    Tracks failures within a generation session.
    Provides punishment calculation and memory context for prompts.
    """
    
    def __init__(self):
        self.scenes: Dict[str, SceneMemory] = {}
        self.classifier = SeverityClassifier()
        self.session_stats = {
            "tier3_failures": 0,
            "tier2_failures": 0,
            "tier1_failures": 0,
        }
    
    def get_or_create_scene(self, scene_id: str) -> SceneMemory:
        """Get or create memory for a scene"""
        if scene_id not in self.scenes:
            self.scenes[scene_id] = SceneMemory(scene_id=scene_id)
        return self.scenes[scene_id]
    
    def record_failure(
        self, 
        scene_id: str, 
        issues: List[str], 
        attempt: int
    ) -> Tuple[FailureRecord, float, str]:
        """
        Record a failure and calculate punishment.
        
        Returns:
            (failure_record, punishment_score, reinforcement_context)
        """
        scene = self.get_or_create_scene(scene_id)
        
        # Classify issues
        classified = self.classifier.classify_all(issues)
        
        # Check for repeats and update counts
        for ci in classified:
            # Create a normalized key for the issue
            issue_key = self._normalize_issue(ci.text)
            if issue_key in scene.issue_history:
                ci.is_repeat = True
                ci.repeat_count = scene.issue_history[issue_key]
            scene.issue_history[issue_key] = scene.issue_history.get(issue_key, 0) + 1
        
        # Count by tier
        tier_counts = {1: 0, 2: 0, 3: 0}
        for ci in classified:
            tier_counts[ci.severity] = tier_counts.get(ci.severity, 0) + 1
        
        # Update session stats
        self.session_stats["tier3_failures"] += tier_counts[3]
        self.session_stats["tier2_failures"] += tier_counts[2]
        self.session_stats["tier1_failures"] += tier_counts[1]
        
        # Calculate punishment
        punishment = self._calculate_punishment(classified)
        
        # Create record
        record = FailureRecord(
            scene_id=scene_id,
            attempt=attempt,
            timestamp=time.time(),
            issues=classified,
            punishment_applied=punishment,
            has_critical=tier_counts[3] > 0,
            critical_count=tier_counts[3],
            moderate_count=tier_counts[2],
            minor_count=tier_counts[1],
        )
        scene.failures.append(record)
        
        # Build reinforcement context
        context = self._build_reinforcement_context(scene, classified)
        
        return record, punishment, context
    
    def _normalize_issue(self, issue: str) -> str:
        """Create a normalized key for comparing issues"""
        # Remove specific values, keep the pattern
        normalized = issue.lower()
        normalized = re.sub(r'\d+\.\d+', 'X.XX', normalized)
        normalized = re.sub(r'\s+', ' ', normalized).strip()
        return normalized[:100]  # Limit length
    
    def _calculate_punishment(self, classified: List[ClassifiedIssue]) -> float:
        """
        Calculate total punishment score.
        Base penalty + repeat multiplier for each issue.
        """
        total_penalty = 0.0
        
        for ci in classified:
            base_penalty = TIER_PENALTIES.get(ci.severity, 0.05)
            
            # Apply repeat multiplier: 1.5x, 2.0x, 2.5x...
            if ci.is_repeat:
                multiplier = 1.0 + (ci.repeat_count * 0.5)
                base_penalty *= min(multiplier, 3.0)  # Cap at 3x
            
            total_penalty += base_penalty
        
        return round(total_penalty, 3)
    
    def _build_reinforcement_context(
        self, 
        scene: SceneMemory, 
        classified: List[ClassifiedIssue]
    ) -> str:
        """Build memory context to inject into prompts"""
        
        parts = []
        
        # Critical issues - maximum emphasis
        critical = [ci for ci in classified if ci.severity == 3]
        if critical:
            parts.append("""
🚨🚨🚨 CRITICAL FAILURE MEMORY - MUST FIX 🚨🚨🚨
⛔ PREVIOUS ATTEMPT REJECTED FOR THESE CRITICAL ISSUES:
""")
            for ci in critical:
                repeat_marker = f" ⚡REPEATED {ci.repeat_count}x!" if ci.is_repeat else ""
                parts.append(f"   ❌ {ci.text}{repeat_marker}")
            
            parts.append("""
⛔ THESE ARE NON-NEGOTIABLE. FIX OR IMAGE WILL BE REJECTED AGAIN.
⛔ DO NOT IMPROVISE - FOLLOW REFERENCE EXACTLY.
""")
            
            # Add specific outfit corrections
            outfit_issues = [ci for ci in critical if 'outfit' in ci.text.lower() or 
                           'seragam' in ci.text.lower() or 'wearing' in ci.text.lower()]
            if outfit_issues:
                parts.append("""
🧥 OUTFIT CORRECTION REQUIRED:
   - USE EXACT outfit described in prompt
   - DO NOT substitute with casual clothes
   - Reference outfit images are provided - USE THEM
   - If prompt says "seragam" → use UNIFORM, not casual
""")
            
            # Add face corrections
            face_issues = [ci for ci in critical if 'face' in ci.text.lower() or 
                         'similarity' in ci.text.lower()]
            if face_issues:
                parts.append("""
🎭 FACE CORRECTION REQUIRED:
   - COPY facial features EXACTLY from reference headshot
   - DO NOT generate generic face
   - Match: eye shape, nose, lips, jawline, face proportions
   - Reference IS the character - use it AS-IS
""")
        
        # Moderate issues
        moderate = [ci for ci in classified if ci.severity == 2]
        if moderate:
            parts.append("\n⚠️ MODERATE ISSUES TO CORRECT:")
            for ci in moderate:
                parts.append(f"   • {ci.text}")
        
        # Add attempt history if multiple failures
        if len(scene.failures) > 0:
            parts.append(f"\n📊 Attempt history: {len(scene.failures)} previous failure(s)")
        
        return "\n".join(parts)
    
    def check_should_pass(self, judge_scores: Dict[str, float]) -> Tuple[bool, str]:
        """
        Check if image should pass based on user's threshold logic:
        - If ANY judge >= 0.90: PASS (tolerated)
        - If ALL judges < 0.85: RETRY
        
        Returns: (should_pass, reason)
        """
        scores = list(judge_scores.values())
        
        # Check if any judge is >= 90%
        max_score = max(scores)
        if max_score >= 0.90:
            top_judge = max(judge_scores, key=judge_scores.get)
            return True, f"Passed: {top_judge} scored {max_score:.2f} (≥90%)"
        
        # Check if all judges are < 85%
        if all(s < 0.85 for s in scores):
            return False, f"Failed: All judges below 85% (max: {max_score:.2f})"
        
        # In the middle zone - use weighted average
        avg_score = sum(scores) / len(scores)
        if avg_score >= 0.85:
            return True, f"Passed: Average score {avg_score:.2f}"
        
        return False, f"Failed: Average score {avg_score:.2f} < 85%"
    
    def has_critical_failure(self, scene_id: str) -> bool:
        """Check if scene has any critical (tier 3) failures"""
        scene = self.scenes.get(scene_id)
        if not scene or not scene.failures:
            return False
        return any(f.has_critical for f in scene.failures)
    
    def get_repeat_critical_count(self, scene_id: str) -> int:
        """Get count of repeated critical issues for a scene"""
        scene = self.scenes.get(scene_id)
        if not scene or not scene.failures:
            return 0
        
        # Look at latest failure
        if scene.failures:
            latest = scene.failures[-1]
            return sum(1 for ci in latest.issues if ci.severity == 3 and ci.is_repeat)
        return 0
    
    def mark_success(self, scene_id: str):
        """Mark a scene as successfully generated"""
        if scene_id in self.scenes:
            self.scenes[scene_id].final_status = "success"
    
    def export_json(self) -> str:
        """Export memory to JSON for analysis"""
        export_data = {
            "session_stats": self.session_stats,
            "scenes": {}
        }
        
        for scene_id, scene in self.scenes.items():
            export_data["scenes"][scene_id] = {
                "final_status": scene.final_status,
                "failure_count": len(scene.failures),
                "issue_history": scene.issue_history,
                "failures": [
                    {
                        "attempt": f.attempt,
                        "punishment": f.punishment_applied,
                        "critical": f.critical_count,
                        "moderate": f.moderate_count,
                        "minor": f.minor_count,
                        "issues": [
                            {"text": ci.text, "severity": ci.severity, "repeat": ci.is_repeat}
                            for ci in f.issues
                        ]
                    }
                    for f in scene.failures
                ]
            }
        
        return json.dumps(export_data, indent=2, ensure_ascii=False)
    
    def save_to_file(self, filepath: str):
        """Save memory to file for analysis"""
        Path(filepath).parent.mkdir(parents=True, exist_ok=True)
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(self.export_json())
        print(f"   [💾 Memory] Saved to {filepath}")


# ============================================================
# MEMORY-AWARE REINFORCEMENT ENGINE
# ============================================================

class MemoryAwareReinforcementEngine:
    """
    Enhanced reinforcement engine that uses episode memory
    for tracking and punishing repeated failures.
    """
    
    def __init__(self):
        self.memory = EpisodeMemory()
    
    def process_failure(
        self, 
        scene_id: str, 
        issues: List[str], 
        attempt: int,
        original_prompt: str
    ) -> Dict:
        """
        Process a failure and return reinforcement data.
        
        Returns:
            {
                "punishment_score": float,
                "reinforcement_context": str,
                "reinforced_prompt": str,
                "should_abort": bool,
                "abort_reason": str,
                "failure_record": FailureRecord
            }
        """
        record, punishment, context = self.memory.record_failure(
            scene_id, issues, attempt
        )
        
        # Check if should abort (too many critical repeats)
        should_abort = False
        abort_reason = ""
        
        repeat_critical = self.memory.get_repeat_critical_count(scene_id)
        if repeat_critical >= 2:
            should_abort = True
            abort_reason = f"Aborting: {repeat_critical} repeated critical failures"
        
        # Build reinforced prompt
        reinforced_prompt = self._build_reinforced_prompt(original_prompt, context)
        
        return {
            "punishment_score": punishment,
            "reinforcement_context": context,
            "reinforced_prompt": reinforced_prompt,
            "should_abort": should_abort,
            "abort_reason": abort_reason,
            "failure_record": record,
        }
    
    def _build_reinforced_prompt(self, original: str, context: str) -> str:
        """Inject reinforcement context into prompt"""
        if not context:
            return original
        
        return f"""
{context}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

{original}
"""
    
    def check_validation(self, judge_scores: Dict[str, float]) -> Tuple[bool, str]:
        """
        Check if should pass based on judge scores.
        Uses user's threshold: any ≥90% = pass, all <85% = retry
        """
        return self.memory.check_should_pass(judge_scores)
    
    def log_reinforcement(self, record: FailureRecord):
        """Log reinforcement action to console"""
        if record.has_critical:
            print(f"\n   [🚨 CRITICAL] {record.critical_count} critical issue(s) detected!")
        
        total_issues = record.critical_count + record.moderate_count + record.minor_count
        print(f"   [🔧 Reinforcement] Applying {total_issues} corrections (punishment: {record.punishment_applied:.2f})")
        
        for ci in record.issues[:5]:  # Show up to 5
            tier_emoji = {3: "🔴", 2: "🟡", 1: "🟢"}[ci.severity]
            repeat_mark = " ⚡REPEAT" if ci.is_repeat else ""
            print(f"      {tier_emoji} [{ci.severity}] {ci.text[:80]}...{repeat_mark}")
    
    def get_memory(self) -> EpisodeMemory:
        """Get the underlying memory instance"""
        return self.memory


# ============================================================
# SINGLETON INSTANCE
# ============================================================

# Global instance for use across the generator
reinforcement_engine = MemoryAwareReinforcementEngine()
