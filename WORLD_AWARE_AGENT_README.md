# World-Aware Agent System

## Overview

The World-Aware Generative Image System is a comprehensive agent architecture that replaces the simple JUDGE_C_MODEL (Memory Judge) with a sophisticated multi-layer system that ensures object permanence, handles occlusion correctly, and separates perception from reasoning.

## Components

### 1. **World State (`worldState.ts`)**
- **Purpose**: The source of truth for what exists in the scene
- **Key Features**:
  - Explicit object tracking (position, status, confidence)
  - Support for object states: `present`, `occluded`, `removed`
  - Persistent storage across frames
  - Camera state management

### 2. **Perception Layer (`perceptionLayer.ts`)**
- **Purpose**: Vision-based detection of visible objects only
- **Key Features**:
  - Uses Gemini Vision API for object detection
  - NO reasoning or inference - strictly what's visible
  - Returns structured detection results with bounding boxes and confidence

### 3. **Judge Agent (`judgeAgent.ts`)**
- **Purpose**: World reasoning and consistency validation
- **Key Features**:
  - Reasons about object permanence and occlusion
  - Applies domain-specific rules
  - Generates state change proposals in structured JSON
  - Uses `gemini-2.5-pro` for high-quality reasoning

### 4. **State Engine (`stateEngine.ts`)**
- **Purpose**: Deterministic state updates (non-LLM)
- **Key Features**:
  - Apply state changes from Judge Agent
  - Validate state consistency
  - Handle object lifecycle (add/update/remove)
  - Pure functional logic - no AI inference

### 5. **Occlusion Rules (`occlusionRules.ts`)**
- **Purpose**: Domain knowledge about object relationships
- **Key Features**:
  - Seated person → chair occluded
  - Standing person → chair revealed
  - Persistence rules for different object types

### 6. **Integration Layer (`worldAwareIntegration.ts`)**
- **Purpose**: Connects agent system with existing Gemini service
- **Key Features**:
  - Backward compatible with existing code
  - Replaces JUDGE_C_MODEL in validation flow
  - Provides memory context for scene consistency

## How It Works

```
┌──────────────────────────────────────────────────────────┐
│                  Image Generation Request                 │
└──────────────────────────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────┐
│             👁️  PERCEPTION LAYER                          │
│  Detect visible objects (what we can SEE)                │
│  - No reasoning or inference                             │
│  - Pure vision-based detection                           │
└──────────────────────────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────┐
│             🕵️  JUDGE AGENT                               │
│  Reason about world state (what EXISTS)                  │
│  - Compare visible vs world state                        │
│  - Apply occlusion rules                                 │
│  - Generate state changes                                │
└──────────────────────────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────┐
│             ⚙️  STATE ENGINE                              │
│  Update world state deterministically                    │
│  - Apply state changes                                   │
│  - Validate consistency                                  │
│  - NO AI inference                                       │
└──────────────────────────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────┐
│             💾  WORLD STATE STORE                         │
│  Persist for next frame                                  │
└──────────────────────────────────────────────────────────┘
```

## Integration Points

### In `geminiService.ts`

1. **JUDGE_C_MODEL**: Now references `gemini-2.5-pro` with comment indicating World-Aware Agent usage
2. **MultiJudgeValidator**: Initializes `WorldAwareAgent` and uses it instead of simple memory check
3. **SceneGraphMemory**: Uses World-Aware Agent's perception layer for metadata extraction

### Validation Flow

**Old Flow (Judge C - Memory):**
```python
# Simple memory check
if memory_context:
    Check if objects from previous frame still exist
    Return score
```

**New Flow (World-Aware Agent):**
```python
# Comprehensive world reasoning
1. Perception Layer → Detect visible objects
2. Get current world state from store
3. Judge Agent → Reason about:
   - Which objects should exist vs are visible?
   - Are missing objects occluded or removed?
   - Do visible poses explain occlusion?
4. State Engine → Apply changes deterministically
5. Return validation score + state changes
```

