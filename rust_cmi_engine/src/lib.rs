// cmi engine - memory aware context for scene generation

use pyo3::prelude::*;
use pyo3::exceptions::{PyRuntimeError, PyValueError};
use std::collections::HashMap;
use serde::{Deserialize, Serialize};
use chrono::{DateTime, Utc};
use dashmap::DashMap;
use thiserror::Error;

#[derive(Error, Debug)]
pub enum CMIError {

    #[error("Context trace not found for object '{0}'")]
    TraceNotFound(String),
    
    #[error("Invalid confidence score: {0} (must be between 0.0 and 1.0)")]
    InvalidConfidence(f64),
    
    #[error("Memory corruption detected: checksum mismatch")]
    CorruptedMemory,
    
    #[error("Conflict detected: {0}")]
    ConflictDetected(String),
    
    #[error("Serialization failed: {0}")]
    SerializationError(String),
}

impl From<CMIError> for PyErr {
    fn from(err: CMIError) -> PyErr {
        PyRuntimeError::new_err(err.to_string())
    }
}

// context trace struct
#[derive(Debug, Clone, Serialize, Deserialize)]
#[pyclass]
pub struct ContextTrace {
    /// Unique identifier for the object/decision
    #[pyo3(get)]
    pub object_id: String,
    
    /// Reasoning behind the decision (e.g., "Chair occluded by seated person")
    #[pyo3(get)]
    pub rationale: String,
    
    /// Confidence score (0.0-1.0) from the judge/perception layer
    #[pyo3(get)]
    pub confidence: f64,
    
    /// Frame number when this trace was created
    #[pyo3(get)]
    pub frame_number: u32,
    
    /// Which judge/agent made this decision
    #[pyo3(get)]
    pub source: String,
    
    /// ISO timestamp
    #[pyo3(get)]
    pub timestamp: String,
    
    /// Metadata JSON (flexible for future extensions)
    #[pyo3(get)]
    pub metadata: String,
}

#[pymethods]
impl ContextTrace {
    #[new]
    pub fn new(
        object_id: String,
        rationale: String,
        confidence: f64,
        frame_number: u32,
        source: String,
    ) -> PyResult<Self> {
        if !(0.0..=1.0).contains(&confidence) {
            return Err(CMIError::InvalidConfidence(confidence).into());
        }
        
        Ok(ContextTrace {
            object_id,
            rationale,
            confidence,
            frame_number,
            source,
            timestamp: Utc::now().to_rfc3339(),
            metadata: "{}".to_string(),
        })
    }
    
    pub fn calc_entropy(&self, current_frame: u32, decay_rate: f64) -> f64 {
        let frames_elapsed = current_frame.saturating_sub(self.frame_number);
        self.confidence * decay_rate.powi(frames_elapsed as i32)
    }
    
    pub fn has_drifted(&self, current_frame: u32, decay_rate: f64, threshold: f64) -> bool {
        self.calc_entropy(current_frame, decay_rate) < threshold
    }
    
    fn __repr__(&self) -> String {
        format!(
            "ContextTrace(id={}, frame={}, conf={:.2}, source={})",
            self.object_id, self.frame_number, self.confidence, self.source
        )
    }
}

/// contextual memory engine
#[pyclass]
pub struct CMIEngine {
    /// Thread-safe
    traces: DashMap<String, Vec<ContextTrace>>,
    
    /// configuration
    #[pyo3(get, set)]
    pub decay_rate: f64,
    
    #[pyo3(get, set)]
    pub entropy_threshold: f64,
    
    /// Statistics
    #[pyo3(get)]
    pub total_traces: usize,
}

