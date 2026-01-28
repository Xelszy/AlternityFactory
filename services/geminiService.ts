import { GoogleGenAI } from "@google/genai";
import * as fs from 'fs';
import * as path from 'path';
// 1. UPDATED SYSTEM INSTRUCTION FOR THE NEW ARCHITECTURE
const SYSTEM_INSTRUCTION = `
You are the Absolute Architect for the Multi-Model Intelligence Scene Generator V11.0 - DEDICATED FACE VERIFICATION SYSTEM.
Your task is a 1:1, non-simplified replication of the provided V11.0 Master Template.

CRITICAL ARCHITECTURE:
1. 4-JUDGE ENSEMBLE: You must implement the 'MultiJudgeValidator' with 4 distinct judges:
   - Judge A: Logic & Anatomy
   - Judge B: Technical Quality
   - Judge C: Memory
   - Judge D: FACE VERIFICATION (New Critical Component)
2. FACE IDENTITY: Ensure 'FaceVerificationJudge' class is fully implemented with the biometric logic (0.85 threshold, detailed JSON output).
3. REINFORCEMENT ENGINE: Restore the enhanced engine that specifically targets "face mismatch" based on Judge D's feedback.
4. DATA INJECTION:
   - Extract character names for the CHARACTERS list.
   - Populate CHARACTER_ALIASES dictionary.
   - Create detailed CHARACTER_PROFILES including the 'outfits' nested dictionary.
5. PRESENTATION: Preserve all verbose logs, emojis (🎭, 🎬, ✅, 🕵️‍♀️, ⚖️), and the visual report format.
6. CODE ONLY: Return the complete Python script without markdown formatting wrapper if possible, or inside a single python block.
`;