## Key Principles

1. **Gemini is NOT the source of truth** - World State Store is
2. **World state is stored explicitly** - Not inferred per-frame
3. **All changes are state transitions** - Trackable and auditable
4. **Vision = deterministic, Reasoning = agent, Rendering = generative**

## Example Scenarios

### Scenario 1: Object Permanence

**Frame 1:**
- Person sitting on chair
- World State: `{person: present, chair: occluded}`

**User Instruction:** "Person stands up"

**Frame 2:**
- Perception detects: person (standing), chair (visible)
- Judge reasons: Chair was occluded, now revealed
- State updates: `{person: present, chair: present}`
- Validation: ✅ Chair persisted correctly

### Scenario 2: Occlusion Handling

**Frame 1:**
- Person standing in front of table
- World State: `{person: present, table: present}`

**Frame 2:**
- Person moves behind table
- Perception detects: table, person (partially)
- Judge reasons: Person not fully visible, likely behind table
- State updates: `{person: occluded (behind table), table: present}`
- Validation: ✅ Person still exists in world state

## Configuration

### Model Assignments

```python
JUDGE_C_MODEL = "gemini-2.5-pro"  # World-Aware Agent reasoning
PERCEPTION_MODEL = "gemini-2.5-flash"  # Fast detection
MEMORY_MODEL = "gemini-2.5-flash"  # Legacy compatibility
```

### Scoring Weights

```python
weights = {
    'logic': 0.30,        # Core logic and anatomy
    'quality': 0.20,      # Technical quality
    'world_aware': 0.30,  # 🌍 World consistency (NEW!)
    'face': 0.20          # 🎭 Face verification
}
```

### Thresholds

- **Min confidence for object persistence:** 0.6
- **Unseen frame threshold:** 3 frames
- **Validation pass score:** 0.80

## Benefits

1. ✅ **Object Permanence** - Objects don't vanish unexpectedly
2. ✅ **Occlusion Awareness** - Hidden objects still tracked
3. ✅ **Consistency** - State changes are logical and auditable
4. ✅ **Scalability** - Deterministic state engine, no prompt bloat
5. ✅ **Debuggable** - Full state export/import capability

## Usage Example

```python
# Initialize
world_agent = WorldAwareAgent(client, "gemini-2.5-pro")
world_agent.initializeScene("meeting_room_001", "office")

# Validate image
result = await world_agent.validateWithWorldReasoning(
    image_bytes=generated_image,
    client=gemini_client,
    scene_context="Office meeting room",
    user_instruction="People stand up from chairs"
)

print(f"Valid: {result.is_valid}")
print(f"Score: {result.score:.2f}")
print(f"State changes: {len(result.judge_decision.state_changes)}")
print(f"World state: {result.world_state.objects}")
```

## Troubleshooting

### Issue: Objects keep disappearing
- **Check**: Object confidence scores
- **Solution**: Increase MIN_CONFIDENCE_FOR_PERSISTENCE in occlusionRules.ts

### Issue: Validation failing unexpectedly
- **Check**: World state summary with `getStateSummary()`
- **Solution**: Review judge_decision.reasoning for insights

### Issue: State inconsistencies
- **Check**: Validation errors in state engine
- **Solution**: Review state changes and occlusion rules

## Files Created

- ✅ `services/worldState.ts` - World state schema and store
- ✅ `services/perceptionLayer.ts` - Vision-based object detection
- ✅ `services/judgeAgent.ts` - World reasoning agent
- ✅ `services/stateEngine.ts` - Deterministic state updates
- ✅ `services/occlusionRules.ts` - Domain knowledge rules
- ✅ `services/worldAwareIntegration.ts` - Integration layer

## Modified Files

- ✅ `services/geminiService.ts` - Integrated World-Aware Agent into MultiJudgeValidator and SceneGraphMemory