#[pymethods]
impl CMIEngine {
    /// new CMI engine with default settings
    #[new]
    #[pyo3(signature = (decay_rate=0.95, entropy_threshold=0.5))]
    pub fn new(decay_rate: f64, entropy_threshold: f64) -> PyResult<Self> {
        if !(0.0..=1.0).contains(&decay_rate) {
            return Err(PyValueError::new_err(
                "decay_rate must be between 0.0 and 1.0"
            ));
        }
        
        Ok(CMIEngine {
            traces: DashMap::new(),
            decay_rate,
            entropy_threshold,
            total_traces: 0,
        })
    }

    pub fn add_trace(&mut self, trace: ContextTrace) -> PyResult<bool> {
        let object_id = trace.object_id.clone();
        
        self.traces
            .entry(object_id)
            .or_insert_with(Vec::new)
            .push(trace);
        
        self.total_traces += 1;
        Ok(true)
    }
    
    pub fn get_traces(&self, object_id: &str) -> PyResult<Vec<ContextTrace>> {
        match self.traces.get(object_id) {
            Some(traces) => Ok(traces.clone()),
            None => Err(CMIError::TraceNotFound(object_id.to_string()).into()),
        }
    }

    pub fn calc_object_entropy(&self, object_id: &str, current_frame: u32) -> PyResult<f64> {
        let traces = self.traces.get(object_id)
            .ok_or_else(|| CMIError::TraceNotFound(object_id.to_string()))?;
        
        if traces.is_empty() {
            return Ok(0.0);
        }
        
        // Use the most recent trace for entropy calculation
        let latest = traces.last().unwrap();
        Ok(latest.calc_entropy(current_frame, self.decay_rate))
    }
    
    pub fn has_object_drifted(&self, object_id: &str, current_frame: u32) -> PyResult<bool> {
        let entropy = self.calc_object_entropy(object_id, current_frame)?;
        Ok(entropy < self.entropy_threshold)
    }
    
    pub fn detect_conflicts(&self, object_id: &str) -> PyResult<HashMap<String, String>> {
        let traces = self.traces.get(object_id)
            .ok_or_else(|| CMIError::TraceNotFound(object_id.to_string()))?;
        
        let mut result = HashMap::new();
        result.insert("object_id".to_string(), object_id.to_string());
        
        if traces.len() < 2 {
            result.insert("conflict".to_string(), "false".to_string());
            result.insert("reason".to_string(), "insufficient_history".to_string());
            return Ok(result);
        }
        
        // Simple conflict detection: Check if rationales contain contradictory keywords
        let conflict_patterns = [
            (vec!["red", "merah"], vec!["blue", "biru"]),
            (vec!["standing", "berdiri"], vec!["sitting", "duduk"]),
            (vec!["visible", "terlihat"], vec!["hidden", "tersembunyi"]),
        ];
        
        for (i, trace_a) in traces.iter().enumerate() {
            for trace_b in traces.iter().skip(i + 1) {
                let rationale_a = trace_a.rationale.to_lowercase();
                let rationale_b = trace_b.rationale.to_lowercase();
                
                for (group_a, group_b) in &conflict_patterns {
                    let has_a = group_a.iter().any(|kw| rationale_a.contains(kw));
                    let has_b = group_b.iter().any(|kw| rationale_b.contains(kw));
                    
                    if has_a && has_b {
                        result.insert("conflict".to_string(), "true".to_string());
                        result.insert(
                            "description".to_string(),
                            format!(
                                "Contradiction detected: Frame {} vs Frame {}",
                                trace_a.frame_number, trace_b.frame_number
                            ),
                        );
                        result.insert("trace_a".to_string(), trace_a.rationale.clone());
                        result.insert("trace_b".to_string(), trace_b.rationale.clone());
                        return Ok(result);
                    }
                }
            }
        }
        
        result.insert("conflict".to_string(), "false".to_string());
        Ok(result)
    }
    
    pub fn get_all_objects(&self) -> Vec<String> {
        self.traces.iter().map(|entry| entry.key().clone()).collect()
    }
    
    pub fn clear(&mut self) {
        self.traces.clear();
        self.total_traces = 0;
    }
    