// 2. NEW MASTER TEMPLATE (FACE VERIFICATION SYSTEM)
const MASTER_TEMPLATE = `"""
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
V11.0 - DEDICATED FACE VERIFICATION SYSTEM
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

NEW FEATURE: Judge D - Face Verification Specialist
- Compares generated faces against reference images
- Per-character face matching
- Biometric-style verification
- Auto-reject if face mismatch detected

Architecture:
├─ Judge A: Logic & Anatomy (45%)
├─ Judge B: Technical Quality (25%)
├─ Judge C: Scene Memory (15%)
└─ Judge D: FACE VERIFICATION (15%) ← NEW! CRITICAL!

Face Judge Decision Flow:
1. Detect characters in generated image
2. Load their reference headshots
3. Compare EACH character's face
4. Score per-character similarity (0.0-1.0)
5. REJECT if ANY character < 0.85 similarity
6. Return detailed face-specific issues for reinforcement

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
"""

import os, json, time, re, io, asyncio
from pathlib import Path
from PIL import Image
import numpy as np
from typing import Dict, List, Tuple, Optional

try:
    from google import genai
    from google.genai import types
except ImportError:
    print("⚠️ Install: pip install google-genai")
    exit()

# ============================================================================
# CMI ENGINE BOOTSTRAP (Rust/Python Hybrid)
# ============================================================================

# [RUST_BLOB_START - DO NOT EDIT MANUALLY]
# This section will be populated by inject_rust_blob.js
# If empty, system falls back to pure Python implementation
RUST_BINARY_AVAILABLE = False
RUST_BINARY_CHECKSUM = ""
RUST_BINARY_SIZE = 0
RUST_BINARY_BLOB_B64 = """"""
# [RUST_BLOB_END]

import platform
import tempfile
import base64
import hashlib

class CMIBootstrap:
    """
    Intelligent bootstrap for Contextual Memory Intelligence engine.
    Attempts to load high-performance Rust implementation, falls back to Python.
    """
    
    def __init__(self):
        self.mode = "UNKNOWN"
        self.engine = None
        self.error_log = []
        
        # Attempt Rust loading
        if RUST_BINARY_AVAILABLE and RUST_BINARY_BLOB_B64:
            rust_success = self._try_load_rust()
            if rust_success:
                return
        
        # Fallback to Python
        self._load_python_fallback()
    
    def _try_load_rust(self) -> bool:
        """Attempt to load embedded Rust binary"""
        try:
            # 1. Environment detection
            system = platform.system()
            if system != "Linux":
                self.error_log.append(f"Rust binary is Linux-only, detected: {system}")
                return False
            
            # 2. Decode Base64
            print(f"   [🦀 CMI] Extracting Rust engine ({RUST_BINARY_SIZE / 1024:.1f} KB)...", end="")
            try:
                binary_data = base64.b64decode(RUST_BINARY_BLOB_B64)
            except Exception as e:
                self.error_log.append(f"Base64 decode failed: {e}")
                print(" ❌")
                return False
            
            # 3. Verify checksum
            actual_checksum = hashlib.sha256(binary_data).hexdigest()
            if actual_checksum != RUST_BINARY_CHECKSUM:
                self.error_log.append(f"Checksum mismatch! Binary corrupted.")
                self.error_log.append(f"Expected: {RUST_BINARY_CHECKSUM[:16]}...")
                self.error_log.append(f"Got: {actual_checksum[:16]}...")
                print(" ❌ Corrupted")
                return False
            
            # 4. Write to temporary location
            temp_dir = tempfile.gettempdir()
            so_path = os.path.join(temp_dir, "cmi_core.so")
            
            with open(so_path, "wb") as f:
                f.write(binary_data)
            
            # 5. Attempt import
            import sys
            sys.path.insert(0, temp_dir)
            
            try:
                import cmi_core
                self.engine = cmi_core.CMIEngine(decay_rate=0.95, entropy_threshold=0.5)
                self.mode = "RUST_TURBO"
                print(" 🚀 Loaded!")
                print(f"   [🦀 CMI] Mode: RUST TURBO (20-50x faster)")
                return True
            except ImportError as e:
                self.error_log.append(f"Import failed: {e}")
                self.error_log.append("Possible causes: Python version mismatch, glibc too old")
                print(" ❌ Import failed")
                return False
        
        except Exception as e:
            self.error_log.append(f"Unexpected error: {e}")
            print(f" ❌ {str(e)[:40]}")
            return False
    
    def _load_python_fallback(self):
        """Load pure Python implementation"""
        print("   [🐍 CMI] Using Python fallback (slower but reliable)")
        self.mode = "PYTHON_FALLBACK"
        self.engine = PythonCMIEngine()
    
    def get_engine(self):
        """Get the loaded CMI engine (Rust or Python)"""
        return self.engine
    
    def get_diagnostic_info(self) -> Dict[str, any]:
        """Get diagnostic information for troubleshooting"""
        return {
            "mode": self.mode,
            "rust_available": RUST_BINARY_AVAILABLE,
            "binary_size": RUST_BINARY_SIZE,
            "platform": platform.platform(),
            "python_version": platform.python_version(),
            "errors": self.error_log
        }

class PythonCMIEngine:
    """Pure Python fallback for CMI (API-compatible with Rust version)"""
    
    def __init__(self, decay_rate=0.95, entropy_threshold=0.5):
        self.traces = {}  # object_id -> List[trace_dict]
        self.decay_rate = decay_rate
        self.entropy_threshold = entropy_threshold
        self.total_traces = 0
    
    def add_trace(self, trace_dict):
        """Add context trace (compatible with Rust ContextTrace)"""
        obj_id = trace_dict.get("object_id")
        if obj_id not in self.traces:
            self.traces[obj_id] = []
        self.traces[obj_id].append(trace_dict)
        self.total_traces += 1
        return True
    
    def calc_object_entropy(self, object_id, current_frame):
        """Calculate entropy (memory decay)"""
        if object_id not in self.traces or not self.traces[object_id]:
            return 0.0
        
        latest = self.traces[object_id][-1]
        confidence = latest.get("confidence", 1.0)
        frame_num = latest.get("frame_number", 0)
        frames_elapsed = max(0, current_frame - frame_num)
        
        return confidence * (self.decay_rate ** frames_elapsed)
    
    def has_object_drifted(self, object_id, current_frame):
        """Check if object has drifted below threshold"""
        entropy = self.calc_object_entropy(object_id, current_frame)
        return entropy < self.entropy_threshold
    
    def detect_conflicts(self, object_id):
        """Simple conflict detection"""
        if object_id not in self.traces or len(self.traces[object_id]) < 2:
            return {"conflict": "false", "reason": "insufficient_history"}
        
        # Basic keyword-based conflict detection
        traces = self.traces[object_id]
        for i, trace_a in enumerate(traces):
            for trace_b in traces[i+1:]:
                rat_a = trace_a.get("rationale", "").lower()
                rat_b = trace_b.get("rationale", "").lower()
                
                # Check contradictions
                if ("red" in rat_a and "blue" in rat_b) or ("blue" in rat_a and "red" in rat_b):
                    return {
                        "conflict": "true",
                        "description": f"Color contradiction detected",
                        "trace_a": trace_a.get("rationale"),
                        "trace_b": trace_b.get("rationale")
                    }
        
        return {"conflict": "false"}
    
    def export_json(self):
        """Export memory to JSON string"""
        return json.dumps(self.traces)
    
    def import_json(self, json_str):
        """Import memory from JSON string"""
        self.traces = json.loads(json_str)
        self.total_traces = sum(len(traces) for traces in self.traces.values())
        return True

# Initialize CMI Engine (Global Singleton)
print("\n" + "="*80)
print("🧠 CONTEXTUAL MEMORY INTELLIGENCE INIT")
print("="*80)
cmi_bootstrap = CMIBootstrap()
CMI_ENGINE = cmi_bootstrap.get_engine()

if cmi_bootstrap.mode != "RUST_TURBO":
    # Show diagnostic info if Rust failed
    diag = cmi_bootstrap.get_diagnostic_info()
    if diag["errors"]:
        print("\n⚠️ Rust engine load failed (using Python fallback):")
        for err in diag["errors"][:3]:  # Show first 3 errors
            print(f"   • {err}")
print("="*80 + "\n")

# 🧠 MEMORY-AWARE REINFORCEMENT SYSTEM
from episodeMemory import (
    MemoryAwareReinforcementEngine,
    EpisodeMemory,
    SeverityClassifier,
    reinforcement_engine,  # Singleton instance
    SEVERITY_RULES,
    TIER_PENALTIES
)

print("🎬 SCENE GENERATOR V11.0 - FACE VERIFICATION\\n" + "="*80)

# ==========================================
# CONFIGURATION (Same as V10.2)
# ==========================================
try:
    from google.colab import auth
    auth.authenticate_user()
    print("✅ Colab Auth")
except ImportError:
    try:
        import google.auth
        credentials, project = google.auth.default()
        print(f"✅ Default Auth")
    except:
        print("⚠️ Run: gcloud auth application-default login")

DEFAULT_PROJECT_ID = "YOUR_PROJECT_ID_HERE"
DEFAULT_LOCATION = "us-central1"

project_id = input(f'Project ID [{DEFAULT_PROJECT_ID}]: ').strip() or DEFAULT_PROJECT_ID
location = input(f'Location [{DEFAULT_LOCATION}]: ').strip() or DEFAULT_LOCATION

if project_id == "YOUR_PROJECT_ID_HERE":
    print("❌ Set DEFAULT_PROJECT_ID"); exit()

model_choice = input("Model (1=Gemini3Pro, 2=Flash) [1]: ").strip() or "1"
IMAGE_MODEL = "gemini-3-pro-image-preview" if model_choice == "1" else "gemini-2.5-flash-image"
JUDGE_A_MODEL = "gemini-3-pro-preview"      # Logic
JUDGE_B_MODEL = "gemini-2.5-pro"            # Quality
JUDGE_C_MODEL = "gemini-2.5-pro"            # 🌍 WORLD-AWARE AGENT (Replaces Memory with Object Permanence + Occlusion)
JUDGE_D_MODEL = "gemini-2.5-pro"            # 🎭 FACE VERIFICATION (Needs vision!)
BRAIN_MODEL = "gemini-2.5-flash"
MEMORY_MODEL = "gemini-2.5-flash"
LOGIC_LOCATION = "global"

# Fallback Models (Economy Mode)
FALLBACK_JUDGE_MODEL = "gemini-2.5-flash"

print(f"✅ Models: {IMAGE_MODEL}")
print(f"   Judge D (Face): {JUDGE_D_MODEL} 🎭 NEW!")
print(f"   Fallback Strategy: Active (Pro -> Flash after 2 attempts)")

HEADSHOTS_DIR = "/content/references/headshots"
OUTFITS_DIR = "/content/references/outfits"
SETTINGS_REF_DIR = "/content/references/settings"
OUTPUT_DIR_BASE = "/content/drive/MyDrive/scene_output"
JSON_INPUT_FILE = "scenes.json"

ALL_SETTING_FILES = []
SETTING_FILE_MAP = {}
if Path(SETTINGS_REF_DIR).exists():
    for f in Path(SETTINGS_REF_DIR).glob("*.png"):
        ALL_SETTING_FILES.append(f.name)
        norm = f.name.lower().replace("setting_", "").replace("background_", "").replace("bg_", "")
        SETTING_FILE_MAP[norm] = f.name
print(f"✅ {len(ALL_SETTING_FILES)} backgrounds loaded")

MAX_RETRIES_PER_SCENE = 3
MAX_PREVIOUS_SCENES = 1
RETRY_DELAY_SECONDS = 1

# [AI_INJECT_CHARACTERS_HERE]
CHARACTERS = []

# [AI_INJECT_ALIASES_HERE]
CHARACTER_ALIASES = {}

# [AI_INJECT_PROFILES_HERE]
CHARACTER_PROFILES = {}

OUTFIT_KEYWORDS = {
    "seragam": ["seragam", "baju seragam", "uniform", "school uniform", "sekolah", "baju sekolah", "kerja seragam"],
    "pasien": ["pasien", "baju pasien", "hospital gown", "patient clothes", "sakit"],
    "formal": ["formal", "baju formal", "suit", "jas", "dress", "tuxedo", "pesta", "gala", "rapat", "meeting"],
    "casual": ["casual", "baju casual", "kaos", "t-shirt", "jalan", "pergi", "hoodie", "jeans"],
    "santai": ["santai", "baju santai", "rumah", "home wear", "tidur", "sleepwear", "piyama", "shorts"],
    "disguise": ["disguise", "samaran", "topi", "masker", "hoodie hitam", "sembunyi"],
    "prisoner": ["tahanan", "penjara", "baju tahanan", "prisoner"],
    "default": ["default", "baju default", "pakaian biasa", "standard outfit", "kerja", "kantor"]
}

# ==========================================
# 🎭 NEW: FACE VERIFICATION JUDGE
# ==========================================

class FaceVerificationJudge:
    """
    🎭 DEDICATED FACE CONSISTENCY JUDGE
    
    Specializes in verifying character faces match reference images.
    Uses multimodal vision AI to compare faces like biometric verification.
    """
    
    def __init__(self, logic_client, judge_model: str):
        self.logic_client = logic_client
        self.judge_model = judge_model
        self.face_threshold = 0.85  # Minimum similarity score (85%)
    
    def _safe_parse_json(self, text: str) -> Dict:
        """Safe JSON parsing with fallback"""
        try:
            clean = text.strip()
            if clean.startswith("\`\`\`"):
                clean = re.sub(r"^\`\`\`json\s*|\`\`\`\s*$", "", clean, flags=re.MULTILINE).strip()
            data = json.loads(clean)
            if isinstance(data, list) and len(data) > 0:
                return data[0]
            return data if isinstance(data, dict) else {}
        except:
            return {"valid": False, "characters": []}
    
    async def verify_faces(
        self, 
        generated_image_bytes: bytes,
        expected_characters: List[str],
        headshots_dir: Path,
        model_override: str = None
    ) -> Tuple[bool, float, List[str], Dict]:
        """
        🎯 CORE FACE VERIFICATION
        
        Args:
            generated_image_bytes: The generated scene image
            expected_characters: List of character names expected in scene
            headshots_dir: Directory containing reference headshots
            
        Returns:
            (is_valid, overall_score, issues, detailed_results)
        """
        
        if not expected_characters:
            # No characters to verify
            return True, 1.0, [], {"status": "no_characters"}
        
        print(f"   [🎭 Judge D] Verifying {len(expected_characters)} face(s)...", end="", flush=True)
        
        # Load reference images for expected characters
        reference_parts = []
        char_refs = {}
        
        for char in expected_characters:
            char_dir = Path(headshots_dir) / char
            front_ref = char_dir / "front.png"
            
            if front_ref.exists():
                try:
                    ref_img = Image.open(front_ref)
                    reference_parts.append(ref_img)
                    char_refs[char] = front_ref
                except Exception as e:
                    print(f"\\n   [⚠️ Face Judge] Failed to load {char} reference: {e}")
                    continue
        
        if not char_refs:
            print(" No refs (SKIP)")
            return True, 1.0, [], {"status": "no_references"}
        
        # Build verification prompt
        char_list = ", ".join(expected_characters)
        verification_prompt = f"""
🎭 FACE VERIFICATION TASK

You are a FACE CONSISTENCY JUDGE. Your ONLY job is to verify if character faces in the generated image match the provided reference images.

📋 EXPECTED CHARACTERS: {char_list}
📸 REFERENCE IMAGES: Provided (front view portraits of each character)
🖼️ GENERATED IMAGE: To be verified

🎯 VERIFICATION PROCESS:
For EACH character in the expected list:

1. LOCATE the character in the generated image
2. COMPARE their face against the reference image
3. CHECK these facial features PRECISELY:
   - Eye shape and size
   - Nose bridge and shape
   - Lip shape and fullness
   - Face shape (round/oval/sharp)
   - Jawline structure
   - Cheekbone prominence
   - Overall facial proportions
   - Skin tone

4. SCORE similarity (0.0-1.0):
   - 1.0 = PERFECT match, identical face
   - 0.9 = Excellent, very similar
   - 0.85 = Good, recognizable (MINIMUM ACCEPTABLE)
   - 0.8 = Fair, some differences
   - 0.7 = Poor, noticeable differences
   - <0.7 = REJECT, different person

⚠️ CRITICAL RULES:
- If face shape differs → score ≤ 0.7
- If eye shape differs → score ≤ 0.75
- If nose differs significantly → score ≤ 0.8
- If looks like different person → score < 0.7
- Be STRICT: Better to reject than accept wrong face

📤 OUTPUT FORMAT (JSON):
{{
    "characters": [
        {{
            "name": "{expected_characters[0]}",
            "found": true/false,
            "similarity_score": 0.0-1.0,
            "match": true/false,
            "issues": ["specific issue 1", "specific issue 2"]
        }}
    ],
    "overall_valid": true/false,
    "overall_score": 0.0-1.0
}}

🔍 Now verify the faces:
"""
        
        try:
            # Build contents: prompt + references + generated image
            contents = [verification_prompt]
            
            # Add reference images
            for char, ref_path in char_refs.items():
                contents.append(Image.open(ref_path))
                contents.append(f"↑ REFERENCE: {char}'s face (THIS IS THE CORRECT FACE)")
            
            # Add generated image
            generated_img = Image.open(io.BytesIO(generated_image_bytes))
            contents.append(generated_img)
            contents.append("↑ GENERATED IMAGE: Verify if character faces match references above")
            
            # Call Judge D
            response = await self.logic_client.aio.models.generate_content(
                model=model_override or self.judge_model,
                contents=contents,
                config=types.GenerateContentConfig(
                    temperature=0.0,  # Deterministic for verification
                    response_mime_type="application/json"
                )
            )
            
            # Parse response
            result = self._safe_parse_json(response.text)
            
            # Process results
            characters_data = result.get("characters", [])
            overall_valid = result.get("overall_valid", False)
            overall_score = result.get("overall_score", 0.0)
            
            # Collect issues
            all_issues = []
            char_scores = []
            
            for char_result in characters_data:
                char_name = char_result.get("name", "Unknown")
                found = char_result.get("found", False)
                similarity = char_result.get("similarity_score", 0.0)
                match = char_result.get("match", False)
                issues = char_result.get("issues", [])
                
                char_scores.append(similarity)
                
                if not found:
                    all_issues.append(f"❌ {char_name}: NOT FOUND in generated image")
                elif not match or similarity < self.face_threshold:
                    all_issues.append(f"❌ {char_name}: Face mismatch (similarity: {similarity:.2f} < {self.face_threshold})")
                    for issue in issues:
                        all_issues.append(f"   └─ {issue}")
            
            # Calculate final score (average of all character scores)
            if char_scores:
                final_score = sum(char_scores) / len(char_scores)
            else:
                final_score = 0.0
            
            # Determine if valid (ALL characters must pass threshold)
            is_valid = (
                overall_valid and 
                all(score >= self.face_threshold for score in char_scores) and
                len(all_issues) == 0
            )
            
            # Log results
            if is_valid:
                print(f" ✅ {final_score:.2f}")
            else:
                print(f" ❌ {final_score:.2f}")
            
            detailed = {
                "characters": characters_data,
                "scores": char_scores,
                "threshold": self.face_threshold
            }
            
            return is_valid, final_score, all_issues, detailed
            
        except Exception as e:
            print(f" ERROR: {str(e)[:50]}")
            return False, 0.0, [f"Face verification failed: {str(e)}"], {"error": str(e)}

# ==========================================
# ENHANCED REINFORCEMENT ENGINE
# ==========================================

class ReinforcementEngine:
    """AI-powered prompt correction from judge feedback"""
    
    REINFORCEMENT_RULES = {
        # 🎭 FACE CONSISTENCY (Enhanced with Face Judge feedback)
        r"face.*mismatch|face.*different|face.*not.*match|wrong.*face|generic.*face|face.*inconsistent|similarity.*low":
            """🎭 CRITICAL FACE LOCK REINFORCEMENT:
            
⚠️ PREVIOUS ATTEMPT: Face verification FAILED
The generated face does NOT match the reference image.

🔧 MANDATORY CORRECTIONS:
1. Use the EXACT facial structure from reference
2. COPY eye shape, nose bridge, lip shape PRECISELY
3. Match face proportions and jawline EXACTLY
4. DO NOT improvise or generate generic face
5. The reference image IS the character - use it AS-IS

🚫 COMMON MISTAKES TO AVOID:
- Making face "prettier" or "more symmetrical"
- Changing facial features "slightly"
- Using generic K-drama face templates
- Ignoring distinctive features from reference

✅ CORRECT APPROACH:
Think of this as COPYING A PORTRAIT, not creating a new face.
The reference shows EXACTLY what the character looks like.
""",
        
        # Character NOT FOUND
        r"not found|character missing|cannot locate":
            "⚠️ CHARACTER MISSING: Ensure character is clearly visible in frame, not cut off or hidden",
        
        # Camera & Framing
        r"medium shot|failing.*close up|not.*close up|distance.*incorrect": 
            "⚠️ CAMERA FIX: EXTREME CLOSE UP SHOT, MACRO LENS 100mm, subject fills 80%+ of frame, minimal background",
        
        r"wide shot|too far|distant|full body.*not requested":
            "⚠️ CAMERA FIX: TIGHT FRAMING, subject dominates frame, crop closer",
        
        # Anatomy
        r"lacks.*hand|missing.*hand|arm.*no hand|hand.*not visible":
            "⚠️ ANATOMY FIX: ALL hands fully visible with 5 fingers each, no cut-off limbs, complete anatomy",
        
        r"finger.*count|extra finger|wrong.*finger|6 fingers":
            "⚠️ ANATOMY FIX: Exactly 5 fingers per hand, realistic human anatomy",
        
        # Style
        r"not.*photorealistic|looks.*anime|cartoon|illustration":
            "⚠️ STYLE FIX: 100% photorealistic, raw photograph aesthetic, NOT illustration/anime, real camera",
    }
    
    @staticmethod
    def parse_and_reinforce(issues: List[str], original_prompt: str) -> str:
        if not issues:
            return original_prompt
        
        reinforcements = []
        issues_lower = [issue.lower() for issue in issues]
        combined_issues = " ".join(issues_lower)
        
        for pattern, correction in ReinforcementEngine.REINFORCEMENT_RULES.items():
            if re.search(pattern, combined_issues):
                if correction not in reinforcements:
                    reinforcements.append(correction)
        
        if not reinforcements:
            reinforcements.append("⚠️ Previous attempt had issues, increase precision")
        
        reinforcement_block = "\\n\\n🔧 REINFORCEMENT CORRECTIONS:\\n" + "\\n".join(reinforcements)
        return original_prompt + reinforcement_block
    
    @staticmethod
    def log_reinforcement(attempt: int, issues: List[str]):
        if issues:
            print(f"\\n   [🔧 Reinforcement] Applying {len(issues)} corrections")
            for i, issue in enumerate(issues[:5], 1):  # Show up to 5 issues
                print(f"      {i}. {issue[:100]}...")

# ==========================================
# CORE CLASSES (ImagePreprocessor, SceneGraphMemory - Same as V10.2)
# ==========================================

class ImagePreprocessor:
    @staticmethod
    def auto_crop_to_aspect_ratio(image_bytes: bytes, target_ratio: Tuple[int, int] = (4, 5)) -> bytes:
        img = Image.open(io.BytesIO(image_bytes))
        img = ImagePreprocessor.remove_white_borders(img)
        width, height = img.size
        target_aspect = target_ratio[0] / target_ratio[1]
        current_aspect = width / height
        
        if current_aspect > target_aspect:
            new_width = int(height * target_aspect)
            left = (width - new_width) // 2
            img = img.crop((left, 0, left + new_width, height))
        else:
            new_height = int(width / target_aspect)
            top = (height - new_height) // 2
            img = img.crop((0, top, width, top + new_height))
        
        output = io.BytesIO()
        img.save(output, format='PNG')
        return output.getvalue()
    
    @staticmethod
    def remove_white_borders(img: Image.Image, threshold: int = 250) -> Image.Image:
        img_array = np.array(img.convert('RGB'))
        gray = np.mean(img_array, axis=2)
        non_white_rows = np.where(np.mean(gray, axis=1) < threshold)[0]
        non_white_cols = np.where(np.mean(gray, axis=0) < threshold)[0]
        if len(non_white_rows) == 0 or len(non_white_cols) == 0:
            return img
        top, bottom = non_white_rows[0], non_white_rows[-1]
        left, right = non_white_cols[0], non_white_cols[-1]
        margin = 2
        return img.crop((max(0, left-margin), max(0, top-margin), 
                         min(gray.shape[1], right+margin), min(gray.shape[0], bottom+margin)))

class SceneGraphMemory:
    def __init__(self, logic_client, memory_model):
        self.logic_client = logic_client
        self.memory_model = memory_model
        self.scene_objects = {}
        
        # 🌍 NEW: World-Aware Agent integration
        from worldAwareIntegration import WorldAwareAgent
        self.world_aware = WorldAwareAgent(logic_client, memory_model)
    
    async def extract_scene_metadata(self, image_bytes: bytes, scene_num: int, 
                                     setting_name: str, prompt: str) -> Optional[Dict]:
        """
        Extract scene metadata using World-Aware Agent's perception layer
        This replaces the old simple extraction with proper world state management
        """
        try:
            # Initialize scene if needed
            scene_id = f"{setting_name}_scene"
            self.world_aware.initializeScene(scene_id, setting_name)
            
            # Use world-aware extraction (backward compatible API)
            metadata = await self.world_aware.extractSceneMetadata(
                image_bytes, 
                self.logic_client,
                scene_num, 
                setting_name, 
                prompt
            )
            
            # Store in legacy format for compatibility
            if setting_name not in self.scene_objects:
                self.scene_objects[setting_name] = []
            self.scene_objects[setting_name].append({
                "scene_num": scene_num,
                "metadata": metadata,
                "timestamp": time.time()
            })
            
            obj_count = len(metadata.get("objects", []))
            print(f"   [🧠 Memory] Stored {obj_count} objects")
            return metadata
        except Exception as e:
            print(f"   [⚠️ Memory] Failed: {str(e)[:80]}")
            return None
    
    def get_memory_context(self, setting_name: str, current_scene_num: int) -> str:
        if setting_name not in self.scene_objects or not self.scene_objects[setting_name]:
            return ""
        
        recent = [s for s in self.scene_objects[setting_name] if s["scene_num"] < current_scene_num]
        if not recent:
            return ""
        
        latest = recent[-1]["metadata"]
        objs = latest.get("objects", [])
        if not objs:
            return ""
        
        context = f"\\n🔒 MAINTAIN OBJECTS:\\n"
        for obj in objs[:5]:
            context += f"  • {obj.get('name', 'obj')} at {obj.get('position', 'scene')}\\n"
        return context

# ==========================================
# ENHANCED MULTI-JUDGE VALIDATOR (Now with 4 Judges!)
# ==========================================

class MultiJudgeValidator:
    def __init__(self, logic_client, judge_a: str, judge_b: str, judge_c: str, judge_d: str):
        self.logic_client = logic_client
        self.judge_a = judge_a  # Logic
        self.judge_b = judge_b  # Quality
        self.judge_c = judge_c  # World-Aware Judge model name
        self.face_judge = FaceVerificationJudge(logic_client, judge_d)  # 🎭 FACE!
        
        # 🌍 NEW: World-Aware Agent (replaces simple memory judge)
        from worldAwareIntegration import WorldAwareAgent
        self.world_aware_agent = WorldAwareAgent(logic_client, judge_c)
    
    def _safe_parse_json(self, text: str) -> Dict:
        try:
            clean = text.strip()
            if clean.startswith("\`\`\`"):
                clean = re.sub(r"^\`\`\`json\s*|\`\`\`\s*$", "", clean, flags=re.MULTILINE).strip()
            data = json.loads(clean)
            if isinstance(data, list) and len(data) > 0:
                return data[0]
            return data if isinstance(data, dict) else {}
        except:
            return {"score": 0.0, "valid": False}
    
    async def validate_with_ensemble(
        self, 
        image_bytes: bytes, 
        enhanced_prompt: str,
        final_char_outfits: Dict[str, str],
        setting_ref_file: Optional[Path],
        memory_context: Optional[str] = None,
        headshots_dir: Path = None,  # 🎭 NEW: For face verification
        use_fallback: bool = False   # 📉 FAILSAFE: Use Flash models
    ) -> Tuple[bool, float, List[str], Dict]:
        """
        🏆 4-JUDGE ENSEMBLE VALIDATION (TIERED)
        
        Judge A: Logic & Anatomy (45% → 35%)
        Judge B: Technical Quality (30% → 25%)
        Judge C: Scene Memory (25% → 20%)
        Judge D: FACE VERIFICATION (0% → 20%) ← NEW!
        """
        scores = {}
        img_part = types.Part.from_bytes(data=image_bytes, mime_type="image/png")
        
        # MODE SWITCHING
        judge_a_active = FALLBACK_JUDGE_MODEL if use_fallback else self.judge_a
        judge_c_active = FALLBACK_JUDGE_MODEL if use_fallback else self.judge_c
        judge_model_label = "⚡ FLASH" if use_fallback else "🧠 PRO"
        
        if use_fallback:
             print(f"   [📉 Economy Mode] Switching Judges to {judge_model_label} (Speed/Cost invalidation)...")

        # Judge A: Logic
        print(f"   [🎯 Judge A ({judge_model_label})] Logic...", end="", flush=True)
        try:
            critic_prompt = f"""Judge spatial logic, anatomy, composition: {enhanced_prompt[:200]}
CRITICAL CHECKS: Spatial physics, anatomy (5 fingers), NO borders, photorealistic style
Return JSON: {{"valid": bool, "score": 0.0-1.0, "issues": [str]}}"""
            
            contents = [critic_prompt]
            if setting_ref_file and setting_ref_file.exists():
                with open(setting_ref_file, "rb") as f:
                    bg_part = types.Part.from_bytes(data=f.read(), mime_type="image/png")
                    contents.append(bg_part)
            contents.append(img_part)
            
            res_a = await self.logic_client.aio.models.generate_content(
                model=judge_a_active, contents=contents,
                config=types.GenerateContentConfig(temperature=0.0, response_mime_type="application/json")
            )
            logic_data = self._safe_parse_json(res_a.text)
            logic_score = logic_data.get("score", 0.0) if logic_data.get("valid", False) else 0.0
            logic_issues = logic_data.get("issues", [])
            scores['logic'] = {"score": logic_score, "issues": logic_issues, "confidence": 0.9}
            print(f" {logic_score:.2f}")
        except Exception as e:
            print(f" Error")
            scores['logic'] = {"score": 0.3, "issues": ["Validation error"], "confidence": 0.3}
        
        # Judge B uses simple vision, usually fine on Pro or we can downgrade too? Let's keep B on Pro or switch.
        # Quality is subtle, keep Pro for now unless critical.
        
        # 🌍 Judge C: WORLD-AWARE AGENT
        print(f"   [🌍 Judge C ({judge_model_label})] World Reasoning...", end="", flush=True)
        try:
            # We need to tell WorldAwareAgent to use the fallback model if requested
            # Since we instantiated it with 'judge_c', we might need to recreate or patch it.
            # Simplified: Re-instantiate if fallback
            wa_agent = self.world_aware_agent
            if use_fallback:
                from worldAwareIntegration import WorldAwareAgent
                wa_agent = WorldAwareAgent(self.logic_client, FALLBACK_JUDGE_MODEL)

            world_result = await wa_agent.validateWithWorldReasoning(
                image_bytes,
                self.logic_client,
                memory_context or enhanced_prompt[:200],
                "Validate scene consistency"
            )
            
            world_score = world_result["score"]
            world_issues = world_result["issues"]
            scores['world_aware'] = {
                "score": world_score,
                "issues": world_issues,
                "confidence": world_result["judge_decision"]["confidence"],
                "state_changes": len(world_result["judge_decision"]["state_changes"]),
                "world_valid": world_result["is_valid"]
            }
            print(f" {world_score:.2f} ({len(world_result['judge_decision']['state_changes'])} changes)")
        except Exception as e:
            print(f" Error: {str(e)[:30]}")
            scores['world_aware'] = {"score": 0.7, "issues": ["World validation failed"], "confidence": 0.3}
        
        # 🎭 Judge D: FACE VERIFICATION (NEW!)
        expected_chars = list(final_char_outfits.keys())
        if expected_chars and headshots_dir:
            face_valid, face_score, face_issues, face_details = await self.face_judge.verify_faces(
                image_bytes, expected_chars, headshots_dir,
                model_override=FALLBACK_JUDGE_MODEL if use_fallback else None
            )
            scores['face'] = {
                "score": face_score, 
                "issues": face_issues, 
                "confidence": 0.95,
                "details": face_details
            }
        else:
            # No characters to verify
            scores['face'] = {"score": 1.0, "issues": [], "confidence": 1.0}
        
        # 🏆 WEIGHTED ENSEMBLE (4 judges: Logic, Quality, World-Aware, Face)
        weights = {
            'logic': 0.30,        # Core logic and anatomy
            'quality': 0.20,      # Technical quality
            'world_aware': 0.30,  # 🌍 World consistency (object permanence + occlusion)
            'face': 0.20          # 🎭 Face verification
        }
        
        final_score = sum(scores[k]["score"] * weights[k] for k in weights.keys())
        
        # Collect all issues
        all_issues = []
        for judge_name, result in scores.items():
            for issue in result.get("issues", []):
                all_issues.append(f"[{judge_name.upper()}] {issue}")
        
        # 🔥 STRICTER VALIDATION: 90% threshold + zero issues + face must pass
        is_valid = (
            final_score >= 0.90 and 
            len(all_issues) == 0 and
            scores['face']['score'] >= 0.85  # 🎭 Face MUST pass!
        )
        
        return is_valid, final_score, all_issues, scores

# ==========================================
# MAIN GENERATOR (Enhanced with Face Verification)
# ==========================================

class EnhancedSceneGenerator:
    def __init__(self, project_id: str, location: str):
        self.client = genai.Client(vertexai=True, project=project_id, location=location)
        self.logic_client = genai.Client(vertexai=True, project=project_id, location=LOGIC_LOCATION)
        self.preprocessor = ImagePreprocessor()
        self.memory = SceneGraphMemory(self.logic_client, MEMORY_MODEL)
        self.validator = MultiJudgeValidator(
            self.logic_client, 
            JUDGE_A_MODEL, 
            JUDGE_B_MODEL, 
            JUDGE_C_MODEL,
            JUDGE_D_MODEL  # 🎭 NEW!
        )
        self.reinforcement = ReinforcementEngine()
        self.last_known_outfits: Dict[str, str] = {}
        self.scene_tracker: Dict[str, List[Tuple[Path, str]]] = {}
        self.last_active_chars: List[str] = []
        self.last_semantic_setting: str = "Generic scene"
    
    def get_character_refs(self, char_name: str, outfit_type: str) -> List[Path]:
        refs = []
        hs_dir = Path(HEADSHOTS_DIR) / char_name
        for fname in ["front.png", "three_quarter.png"]:
            fpath = hs_dir / fname
            if fpath.exists():
                refs.append(fpath)
                print(f"      📸 {fname}")
        
        outfit_dir = Path(OUTFITS_DIR) / char_name
        if outfit_dir.exists():
            # Get all keywords for this outfit type
            outfit_keywords = OUTFIT_KEYWORDS.get(outfit_type, [outfit_type])
            
            for fpath in outfit_dir.rglob("*.png"):
                # Check if ANY keyword matches the filename
                filename_lower = fpath.name.lower()
                if "front" in filename_lower:
                    for keyword in outfit_keywords:
                        if keyword.lower() in filename_lower:
                            refs.append(fpath)
                            print(f"      👔 {fpath.name}")
                            break  # Found a match, stop checking keywords
                    if refs and refs[-1] == fpath:  # If we just added this file
                        break  # Stop searching for more files
        return refs
    
    def get_previous_scene_refs(self, char_outfits: Dict[str, str], setting: str) -> List[Path]:
        prev_refs = []
        for char, outfit in char_outfits.items():
            key = f"{char}_{outfit}"
            if key in self.scene_tracker:
                scenes = self.scene_tracker[key]
                matching = [p for p, s in scenes if s == setting]
                if matching:
                    prev_refs.append(matching[-1])
                elif scenes:
                    prev_refs.append(scenes[-1][0])
        return prev_refs[:MAX_PREVIOUS_SCENES]
    
    def update_scene_tracker(self, char_outfits: Dict[str, str], path: Path, setting: str):
        for char, outfit in char_outfits.items():
            key = f"{char}_{outfit}"
            if key not in self.scene_tracker:
                self.scene_tracker[key] = []
            self.scene_tracker[key].append((path, setting))
            if len(self.scene_tracker[key]) > 5:
                self.scene_tracker[key].pop(0)
    
    async def resolve_setting_context(self, prompt: str) -> Tuple[Optional[Path], str]:
        prompt_lower = prompt.lower()
        
        best_match_file = None
        best_match_name = None
        best_len = 0
        for k, v in SETTING_FILE_MAP.items():
            if k in prompt_lower:
                if len(k) > best_len:
                    best_match_file = Path(SETTINGS_REF_DIR) / v
                    best_match_name = k
                    best_len = len(k)
        
        if best_match_file:
            print(f"   [🖼️ Setting] {best_match_name}")
            self.last_semantic_setting = f"{best_match_name}"
            return best_match_file, best_match_name
        
        print(f"   [🧠 Brain] Analyzing...")
        brain_prompt = f"""Analyze: "{prompt}"
Previous: "{self.last_semantic_setting}"
Task: NEW location? If YES, describe in 3 words. If NO, return previous.
Return JSON: {{"setting_description": str}}"""
        
        try:
            response = await self.logic_client.aio.models.generate_content(
                model=BRAIN_MODEL, contents=[brain_prompt],
                config=types.GenerateContentConfig(response_mime_type="application/json")
            )
            data = json.loads(response.text)
            semantic_setting = data.get("setting_description", self.last_semantic_setting)
            print(f"   [🧠 Brain] {semantic_setting}")
            self.last_semantic_setting = semantic_setting
            return None, semantic_setting
        except:
            return None, self.last_semantic_setting
    
    def enrich_hand_scene(self, prompt: str, current_chars: List[str]) -> Tuple[str, str]:
        p_lower = prompt.lower()
        hand_actions = ["hand", "tangan", "genggam", "holding", "finger", "jari", "touch", "sentuh", "caress", "hug", "peluk"]
        macro_triggers = ["close up", "macro", "detail", "zoom", "ring", "cincin", "nail", "kuku"]
        
        has_hand = any(k in p_lower for k in hand_actions)
        is_macro = any(k in p_lower for k in macro_triggers)
        
        if not has_hand and not is_macro:
            return prompt, ""
        
        hand_negative = "wrinkles, old age skin, dry skin, liver spots, hairy knuckles, rough texture, dirty nails,"
        target_chars = current_chars if current_chars else self.last_active_chars
        if not target_chars:
            target_chars = ["MC"]
        
        skin_desc = []
        for char in target_chars:
            profile = CHARACTER_PROFILES.get(char, {})
            identity = profile.get('identity', 'Young')
            if "Female" in identity or "wanita" in identity.lower():
                skin_desc.append(f"{char}'s soft smooth youthful skin")
            else:
                skin_desc.append(f"{char}'s strong young smooth skin")
        skin_str = ", ".join(skin_desc)
        
        if is_macro:
            print("   [🔭 Macro] Close-up")
            injection = f"Close up macro shot of {skin_str}. EXTREMELY SMOOTH SKIN, NO WRINKLES. "
            return injection + prompt, hand_negative
        else:
            print("   [📷 Hand] Detail mode")
            return prompt + f" ({skin_str}, detailed hands, no wrinkles)", hand_negative
    
    def determine_outfits(self, prompt_lower: str, chars: List[str]) -> Dict[str, str]:
        final_outfits = {}
        
        clean_prompt = prompt_lower
        traps = ["mobil tahanan", "sel tahanan", "ruang tahanan", "bus tahanan", "gedung tahanan", 
                 "kantor polisi", "rumah sakit", "gedung pengadilan"]
        for trap in traps:
            clean_prompt = clean_prompt.replace(trap, " [location] ")
        
        char_assignments = {}
        for char in chars:
            char_assignments[char] = ("default", 9999)
            char_indices = []
            aliases = CHARACTER_ALIASES.get(char, [char.lower()])
            for alias in aliases:
                for match in re.finditer(r'\\b' + re.escape(alias.lower()) + r'\\b', clean_prompt):
                    char_indices.append(match.start())
            
            if not char_indices:
                continue
            
            for outfit_type, keywords in OUTFIT_KEYWORDS.items():
                for kw in keywords:
                    for kw_match in re.finditer(r'\\b' + re.escape(kw) + r'\\b', clean_prompt):
                        kw_idx = kw_match.start()
                        min_dist = min([abs(kw_idx - c_idx) for c_idx in char_indices])
                        if min_dist < char_assignments[char][1]:
                            char_assignments[char] = (outfit_type, min_dist)
        
        for char in chars:
            assigned_outfit, dist = char_assignments[char]
            if dist > 200:
                final_outfits[char] = self.last_known_outfits.get(char, "default")
                print(f"   [🧥] {char} → {final_outfits[char]} (Memory)")
            else:
                final_outfits[char] = assigned_outfit
                self.last_known_outfits[char] = assigned_outfit
                print(f"   [🧥] {char} → {assigned_outfit}")
        
        return final_outfits
    
    async def call_image_api(self, prompt: str, references: List[Path]) -> Optional[bytes]:
        content_parts = [prompt]
        for ref_path in references:
            if ref_path.exists():
                content_parts.append(Image.open(ref_path))
        
        try:
            response = await self.client.aio.models.generate_content(
                model=IMAGE_MODEL, contents=content_parts,
                config=types.GenerateContentConfig(
                    temperature=0.4, top_p=0.95, top_k=40,
                    response_modalities=["IMAGE"]
                )
            )
            if response.candidates:
                return response.candidates[0].content.parts[0].inline_data.data
        except Exception as e:
            print(f"   [❌ API] {str(e)[:80]}")
        return None
    
    async def generate_scene(self, prompt: str, output_path: Path, scene_num: int) -> Tuple[bool, str]:
        if output_path.exists():
            print(f"   ⏭️  Exists")
            return True, "exists"
        
        p_lower = prompt.lower()
        
        # Detect characters
        chars = []
        for c in CHARACTERS:
            aliases = CHARACTER_ALIASES.get(c, [c.lower()])
            if any(re.search(r'\\b' + re.escape(a.lower()) + r'\\b', p_lower) for a in aliases):
                chars.append(c)
        
        prompt, hand_negative = self.enrich_hand_scene(prompt, chars)
        
        if not chars and hand_negative:
            chars = [c for c in self.last_active_chars if c in CHARACTER_PROFILES]
        
        final_outfits = self.determine_outfits(p_lower, chars)
        
        if not chars and "nobody" not in p_lower:
            print(f"   [🍃 Scenery]")
            return await self.generate_scenery_only(prompt, output_path)
        
        final_setting_ref, final_setting_name = await self.resolve_setting_context(prompt)
        
        # Collect references
        all_refs = []
        if final_setting_ref:
            all_refs.append(final_setting_ref)
            print(f"      🖼️ {final_setting_ref.name}")
        
        print(f"   [📚 Refs]")
        for char, outfit in final_outfits.items():
            refs = self.get_character_refs(char, outfit)
            all_refs.extend(refs)
        
        prev_refs = self.get_previous_scene_refs(final_outfits, final_setting_name)
        if prev_refs:
            print(f"   [⏮️] {len(prev_refs)} previous scenes")
            all_refs.extend(prev_refs)
        
        memory_context = self.memory.get_memory_context(final_setting_name, scene_num)
        
        # Build character description
        char_desc = ""
        for char, outfit in final_outfits.items():
            prof = CHARACTER_PROFILES.get(char, {})
            outfit_desc = prof.get('outfits', {}).get(outfit, 'Standard outfit')
            identity = prof.get('identity', 'Young')
            hair = prof.get('hair', 'Dark hair')
            face = prof.get('face', 'Natural features')
            
            char_desc += f"""
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
{char} - CRITICAL FACE CONSISTENCY REQUIREMENTS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎭 FACE LOCK: Use EXACT facial features from provided reference images
   - MUST MATCH: facial structure, eye shape, nose bridge, lip shape
   - MUST MATCH: face proportions, jawline, cheekbones
   - COPY facial identity PRECISELY from reference photos
   - DO NOT generate generic or different face
   - Reference images provided show the EXACT face to use

📋 Character Details:
   - Identity: {identity} (YOUTHFUL SKIN)
   - Hair: {hair}
   - Face features: {face}
   - Outfit: {outfit_desc}

⚠️ CRITICAL: The provided headshot references ARE THE FACE. Use them.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
"""
        
        base_enhanced_prompt = f"""{memory_context}

🎬 SCENE DESCRIPTION:
{prompt}

🏠 SETTING: {final_setting_name.upper()}

👥 CHARACTERS (USE PROVIDED REFERENCE IMAGES):
{char_desc}

🎨 CRITICAL STYLE REQUIREMENTS:
- RAW photograph aesthetic, K-Drama cinematography quality
- Photorealistic textures and lighting
- NO white borders, NO padding, full bleed edge-to-edge
- Professional color grading, cinematic tone

❌ NEGATIVE CONSTRAINTS:
- NO anime style, NO cartoon, NO illustration
- NO speech bubbles, NO text anywhere
- NO generic faces - USE the provided reference images
- {hand_negative}

📐 FORMAT:
- 4:5 vertical portrait
- Edge-to-edge composition
- Professional camera work
"""
        
        # 🧠 MEMORY-AWARE REINFORCEMENT LOOP
        scene_id = output_path.stem  # Use filename as scene ID
        reinforced_prompt = base_enhanced_prompt
        
        for attempt in range(1, MAX_RETRIES_PER_SCENE + 1):
            print(f"\\\\n   [⚙️ Attempt {attempt}/{MAX_RETRIES_PER_SCENE}]")
            
            raw = await self.call_image_api(reinforced_prompt, all_refs)
            if not raw:
                continue
            
            print(f"   [✂️] Cropping")
            proc = self.preprocessor.auto_crop_to_aspect_ratio(raw)
            
            # 🎭 VALIDATION with Face Judge
            # Use Fallback (Flash) if attempt >= 3 (save quota)
            use_fallback = (attempt >= 3)
            
            is_valid, score, issues, details = await self.validator.validate_with_ensemble(
                proc, 
                reinforced_prompt, 
                final_outfits, 
                final_setting_ref, 
                memory_context,
                headshots_dir=Path(HEADSHOTS_DIR),
                use_fallback=use_fallback
            )
            
            # 🧠 NEW: Extract individual judge scores for threshold check
            judge_scores = {
                'logic': details.get('logic', {}).get('score', 0.0),
                'quality': details.get('quality', {}).get('score', 0.0),
                'world_aware': details.get('world_aware', {}).get('score', 0.0),
                'face': details.get('face', {}).get('score', 0.0)
            }
            
            # 🧠 NEW: Use memory-aware threshold check
            # any ≥90% = pass, all <85% = retry
            should_pass, threshold_reason = reinforcement_engine.check_validation(judge_scores)
            
            # Enhanced logging with all scores
            face_score = judge_scores['face']
            max_score = max(judge_scores.values())
            print(f"   [📊] Overall: {score:.2f} | Face: {face_score:.2f} | Max: {max_score:.2f}")
            print(f"   [🧠] {threshold_reason}")
            
            if issues:
                for issue in issues[:5]:
                    print(f"      • {issue}")
            
            # 🧠 NEW: Check if should pass based on our rules OR face must pass
            final_pass = should_pass and (face_score >= 0.85 or max_score >= 0.90)
            
            if final_pass:
                with open(output_path, 'wb') as f:
                    f.write(proc)
                print(f"   [💾] {output_path.name} ✅")
                reinforcement_engine.memory.mark_success(scene_id)
                await self.memory.extract_scene_metadata(proc, scene_num, final_setting_name, prompt)
                self.update_scene_tracker(final_outfits, output_path, final_setting_name)
                self.last_active_chars = chars
                return True, "success"
            else:
                # 🧠 NEW: Process failure with memory-aware reinforcement
                if issues and attempt < MAX_RETRIES_PER_SCENE:
                    result = reinforcement_engine.process_failure(
                        scene_id, issues, attempt, base_enhanced_prompt
                    )
                    
                    # Log the reinforcement
                    reinforcement_engine.log_reinforcement(result['failure_record'])
                    
                    # Check if should abort (too many critical repeats)
                    if result['should_abort']:
                        print(f"   [🚨] {result['abort_reason']}")
                        print(f"   [⚠️] Force save (critical repeat limit)")
                        with open(output_path, 'wb') as f:
                            f.write(proc)
                        self.last_active_chars = chars
                        return True, "forced_save_critical"
                    
                    # Use reinforced prompt for next attempt
                    reinforced_prompt = result['reinforced_prompt']
                    
                    print(f"   [♻️] Retry with memory-aware reinforcement...")
                    
                    # DIAGNOSTICS DUMP
                    debug_file = output_path.parent / f"{output_path.stem}_diagnostics_{attempt}.json"
                    with open(debug_file, "w") as f:
                        json.dump({
                            "attempt": attempt,
                            "prompt": reinforced_prompt,
                            "scores": judge_scores,
                            "issues": issues,
                            "model_used": "FLASH" if use_fallback else "PRO"
                        }, f, indent=2)
                    print(f"   [🐞] Diagnosics saved: {debug_file.name}")
                    
                    await asyncio.sleep(RETRY_DELAY_SECONDS)
                elif attempt >= MAX_RETRIES_PER_SCENE:
                    print(f"   [⚠️] Force save (max retries)")
                    with open(output_path, 'wb') as f:
                        f.write(proc)
                    self.last_active_chars = chars
                    return True, "forced_save"
        
        return False, "failed"
    
    async def generate_scenery_only(self, prompt: str, output_path: Path) -> Tuple[bool, str]:
        final_ref, final_name = await self.resolve_setting_context(prompt)
        scenery_prompt = f"""SCENE: {prompt}
SETTING: {final_name}
STYLE: Realistic photograph, NO characters, 4:5 portrait, cinematic lighting
"""
        raw = await self.call_image_api(scenery_prompt, [final_ref] if final_ref else [])
        if raw:
            proc = self.preprocessor.auto_crop_to_aspect_ratio(raw)
            with open(output_path, 'wb') as f:
                f.write(proc)
            print(f"   [💾] {output_path.name}")
            return True, "scenery"
        return False, "failed"
    
    async def process_json_batch(self, json_file: Path, output_dir: Path):
        with open(json_file, 'r', encoding='utf-8') as f:
            data = json.load(f)
        
        total = len(data)
        success = 0
        failed = []
        
        print(f"\\n{'═'*80}\\n🎬 PROCESSING {total} SCENES\\n{'═'*80}")
        
        for i, entry in enumerate(data, 1):
            raw = entry.get("outputAi", "")
            if "||" in raw:
                parts = raw.split("||", 1)
                p = parts[0].strip()
                fn = parts[1].strip()
                if not fn.endswith(".png"):
                    fn += ".png"
            else:
                p = raw.strip()
                fn = f"scene_{i:03d}.png"
            
            print(f"\\n{'─'*80}\\nSCENE {i}/{total}\\n{'─'*80}")
            print(f"File: {fn}")
            print(f"Prompt: {p[:80]}...")
            
            ok, status = await self.generate_scene(p, output_dir / fn, i)
            
            if ok:
                success += 1
                print(f"\\n✅ SUCCESS ({status})")
            else:
                failed.append((i, fn))
                print(f"\\n❌ FAILED ({status})")
            
            await asyncio.sleep(1)
        
        print(f"\\\\n{'='*80}\\\\n📊 FINAL REPORT\\\\n{'='*80}")
        print(f"Total: {total} | Success: {success} ({success/total*100:.1f}%) | Failed: {len(failed)}")
        if failed:
            print("\\\\n❌ Failed:")
            for idx, fname in failed:
                print(f"   {idx}. {fname}")
        
        # 🧠 NEW: Print memory stats
        stats = reinforcement_engine.memory.session_stats
        print(f"\\\\n🧠 MEMORY STATS:")
        print(f"   🔴 Critical failures (Tier 3): {stats['tier3_failures']}")
        print(f"   🟡 Moderate failures (Tier 2): {stats['tier2_failures']}")
        print(f"   🟢 Minor failures (Tier 1): {stats['tier1_failures']}")
        
        # Export memory for analysis
        memory_path = output_dir / "_episode_memory.json"
        reinforcement_engine.memory.save_to_file(str(memory_path))
        
        print("\\\\n✅ Complete!")

# ==========================================
# MAIN EXECUTION
# ==========================================

async def main():
    print("\\n🚀 V11.0 - FACE VERIFICATION SYSTEM ACTIVATED...")
    print("   🎭 NEW: Dedicated Face Judge (Judge D)")
    print("   ✅ 4-Judge Ensemble: Logic + Quality + Memory + FACE")
    
    output = Path(OUTPUT_DIR_BASE)
    output.mkdir(parents=True, exist_ok=True)
    
    print("\\n" + "="*80 + "\\n⚠️ PREFLIGHT\\n" + "="*80)
    checks = [
        ("Project ID", project_id != "YOUR_PROJECT_ID_HERE"),
        ("Characters", len(CHARACTERS) > 0),
        ("Profiles", len(CHARACTER_PROFILES) > 0),
        ("JSON", Path(JSON_INPUT_FILE).exists()),
        ("Headshots Dir", Path(HEADSHOTS_DIR).exists()),
    ]
    for name, passed in checks:
        print(f"   {'✅' if passed else '❌'} {name}")
    
    if not all(p for n, p in checks):
        print("\\n❌ FAILED"); return
    
    gen = EnhancedSceneGenerator(project_id, location)
    await gen.process_json_batch(Path(JSON_INPUT_FILE), output)

if __name__ == "__main__":
    asyncio.run(main())
`;

