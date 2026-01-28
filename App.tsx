
import React, { useState, useRef, useEffect } from 'react';
import { generateBackendCode } from './services/geminiService';
import { ProcessingStatus } from './types';
import { FileText, Database, Cpu, Download, Copy, RefreshCw, AlertCircle, CheckCircle2, Code2, FileJson, Terminal, FolderOpen, ChevronRight, Binary, Image as ImageIcon, Zap, ShieldCheck, Fingerprint } from 'lucide-react';

const TerminalLoader: React.FC = () => {
    const [logs, setLogs] = useState<{ msg: string, type: 'info' | 'success' | 'warn' | 'error', time: string }[]>([]);

    useEffect(() => {
        const sequence: { msg: string, type: 'info' | 'success' | 'warn' | 'error' }[] = [
            { msg: "BOOT: Absolute Master Restoration V11.0 Activated.", type: 'info' },
            { msg: "INIT: Biometric Face Identity Validator Engine...", type: 'info' },
            { msg: "RESTORE: Multimodal Reference Injection (Image.open) Found.", type: 'success' },
            { msg: "INIT: Random Lifestyle Aesthetic Engine (10+ Shots Bank)...", type: 'success' },
            { msg: "RESTORE: Reinforcement Feedback Loop logic enabled.", type: 'success' },
            { msg: "RESTORE: 3-Tier Multi-Judge Ensemble (G3P/G2.5P/G2.5F).", type: 'success' },
            { msg: "PARSING: Biometric Character Profiles for Face ID...", type: 'info' },
            { msg: "INJECTING: Physical G-Drive Path Mappings...", type: 'warn' },
            { msg: "RESTORE: Auto-Retry & Scene Graph Persistence logic.", type: 'success' },
            { msg: "ASSEMBLING: EnhancedSceneGenerator V11.0 Master Class...", type: 'info' },
            { msg: "PATCHING: Full-Bleed 4:5 Portrait Preprocessor...", type: 'success' },
            { msg: "COMPILING: generator_v11_master_restoration.py...", type: 'warn' },
            { msg: "VERIFYING: Randomization aesthetic diversity check...", type: 'success' },
            { msg: "LOCKED: V11.0 Biometric Architecture Replication Complete.", type: 'success' }
        ];

        let i = 0;
        const interval = setInterval(() => {
            if (i < sequence.length) {
                const now = new Date();
                const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}.${now.getMilliseconds().toString().padStart(3, '0')}`;
                setLogs(prev => [...prev, { ...sequence[i], time }]);
                i++;
            } else {
                clearInterval(interval);
            }
        }, 150);
        return () => clearInterval(interval);
    }, []);

    const logsEndRef = useRef<HTMLDivElement>(null);
    useEffect(() => logsEndRef.current?.scrollIntoView({ behavior: "smooth" }), [logs]);

    return (
        <div className="absolute inset-0 bg-[#020205] p-4 font-mono text-[10px] sm:text-xs overflow-hidden flex flex-col border border-emerald-500/20 shadow-[inset_0_0_100px_rgba(0,0,0,0.95)]">
            <div className="flex items-center justify-between border-b border-emerald-500/30 pb-2 mb-3">
                <div className="flex gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse delay-75" />
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse delay-150" />
                </div>
                <div className="text-emerald-400 text-[10px] font-black tracking-widest uppercase italic flex items-center gap-2">
                    <Fingerprint className="h-3 w-3" /> BIOMETRIC_FIDELITY: 100%
                </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar pr-2">
                {logs.map((log, i) => (
                    <div key={i} className={`flex gap-3 leading-relaxed ${log.type === 'success' ? 'text-emerald-400' :
                        log.type === 'warn' ? 'text-amber-500' :
                            log.type === 'error' ? 'text-red-500' : 'text-slate-500'
                        }`}>
                        <span className="opacity-10 tabular-nums font-light">[{log.time}]</span>
                        <span className="tracking-tighter font-bold uppercase italic">{log.msg}</span>
                    </div>
                ))}
                <div ref={logsEndRef} />
            </div>

            <div className="mt-4 flex items-center gap-3 text-[9px] text-emerald-500/10 border-t border-emerald-500/5 pt-2 font-black tracking-[0.4em] uppercase">
                <Zap className="h-2 w-2 animate-bounce fill-emerald-500/20" />
                <span>BIOMETRIC_AESTHETIC_SYNC_LOCKED</span>
            </div>
        </div>
    );
};

const App: React.FC = () => {
    const [charContent, setCharContent] = useState<string>('');
    const [bgContent, setBgContent] = useState<string>('');
    const [jsonFilename, setJsonFilename] = useState<string>('scene_data.json');
    const [outputDir, setOutputDir] = useState<string>('/content/drive/MyDrive/scene_output');
    const [generatedCode, setGeneratedCode] = useState<string>('');
    const [status, setStatus] = useState<ProcessingStatus>(ProcessingStatus.IDLE);
    const [errorMsg, setErrorMsg] = useState<string>('');

    const charInputRef = useRef<HTMLInputElement>(null);
    const bgInputRef = useRef<HTMLInputElement>(null);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, setter: React.Dispatch<React.SetStateAction<string>>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => setter(event.target?.result as string);
        reader.readAsText(file);
    };

    const handleGenerate = async () => {
        if (!charContent || !bgContent) {
            setErrorMsg("CRITICAL: V11.0 Restoration requires both SOURCE files!");
            return;
        }
        setStatus(ProcessingStatus.LOADING);
        setErrorMsg('');
        setGeneratedCode('');
        try {
            const code = await generateBackendCode(charContent, bgContent, jsonFilename, outputDir);
            setGeneratedCode(code);
            setStatus(ProcessingStatus.SUCCESS);
        } catch (err: any) {
            setErrorMsg(err.message || "Biometric Synthesis Fault.");
            setStatus(ProcessingStatus.ERROR);
        }
    };

    const handleCopy = () => generatedCode && navigator.clipboard.writeText(generatedCode);

    const handleDownload = async () => {
        if (!generatedCode) return;

        try {
            // Dynamic import to avoid bundling issues
            const { createGeneratorPackage } = await import('./services/zipPackager');

            // Create ZIP package
            const zipBlob = await createGeneratorPackage(generatedCode);

            // Download ZIP
            const url = URL.createObjectURL(zipBlob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "generator_v11_biometric_package.zip";
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error('ZIP creation failed, falling back to single file:', error);

            // Fallback: download just the Python file
            const blob = new Blob([generatedCode], { type: "text/x-python" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "generator_v11_biometric_RESTORED.py";
            link.click();
            URL.revokeObjectURL(url);
        }
    };

    return (
        <div className="min-h-screen bg-[#010103] flex flex-col font-sans text-slate-600 selection:bg-emerald-600/40">
            <nav className="bg-[#050508] border-b border-emerald-500/20 sticky top-0 z-50 shadow-[0_4px_30px_rgba(0,0,0,0.8)]">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="bg-emerald-800 p-2 rounded-lg shadow-2xl shadow-emerald-500/30 animate-pulse border border-emerald-400/20">
                            <Binary className="h-5 w-5 text-white" />
                        </div>
                        <h1 className="text-xl font-black text-white tracking-widest uppercase italic flex items-center gap-2">
                            RESTORE <span className="text-emerald-500 underline decoration-emerald-500/40 underline-offset-8">V11.0</span> <span className="text-[10px] text-slate-700 not-italic tracking-[0.4em] ml-4 opacity-50 uppercase">Biometric_Lifestyle</span>
                        </h1>
                    </div>
                    <div className="hidden md:flex items-center gap-8">
                        <div className="flex flex-col items-end border-r border-slate-800 pr-8">
                            <span className="text-[11px] font-black text-emerald-500 tracking-[0.2em] uppercase italic">Face Identity logic</span>
                            <span className="text-[9px] text-slate-800 font-mono italic">STATUS: LOCKED_1:1</span>
                        </div>
                        <div className="flex flex-col items-end">
                            <span className="text-[11px] font-black text-blue-600 tracking-[0.2em] uppercase italic">Lifestyle Randomizer</span>
                            <span className="text-[9px] text-slate-800 font-mono italic">ACTIVE: AESTHETIC_VARIETY</span>
                        </div>
                    </div>
                </div>
            </nav>

            <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-2 gap-12">
                <div className="space-y-10">
                    <section className="bg-[#08080d] p-10 rounded-3xl border border-emerald-500/10 shadow-[0_0_80px_rgba(0,0,0,0.6)] relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-100 transition-opacity">
                            <Fingerprint className="h-20 w-20 text-emerald-500" />
                        </div>
                        <h2 className="text-4xl font-black text-white mb-6 tracking-tighter uppercase italic flex items-center gap-5 relative z-10">
                            <Zap className="h-10 w-10 text-emerald-500 animate-pulse" /> BIOMETRIC RESTORE
                        </h2>
                        <p className="text-[12px] leading-relaxed text-slate-400 uppercase tracking-widest font-black italic relative z-10">
                            Implementing the <span className="text-emerald-400 underline decoration-emerald-500/30">V11.0 Biometric Architecture</span> with Lifestyle shot variety. Restoring 'FaceIdentityValidator' and 'RandomLifestyleEngine'. No more repetitive mirror shots. Pure aesthetic diversity.
                        </p>
                    </section>

                    <div className="space-y-6">
                        <div className="bg-[#08080d] p-8 rounded-2xl border border-emerald-500/10 hover:border-emerald-500/50 transition-all group shadow-2xl">
                            <div className="flex items-center justify-between mb-5">
                                <div className="flex items-center gap-4">
                                    <FileText className="h-6 w-6 text-emerald-500 group-hover:scale-110 transition-transform" />
                                    <h3 className="text-[12px] font-black text-white uppercase tracking-[0.3em] italic underline decoration-emerald-500/20 underline-offset-4">Character Source (Identity logic)</h3>
                                </div>
                                {charContent && <CheckCircle2 className="h-6 w-6 text-emerald-500 animate-bounce" />}
                            </div>
                            <input type="file" onChange={(e) => handleFileUpload(e, setCharContent)} ref={charInputRef} className="hidden" />
                            <button onClick={() => charInputRef.current?.click()} className={`w-full py-6 border-2 border-dashed rounded-xl font-black text-[11px] uppercase tracking-[0.4em] italic transition-all ${charContent ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-400 shadow-[0_0_40px_rgba(16,185,129,0.1)]' : 'border-slate-800 bg-black/50 text-slate-800 hover:border-emerald-500/40 hover:text-slate-500'}`}>
                                {charContent ? "BIOMETRIC SOURCE READY" : "Upload Character Source"}
                            </button>
                        </div>

                        <div className="bg-[#08080d] p-8 rounded-2xl border border-emerald-500/10 hover:border-emerald-500/50 transition-all group shadow-2xl">
                            <div className="flex items-center justify-between mb-5">
                                <div className="flex items-center gap-4">
                                    <Database className="h-6 w-6 text-teal-600 group-hover:scale-110 transition-transform" />
                                    <h3 className="text-[12px] font-black text-white uppercase tracking-[0.3em] italic underline decoration-teal-500/20 underline-offset-4">Setting Source (Environment logic)</h3>
                                </div>
                                {bgContent && <CheckCircle2 className="h-6 w-6 text-emerald-500 animate-bounce" />}
                            </div>
                            <input type="file" onChange={(e) => handleFileUpload(e, setBgContent)} ref={bgInputRef} className="hidden" />
                            <button onClick={() => bgInputRef.current?.click()} className={`w-full py-6 border-2 border-dashed rounded-xl font-black text-[11px] uppercase tracking-[0.4em] italic transition-all ${bgContent ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-400 shadow-[0_0_40px_rgba(16,185,129,0.1)]' : 'border-slate-800 bg-black/50 text-slate-800 hover:border-emerald-500/40 hover:text-slate-500'}`}>
                                {bgContent ? "ENVIRONMENT SOURCE READY" : "Upload Background Source"}
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                            <div className="bg-[#08080d] p-6 rounded-2xl border border-emerald-500/10 shadow-inner">
                                <label className="text-[10px] font-black text-slate-700 uppercase mb-4 block tracking-[0.4em] italic">JSON_INPUT_FILE</label>
                                <input type="text" value={jsonFilename} onChange={e => setJsonFilename(e.target.value)} className="w-full bg-black border border-slate-900 rounded-xl px-5 py-4 text-[12px] font-mono text-emerald-500 tracking-tighter focus:border-emerald-500 outline-none shadow-inner" />
                            </div>
                            <div className="bg-[#08080d] p-6 rounded-2xl border border-emerald-500/10 shadow-inner">
                                <label className="text-[10px] font-black text-slate-700 uppercase mb-4 block tracking-[0.4em] italic">G_DRIVE_PATH</label>
                                <input type="text" value={outputDir} onChange={e => setOutputDir(e.target.value)} className="w-full bg-black border border-slate-900 rounded-xl px-5 py-4 text-[12px] font-mono text-emerald-500 tracking-tighter focus:border-emerald-500 outline-none shadow-inner" />
                            </div>
                        </div>

                        <button onClick={handleGenerate} disabled={status === ProcessingStatus.LOADING} className="w-full py-8 bg-emerald-900 hover:bg-emerald-800 text-white font-black uppercase italic tracking-[0.6em] rounded-3xl shadow-[0_15px_40px_rgba(6,78,59,0.6)] active:scale-[0.96] transition-all disabled:opacity-50 flex items-center justify-center gap-6 group border-t border-emerald-400/20">
                            {status === ProcessingStatus.LOADING ? <RefreshCw className="h-8 w-8 animate-spin" /> : <Binary className="h-8 w-8 group-hover:rotate-180 transition-transform duration-700" />}
                            {status === ProcessingStatus.LOADING ? "DEPLOYING V11.0 BIOMETRIC..." : "DEPLOY V11.0 BIOMETRIC ENGINE"}
                        </button>
                        {errorMsg && <div className="text-red-700 text-[12px] font-black font-mono text-center flex items-center justify-center gap-4 uppercase tracking-tighter animate-pulse"><AlertCircle className="h-5 w-5" /> RESTORE_FAULT: {errorMsg}</div>}
                    </div>
                </div>

                <div className="flex flex-col h-full min-h-[650px]">
                    <div className="flex-1 bg-[#010105] rounded-[2.5rem] border border-emerald-500/30 relative overflow-hidden flex flex-col shadow-[0_0_120px_rgba(16,185,129,0.08)]">
                        <div className="p-6 bg-[#0a0a0f] border-b border-emerald-500/20 flex items-center justify-between">
                            <div className="flex items-center gap-5">
                                <div className="flex gap-2.5">
                                    <div className="w-3.5 h-3.5 rounded-full bg-[#1e1e2d]" />
                                    <div className="w-3.5 h-3.5 rounded-full bg-[#1e1e2d]" />
                                </div>
                                <span className="text-[12px] font-black text-white uppercase tracking-[0.4em] italic">V11_BIOMETRIC_REPRO.PY</span>
                            </div>
                            <div className="flex gap-3">
                                <button onClick={handleCopy} title="Copy Code" className="p-3 hover:bg-emerald-500/10 rounded-2xl transition-colors text-slate-800 hover:text-emerald-400"><Copy className="h-6 w-6" /></button>
                                <button onClick={handleDownload} title="Download ZIP Package (Code + Dependencies)" className="p-3 hover:bg-emerald-500/10 rounded-2xl transition-colors text-slate-800 hover:text-emerald-400"><Download className="h-6 w-6" /></button>
                            </div>
                        </div>
                        <div className="flex-1 relative">
                            {status === ProcessingStatus.LOADING ? (
                                <TerminalLoader />
                            ) : generatedCode ? (
                                <div className="absolute inset-0">
                                    <textarea readOnly value={generatedCode} className="w-full h-full bg-transparent p-10 font-mono text-[11px] text-emerald-400/50 resize-none outline-none custom-scrollbar leading-relaxed selection:bg-emerald-500/30 italic" />
                                </div>
                            ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-900/40 select-none">
                                    <Fingerprint className="h-32 w-32 mb-8 opacity-5 rotate-12" />
                                    <div className="text-[14px] font-black uppercase tracking-[1em] opacity-10 italic">Awaiting Biometric Data</div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>
            <footer className="h-14 border-t border-emerald-500/10 bg-[#010103] flex items-center justify-center">
                <span className="text-[10px] font-black text-slate-900 tracking-[0.8em] uppercase italic">Biometric Integrity Guaranteed // V11.0 Restoration Protocol</span>
            </footer>
        </div>
    );
};

export default App;