    pub fn export_json(&self) -> PyResult<String> {
        let mut export_map: HashMap<String, Vec<ContextTrace>> = HashMap::new();
        
        for entry in self.traces.iter() {
            export_map.insert(entry.key().clone(), entry.value().clone());
        }
        
        serde_json::to_string(&export_map)
            .map_err(|e| CMIError::SerializationError(e.to_string()).into())
    }
    
    pub fn import_json(&mut self, json_str: &str) -> PyResult<bool> {
        let import_map: HashMap<String, Vec<ContextTrace>> = serde_json::from_str(json_str)
            .map_err(|e| CMIError::SerializationError(e.to_string()))?;
        
        self.traces.clear();
        self.total_traces = 0;
        
        for (object_id, traces) in import_map {
            self.total_traces += traces.len();
            self.traces.insert(object_id, traces);
        }
        
        Ok(true)
    }
    
    fn __repr__(&self) -> String {
        format!(
            "CMIEngine(objects={}, traces={}, decay={:.2}, threshold={:.2})",
            self.traces.len(),
            self.total_traces,
            self.decay_rate,
            self.entropy_threshold
        )
    }
}

// ============================================================================
// PYTHON MODULE REGISTRATION
// ============================================================================

/// CMI Core - High-Performance Contextual Memory Intelligence
#[pymodule]
fn cmi_core(_py: Python, m: &PyModule) -> PyResult<()> {
    m.add_class::<ContextTrace>()?;
    m.add_class::<CMIEngine>()?;
    
    // Module metadata
    m.add("__version__", env!("CARGO_PKG_VERSION"))?;
    m.add("__author__", "AI Generator Factory Team")?;
    
    Ok(())
}

// ============================================================================
// UNIT TESTS
// ============================================================================

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_context_trace_creation() {
        let trace = ContextTrace::new(
            "chair_001".to_string(),
            "Red chair at left corner".to_string(),
            0.9,
            1,
            "Judge_A".to_string(),
        ).unwrap();
        
        assert_eq!(trace.object_id, "chair_001");
        assert_eq!(trace.confidence, 0.9);
    }
    
    #[test]
    fn test_entropy_calculation() {
        let trace = ContextTrace::new(
            "obj".to_string(),
            "test".to_string(),
            1.0,
            1,
            "test".to_string(),
        ).unwrap();
        
        // Decay: 1.0 * 0.9^5 = 0.59049
        let entropy = trace.calc_entropy(6, 0.9);
        assert!((entropy - 0.59049).abs() < 0.001);
    }
    
    #[test]
    fn test_cmi_engine_basic() {
        let mut engine = CMIEngine::new(0.95, 0.5).unwrap();
        
        let trace = ContextTrace::new(
            "test_obj".to_string(),
            "Test rationale".to_string(),
            0.8,
            1,
            "TestJudge".to_string(),
        ).unwrap();
        
        assert!(engine.add_trace(trace).unwrap());
        assert_eq!(engine.total_traces, 1);
        
        let entropy = engine.calc_object_entropy("test_obj", 2).unwrap();
        assert!(entropy > 0.7 && entropy < 0.8);
    }
    
    #[test]
    fn test_conflict_detection() {
        let mut engine = CMIEngine::new(0.95, 0.5).unwrap();
        
        let trace1 = ContextTrace::new(
            "outfit".to_string(),
            "Character wearing red shirt".to_string(),
            0.9,
            1,
            "Judge".to_string(),
        ).unwrap();
        
        let trace2 = ContextTrace::new(
            "outfit".to_string(),
            "Character wearing blue shirt".to_string(),
            0.9,
            5,
            "Judge".to_string(),
        ).unwrap();
        
        engine.add_trace(trace1).unwrap();
        engine.add_trace(trace2).unwrap();
        
        let result = engine.detect_conflicts("outfit").unwrap();
        assert_eq!(result.get("conflict").unwrap(), "true");
    }
}