export async function generateBackendCode(charContent: string, bgContent: string, jsonFilename: string, outputDir: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    // Proper escaping for the Python template within JS string
    const escapedTemplate = MASTER_TEMPLATE.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');

    const prompt = `
    COMMAND: PERFORM ABSOLUTE 1:1 MASTER RESTORATION OF V11.0 ARCHITECTURE.
    
    Version: 11.0 - DEDICATED FACE VERIFICATION SYSTEM

    User Context:
    - JSON Filename: "${jsonFilename}"
    - Drive Target: "${outputDir}"

    CHARACTER LOGIC SOURCE (run_generator.py):
    ${charContent}

    SETTING/BACKGROUND SOURCE:
    ${bgContent}

    V11.0 MASTER ARCHITECTURE TEMPLATE (FACE VERIFICATION):
    ${escapedTemplate}

    STRICT REPLICATION RULES:
    1. EXTRACT ALL characters and profiles from the provided character source.
    2. ENSURE the 'FaceVerificationJudge', 'MultiJudgeValidator' (4 judges), and 'ReinforcementEngine' logic is fully included.
    3. IMPLEMENT the 0.85 similarity threshold logic in Judge D.
    4. PRESERVE all verbose logs, emoji logic (🎬, 🕵️‍♀️, ⚖️, 🎭), and the process loop.
    5. Ensure CHARACTERS, CHARACTER_ALIASES, and CHARACTER_PROFILES are fully populated from the source data.
    6. Provide the FULL, absolute 1:1 restoration script.
    `;

    const chat = ai.chats.create({
        model: 'gemini-3-pro-preview',
        config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingBudget: 15000 }
        }
    });

    let fullCode = "";
    let response = await chat.sendMessage({ message: prompt });
    fullCode += response.text || "";

    while (response.candidates?.[0]?.finishReason === "MAX_TOKENS") {
        const continuation = await chat.sendMessage({ message: "CONTINUE. DO NOT SIMPLIFY. PROVIDE THE ENTIRE SCRIPT FROM LAST LINE." });
        fullCode += continuation.text || "";
        response = continuation;
    }

    return fullCode.trim().replace(/^```python/gm, '').replace(/^```/gm, '').replace(/^'''python/gm, '');
}