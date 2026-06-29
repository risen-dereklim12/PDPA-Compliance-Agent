import React, { useState, useEffect } from "react";
import { PRESETS } from "./data/presets";
import { AnalysisResponse, DetectedPII, RiskLevel } from "./types";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  FileText,
  Upload,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Play,
  RotateCcw,
  Eye,
  EyeOff,
  Copy,
  Download,
  Flame,
  Info,
  Terminal,
  ChevronRight,
  Sparkles,
  FileSpreadsheet
} from "lucide-react";

export default function App() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PRESETS[0].id);
  const [customContext, setCustomContext] = useState<string>(PRESETS[0].context);
  const [customText, setCustomText] = useState<string>(PRESETS[0].defaultText);
  const [customFile, setCustomFile] = useState<string | null>(null);
  const [customFileMime, setCustomFileMime] = useState<string | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  
  // Interactive Simulation States
  const [remediationApplied, setRemediationApplied] = useState<boolean>(false);
  const [hoveredPII, setHoveredPII] = useState<DetectedPII | null>(null);
  const [activeTab, setActiveTab] = useState<"evaluation" | "reasonable" | "remediation">("evaluation");
  const [exportSuccess, setExportSuccess] = useState<boolean>(false);

  // Load preset data on select
  useEffect(() => {
    const preset = PRESETS.find((p) => p.id === selectedPresetId);
    if (preset) {
      setCustomContext(preset.context);
      setCustomText(preset.defaultText);
      setCustomFile(null);
      setCustomFileMime(null);
      setCustomFileName(null);
      setRemediationApplied(false);
      setHoveredPII(null);
    }
  }, [selectedPresetId]);

  // Handle file upload (images, PDFs, DOCX) & base64 conversion
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomFile(reader.result as string);
        let mime = file.type;
        if (!mime && file.name.endsWith(".docx")) {
          mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        }
        setCustomFileMime(mime);
        setCustomFileName(file.name);
        setCustomText(""); // Clear text since we are doing file analysis
        setSelectedPresetId(""); // Clear preset
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const isAccepted = file.type.startsWith("image/") || file.type === "application/pdf" || file.name.endsWith(".docx");
      if (isAccepted) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setCustomFile(reader.result as string);
          let mime = file.type;
          if (!mime && file.name.endsWith(".docx")) {
            mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
          }
          setCustomFileMime(mime);
          setCustomFileName(file.name);
          setCustomText("");
          setSelectedPresetId("");
        };
        reader.readAsDataURL(file);
      }
    }
  };

  // Perform Agentic PDPA Compliance Scan
  const runAnalysis = async () => {
    setIsAnalyzing(true);
    setError(null);
    setAnalysisResult(null);
    setRemediationApplied(false);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          context: customContext,
          text: customText || undefined,
          image: customFile || undefined,
          mimeType: customFileMime || undefined,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to parse document.");
      }

      const data: AnalysisResponse = await res.json();
      setAnalysisResult(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An unexpected error occurred during analysis.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Run initial analysis automatically on mount for first preset
  useEffect(() => {
    runAnalysis();
  }, []);

  // Simple client-side remediation script simulator
  // Mask sensitive values detected in the document text
  const getRemediatedText = () => {
    if (!analysisResult) return customText;
    let text = analysisResult.extractedText || customText;
    
    // Sort PII by length descending to avoid partial matches
    const sortedPIIs = [...analysisResult.detectedPII].sort(
      (a, b) => b.value.length - a.value.length
    );

    sortedPIIs.forEach((pii) => {
      // Escape special characters in the regex search
      const escapedVal = pii.value.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
      const regex = new RegExp(escapedVal, "g");
      
      let masked = pii.value;
      if (pii.type === "NRIC_FIN") {
        // e.g., S1234567D -> SXXXX567D or SXXXX456D (keep prefix & last 3 digits + check digit)
        if (pii.value.length >= 9) {
          masked = pii.value.substring(0, 1) + "XXXX" + pii.value.substring(5);
        } else {
          masked = pii.value.substring(0, 1) + "XXXX" + pii.value.slice(-1);
        }
      } else if (pii.type === "PHONE_NUMBER") {
        masked = pii.value.replace(/\d/g, (char, index) => (index < 4 ? "*" : char));
      } else if (pii.type === "EMAIL_ADDRESS") {
        const [user, domain] = pii.value.split("@");
        if (user && domain) {
          masked = user.charAt(0) + "*****@" + domain;
        }
      } else if (pii.type === "FULL_NAME") {
        masked = pii.value.split(" ").map(w => w.charAt(0) + "*****").join(" ");
      } else {
        masked = "***** (REDACTED)";
      }

      text = text.replace(regex, masked);
    });

    return text;
  };
  // Reset to original settings
  const handleReset = () => {
    const preset = PRESETS[0];
    setSelectedPresetId(preset.id);
    setCustomContext(preset.context);
    setCustomText(preset.defaultText);
    setCustomFile(null);
    setCustomFileMime(null);
    setCustomFileName(null);
    setRemediationApplied(false);
    setAnalysisResult(null);
    setError(null);
  };

  // Export JSON Report Function
  const handleExport = () => {
    if (!analysisResult) return;
    const reportData = {
      timestamp: new Date().toISOString(),
      evaluatedContext: customContext,
      overallRiskLevel: analysisResult.overallRiskLevel,
      evaluationText: analysisResult.pdpaEvaluation,
      reasonableTest: analysisResult.reasonableTest,
      remediationChecklist: analysisResult.remediationPlan,
      detectedPII: analysisResult.detectedPII,
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pdpa-report-${customContext.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    link.click();
    URL.revokeObjectURL(url);

    setExportSuccess(true);
    setTimeout(() => setExportSuccess(false), 3000);
  };

  // Risk Color/Badge Helpers
  const getRiskBadgeStyles = (level: RiskLevel) => {
    switch (level) {
      case "HIGH":
        return {
          bg: "bg-rose-500",
          text: "text-rose-100",
          border: "border-rose-600",
          hoverBg: "hover:bg-rose-600",
          lightBg: "bg-rose-50/70 border border-rose-100 text-rose-800",
          indicator: "bg-rose-500"
        };
      case "MEDIUM":
        return {
          bg: "bg-amber-500",
          text: "text-amber-900",
          border: "border-amber-600",
          hoverBg: "hover:bg-amber-600",
          lightBg: "bg-amber-50/70 border border-amber-100 text-amber-800",
          indicator: "bg-amber-500"
        };
      case "LOW":
        return {
          bg: "bg-emerald-600",
          text: "text-emerald-100",
          border: "border-emerald-700",
          hoverBg: "hover:bg-emerald-700",
          lightBg: "bg-emerald-50/70 border border-emerald-100 text-emerald-800",
          indicator: "bg-emerald-500"
        };
    }
  };

  const getPIITypeLabel = (type: string) => {
    switch (type) {
      case "NRIC_FIN": return "NRIC / FIN Card";
      case "PHONE_NUMBER": return "Singapore Phone";
      case "FULL_NAME": return "Full Identity Name";
      case "EMAIL_ADDRESS": return "Email Address";
      case "POSTAL_ADDRESS": return "Postal Address";
      case "DATE_OF_BIRTH": return "Date of Birth";
      default: return type || "Other Personal Data";
    }
  };

  // Highlight matches in text
  const renderHighlightedText = (originalText: string) => {
    if (!analysisResult || !analysisResult.detectedPII.length) {
      return <span className="whitespace-pre-wrap">{originalText}</span>;
    }

    let elements: React.ReactNode[] = [];
    let currentIdx = 0;

    // We will extract positions of detected PII values
    const matches: { start: number; end: number; pii: DetectedPII }[] = [];
    
    analysisResult.detectedPII.forEach((pii) => {
      let index = originalText.indexOf(pii.value);
      while (index !== -1) {
        // Prevent duplicate overlaps
        if (!matches.some(m => (index >= m.start && index < m.end) || (index + pii.value.length > m.start && index + pii.value.length <= m.end))) {
          matches.push({
            start: index,
            end: index + pii.value.length,
            pii
          });
        }
        index = originalText.indexOf(pii.value, index + 1);
      }
    });

    // Sort matches chronologically
    matches.sort((a, b) => a.start - b.start);

    matches.forEach((match, i) => {
      // Add text before match
      if (match.start > currentIdx) {
        elements.push(
          <span key={`text-${currentIdx}`} className="whitespace-pre-wrap">
            {originalText.substring(currentIdx, match.start)}
          </span>
        );
      }

      // Add highlighted match
      const badgeStyles = getRiskBadgeStyles(match.pii.riskLevel);
      const isHovered = hoveredPII && hoveredPII.value === match.pii.value;
      const displayValue = remediationApplied ? (
        match.pii.type === "NRIC_FIN" ? (match.pii.value.substring(0, 1) + "XXXX" + match.pii.value.substring(5)) :
        match.pii.type === "PHONE_NUMBER" ? match.pii.value.replace(/\d/g, (char, index) => (index < 4 ? "*" : char)) :
        "*****"
      ) : match.pii.value;

      elements.push(
        <span
          key={`match-${i}`}
          onMouseEnter={() => setHoveredPII(match.pii)}
          onMouseLeave={() => setHoveredPII(null)}
          className={`px-1.5 py-0.5 rounded text-xs font-mono transition-all cursor-help border ${
            remediationApplied 
              ? "bg-emerald-50 text-emerald-800 border-emerald-200" 
              : isHovered
              ? "bg-rose-100 text-rose-950 border-rose-400 font-semibold scale-105 inline-block shadow-sm"
              : match.pii.riskLevel === "HIGH"
              ? "bg-red-50 text-red-900 border-red-200"
              : match.pii.riskLevel === "MEDIUM"
              ? "bg-amber-50 text-amber-900 border-amber-200"
              : "bg-slate-100 text-slate-800 border-slate-200"
          }`}
          title={`${match.pii.type}: ${match.pii.explanation}`}
        >
          {displayValue}
          <span className="text-[9px] uppercase tracking-wider font-sans font-bold ml-1 opacity-70">
            {remediationApplied ? "Redacted" : match.pii.type}
          </span>
        </span>
      );

      currentIdx = match.end;
    });

    // Add trailing text
    if (currentIdx < originalText.length) {
      elements.push(
        <span key={`text-end`} className="whitespace-pre-wrap">
          {originalText.substring(currentIdx)}
        </span>
      );
    }

    return <div className="space-y-1 line-height-relaxed text-sm font-sans">{elements}</div>;
  };

  return (
    <div className="bg-slate-50 w-full min-h-screen flex flex-col font-sans text-slate-900" id="app-root">
      {/* Header Navigation */}
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-4" id="app-header">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 w-9 h-9 rounded flex items-center justify-center shadow-sm">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-800 font-display">PDPA SENTINEL <span className="text-indigo-600 font-extrabold">AI</span></h1>
              <span className="text-[10px] bg-indigo-50 text-indigo-700 font-semibold px-1.5 py-0.5 rounded border border-indigo-100 uppercase tracking-wider">Agent</span>
            </div>
            <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Singapore Compliance &amp; NRIC Policy Guard</p>
          </div>
        </div>
        
        {/* Top Control Header Indicators */}
        <div className="flex flex-wrap gap-4 items-center text-xs font-medium text-slate-500">
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-slate-600 font-medium font-mono text-[11px]">Regulations v2024.1 (PDPC)</span>
          </div>
          
          <button
            onClick={handleReset}
            className="px-3 py-1.5 border border-slate-200 text-slate-600 rounded-md hover:bg-slate-100 flex items-center gap-1 transition-all"
            id="btn-reset"
            title="Reset to initial Lucky Draw example"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset State
          </button>
          
          <button
            onClick={handleExport}
            disabled={!analysisResult}
            className={`px-4 py-1.5 rounded-md flex items-center gap-1.5 font-semibold shadow-sm transition-all border ${
              analysisResult 
                ? "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 active:scale-95" 
                : "bg-slate-100 text-slate-400 border-transparent cursor-not-allowed"
            }`}
            id="btn-export"
          >
            <Download className="w-3.5 h-3.5" />
            {exportSuccess ? "Exported!" : "Export Log Report"}
          </button>

          <button
            onClick={runAnalysis}
            disabled={isAnalyzing}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-md shadow-sm active:scale-95 transition-all flex items-center gap-1"
            id="btn-new-analysis"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isAnalyzing ? "Analyzing..." : "Trigger Scanner"}
          </button>
        </div>
      </header>

      {/* Main Body Grid */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6" id="main-content">
        
        {/* Left Side: Input, Presets and Document Viewer */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          
          {/* Preset Selector */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm" id="preset-selector-card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Showcase Presets (Singapore Scenarios)
              </h2>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setSelectedPresetId(preset.id)}
                  className={`p-2.5 rounded-lg text-left border transition-all flex flex-col justify-between ${
                    selectedPresetId === preset.id
                      ? "border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/10"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <span className="font-semibold text-xs text-slate-800 truncate">{preset.name}</span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                      preset.expectedRisk === "HIGH" 
                        ? "bg-rose-50 text-rose-700 border border-rose-100" 
                        : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                    }`}>
                      {preset.expectedRisk} Risk
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 line-clamp-1">{preset.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Business Context & Document Upload Panel */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col gap-4" id="input-config-card">
            <h2 className="text-xs uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-slate-500" /> Set Agent Context & Input
            </h2>

            {/* Business Context Text Field */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Business Collection Context <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={customContext}
                onChange={(e) => {
                  setCustomContext(e.target.value);
                  setSelectedPresetId(""); // Clear preset highlight if they manually edit
                }}
                className="w-full p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all font-medium"
                placeholder="e.g., Retail Membership registration, Clinic Registration..."
                id="input-business-context"
              />
              <p className="text-[10px] text-slate-400 mt-1 italic">
                The agent maps NRIC Advisory guidelines against this context to determine compliance legitimacy.
              </p>
            </div>

            {/* File / Text Switch Tab */}
            <div className="border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">Document Source Content</span>
                {customFile && (
                  <button
                    onClick={() => {
                      setCustomFile(null);
                      setCustomFileMime(null);
                      setCustomFileName(null);
                      setCustomText(PRESETS[0].defaultText);
                    }}
                    className="text-[10px] text-red-500 hover:underline font-semibold"
                  >
                    Clear uploaded file
                  </button>
                )}
              </div>

              {/* Drag & Drop File Uploader */}
              <div
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg p-4 text-center transition-all ${
                  customFile 
                    ? "border-indigo-400 bg-indigo-50/20" 
                    : "border-slate-200 hover:border-indigo-400 bg-slate-50/50"
                }`}
              >
                <input
                  type="file"
                  id="file-upload-input"
                  accept="image/*,.pdf,.docx"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                
                {customFile ? (
                  <div className="flex flex-col items-center justify-center">
                    {customFileMime === "application/pdf" ? (
                      <div className="flex flex-col items-center p-2">
                        <FileText className="w-10 h-10 text-rose-600 mb-1" />
                        <p className="text-xs font-bold text-slate-800 max-w-[200px] truncate" title={customFileName || "document.pdf"}>
                          {customFileName || "document.pdf"}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-1">PDF Document (Native Gemini analysis)</p>
                      </div>
                    ) : customFileMime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ? (
                      <div className="flex flex-col items-center p-2">
                        <FileText className="w-10 h-10 text-blue-600 mb-1" />
                        <p className="text-xs font-bold text-slate-800 max-w-[200px] truncate" title={customFileName || "document.docx"}>
                          {customFileName || "document.docx"}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-1">Word Document (Backend Mammoth text extract)</p>
                      </div>
                    ) : (
                      <>
                        <img
                          src={customFile}
                          alt="Uploaded scan"
                          className="max-h-24 object-contain rounded border border-slate-200 shadow-sm mb-2"
                        />
                        <p className="text-xs font-semibold text-indigo-700">Image Document Loaded</p>
                        <p className="text-[9px] text-slate-400 mt-0.5">Gemini will OCR extract PII content automatically</p>
                      </>
                    )}
                  </div>
                ) : (
                  <label htmlFor="file-upload-input" className="cursor-pointer flex flex-col items-center justify-center">
                    <Upload className="w-7 h-7 text-slate-400 mb-2" />
                    <p className="text-xs font-semibold text-slate-700">Drag &amp; Drop file or Click to Browse</p>
                    <p className="text-[10px] text-slate-400 mt-1">Supports Images (PNG, JPG), PDF or Word (DOCX)</p>
                  </label>
                )}
              </div>

              {/* Text Input Area (Alternative if no file uploaded) */}
              {!customFile && (
                <div className="mt-3">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Or Enter Document Plain Text:
                  </label>
                  <textarea
                    rows={6}
                    value={customText}
                    onChange={(e) => {
                      setCustomText(e.target.value);
                      setSelectedPresetId(""); // Clear preset highlight if manually typed
                    }}
                    className="w-full p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all resize-none"
                    placeholder="Enter document lines, forms or table logs..."
                    id="input-document-text"
                  />
                </div>
              )}
            </div>

            {/* Trigger Button */}
            <button
              onClick={runAnalysis}
              disabled={isAnalyzing || (!customText && !customFile)}
              className="w-full mt-2 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs uppercase tracking-wider rounded-lg shadow transition-all flex items-center justify-center gap-1.5"
              id="btn-scan"
            >
              <Shield className="w-4 h-4" />
              {isAnalyzing ? "AI Agent Auditing..." : "Deploy Compliance Agent Check"}
            </button>
          </div>
        </div>

        {/* Right Side: Document Scan Visualizer & Audit Report */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          
          {/* Main Assessment Report View */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex-1 flex flex-col min-h-[500px]" id="audit-report-card">
            
            {/* Report Header Block */}
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50/50 rounded-t-xl">
              <div>
                <h2 className="text-base font-bold text-slate-800 font-display flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-600" /> Compliance Audit Assessment
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">Automated deep reasoning powered by PDPC Advisory Guidelines.</p>
              </div>

              {/* Overall Risk Level */}
              {isAnalyzing ? (
                <div className="flex items-center gap-2 animate-pulse">
                  <span className="text-xs font-semibold text-indigo-500 uppercase tracking-wider">Evaluating...</span>
                  <div className="w-3 h-3 rounded-full bg-indigo-600"></div>
                </div>
              ) : analysisResult ? (
                <div className="flex items-center gap-2.5 bg-white p-1.5 pr-3 rounded-full border border-slate-200 shadow-sm">
                  <span className={`w-3.5 h-3.5 rounded-full ${getRiskBadgeStyles(analysisResult.overallRiskLevel).indicator} ml-1`}></span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Overall Risk:</span>
                    <span className={`text-xs font-extrabold tracking-wider uppercase ${
                      analysisResult.overallRiskLevel === "HIGH" ? "text-rose-600" :
                      analysisResult.overallRiskLevel === "MEDIUM" ? "text-amber-600" : "text-emerald-600"
                    }`}>
                      {analysisResult.overallRiskLevel} RISK
                    </span>
                  </div>
                </div>
              ) : (
                <span className="text-xs text-slate-400 italic">Pending scan execution...</span>
              )}
            </div>

            {/* Error Display */}
            {error && (
              <div className="p-5 m-5 bg-rose-50 border border-rose-100 text-rose-800 rounded-lg flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm">Analysis Pipeline Suspended</p>
                  <p className="text-xs text-rose-700 mt-1">{error}</p>
                  <p className="text-[10px] text-rose-500 mt-2 font-mono">
                    Please check your GEMINI_API_KEY environment variable.
                  </p>
                </div>
              </div>
            )}

            {/* Assessment Dashboard Loading State */}
            {isAnalyzing && (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center" id="loading-spinner">
                <div className="relative w-16 h-16 mb-4">
                  <div className="absolute inset-0 rounded-full border-4 border-slate-100"></div>
                  <div className="absolute inset-0 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin"></div>
                </div>
                <h3 className="text-sm font-bold text-slate-800 mb-1 font-display">PDPA Agent Deploying</h3>
                <p className="text-xs text-slate-400 max-w-sm">
                  Initiating Singapore Personal Data audit. Parsing documents, identifying PII entities, and evaluating against Purpose Limitation principles...
                </p>
                
                {/* Simulated Terminal Steps */}
                <div className="mt-6 w-full max-w-md bg-slate-900 rounded-lg p-3 text-left font-mono text-[10px] text-slate-400 border border-slate-800 shadow-inner">
                  <div className="flex items-center gap-1.5 mb-1.5 text-slate-500 border-b border-slate-800 pb-1">
                    <Terminal className="w-3 h-3 text-emerald-500" />
                    <span>AGENT_COMPLIANCE_PIPELINE.sh</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-emerald-400">
                      <span>✓</span>
                      <span>[LOG] Initializing compliance model layers...</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-emerald-400 animate-pulse">
                      <span>➔</span>
                      <span>[LOG] Extracting OCR characters & text layout strings...</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <span>◽</span>
                      <span>[LOG] Mapping Singapore PII indicators...</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <span>◽</span>
                      <span>[LOG] Asserting PDPA Purpose Limitation Obligation...</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Assessment Dashboard Main Report Output */}
            {!isAnalyzing && analysisResult && (
              <div className="flex-1 flex flex-col" id="report-content-body">
                
                {/* Agent Cognitive Journey / Steps */}
                {analysisResult.agentThinkingSteps && analysisResult.agentThinkingSteps.length > 0 && (
                  <div className="bg-slate-900 text-slate-300 px-5 py-3 text-xs flex flex-wrap gap-x-6 gap-y-1.5 items-center justify-start border-b border-slate-800 font-mono">
                    <span className="text-emerald-500 font-semibold flex items-center gap-1">
                      <Terminal className="w-3.5 h-3.5" /> Agent Action Sequence:
                    </span>
                    <div className="flex flex-wrap items-center gap-1 text-[11px]">
                      {analysisResult.agentThinkingSteps.map((step, idx) => (
                        <React.Fragment key={idx}>
                          {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-600" />}
                          <span className="text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                            {step}
                          </span>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-12 flex-1">
                  
                  {/* Left Column of Report: Document Sandbox with PII highlighting */}
                  <div className="md:col-span-5 border-r border-slate-100 p-5 flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-slate-500" /> Document Content Canvas
                      </h3>
                      
                      {/* Live Masking Action Toggle */}
                      <button
                        onClick={() => setRemediationApplied(!remediationApplied)}
                        className={`text-[10px] font-bold px-2 py-1 rounded transition-all flex items-center gap-1 border ${
                          remediationApplied 
                            ? "bg-emerald-500 text-white border-emerald-600 hover:bg-emerald-600" 
                            : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                        }`}
                        title="Simulate applying the remediation plan to automatically redact the sensitive data"
                      >
                        {remediationApplied ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {remediationApplied ? "Remediation Active" : "Run Remediation Script"}
                      </button>
                    </div>

                    {/* Document Paper Container */}
                    <div className="flex-1 bg-white border border-slate-200 rounded-lg p-4 font-mono text-xs text-slate-800 relative shadow-inner overflow-y-auto max-h-[400px]">
                      {/* Document watermark background */}
                      <div className="absolute top-3 right-3 opacity-10 pointer-events-none select-none">
                        <Shield className="w-20 h-20 text-slate-400" />
                      </div>

                      {/* Display Text with annotations */}
                      <div className="relative z-10">
                        {renderHighlightedText(analysisResult.extractedText || customText)}
                      </div>
                    </div>

                    <p className="text-[10px] text-slate-400 italic">
                      💡 Hover over highlighted values in the canvas to see the specific compliance risks.
                    </p>

                    {/* Entities list metadata summary */}
                    <div className="border-t border-slate-100 pt-3">
                      <span className="text-xs font-bold text-slate-700 block mb-2">Detected PII Records ({analysisResult.detectedPII.length})</span>
                      <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
                        {analysisResult.detectedPII.map((pii, i) => (
                          <div 
                            key={i} 
                            onMouseEnter={() => setHoveredPII(pii)}
                            onMouseLeave={() => setHoveredPII(null)}
                            className={`flex justify-between items-center p-2 rounded text-[11px] border transition-all ${
                              hoveredPII && hoveredPII.value === pii.value
                                ? "bg-indigo-50 border-indigo-200"
                                : "bg-slate-50 border-slate-100"
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span className="font-bold text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                                {pii.type}
                              </span>
                              <span className="font-mono text-slate-600 truncate max-w-[120px]" title={pii.value}>{pii.value}</span>
                            </div>
                            <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase ${
                              pii.riskLevel === "HIGH" ? "bg-rose-100 text-rose-700" :
                              pii.riskLevel === "MEDIUM" ? "bg-amber-100 text-amber-700" :
                              "bg-emerald-100 text-emerald-700"
                            }`}>
                              {pii.riskLevel}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right Column of Report: Detailed Evaluations & Framework Tabs */}
                  <div className="md:col-span-7 p-6 flex flex-col gap-5">
                    
                    {/* Hover detail tooltip bar */}
                    {hoveredPII && (
                      <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-lg text-xs text-indigo-900 animate-fadeIn">
                        <div className="flex items-center gap-1.5 font-bold text-indigo-950 mb-1">
                          <Info className="w-3.5 h-3.5" />
                          <span>PII Spotlight: {getPIITypeLabel(hoveredPII.type)}</span>
                        </div>
                        <p className="font-mono text-indigo-700 bg-white/60 px-1.5 py-0.5 rounded inline-block mb-1.5 font-semibold">
                          &quot;{hoveredPII.value}&quot;
                        </p>
                        <p className="text-[11px] text-slate-600 italic leading-relaxed">
                          {hoveredPII.explanation}
                        </p>
                      </div>
                    )}

                    {/* Tabs Navigation */}
                    <div className="border-b border-slate-200">
                      <nav className="flex gap-4" aria-label="Tabs">
                        <button
                          onClick={() => setActiveTab("evaluation")}
                          className={`pb-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                            activeTab === "evaluation"
                              ? "border-indigo-600 text-indigo-600"
                              : "border-transparent text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          PDPA Evaluation
                        </button>
                        <button
                          onClick={() => setActiveTab("reasonable")}
                          className={`pb-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                            activeTab === "reasonable"
                              ? "border-indigo-600 text-indigo-600"
                              : "border-transparent text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          Reasonable Test
                        </button>
                        <button
                          onClick={() => setActiveTab("remediation")}
                          className={`pb-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                            activeTab === "remediation"
                              ? "border-indigo-600 text-indigo-600"
                              : "border-transparent text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          Remediation Plan
                        </button>
                      </nav>
                    </div>

                    {/* Tab Contents */}
                    <div className="flex-1">
                      
                      {/* Evaluation Tab */}
                      {activeTab === "evaluation" && (
                        <div className="space-y-4 animate-fadeIn">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] bg-slate-100 text-slate-700 font-mono px-2 py-0.5 rounded font-bold uppercase">
                              PDPC NRIC Advisory Guidelines Check
                            </span>
                          </div>
                          
                          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                            {analysisResult.pdpaEvaluation}
                          </p>

                          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-150">
                            <span className="text-xs font-bold text-slate-800 block mb-1">Key Obligation Highlighted:</span>
                            <p className="text-xs text-slate-500 leading-relaxed">
                              Organizations must not collect, use, or disclose NRIC/FIN numbers unless required by law or necessary to accurately verify an individual to a high degree of fidelity. The burden of proof rests entirely on the collecting organization.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Reasonable Test Tab */}
                      {activeTab === "reasonable" && (
                        <div className="space-y-4 animate-fadeIn">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] bg-amber-50 border border-amber-200 text-amber-800 font-mono px-2 py-0.5 rounded font-bold uppercase">
                              Section 11: Reasonableness Principle
                            </span>
                          </div>

                          <div className="p-4 bg-amber-50/60 border-l-4 border-amber-400 rounded-r">
                            <p className="text-sm text-amber-900 italic font-medium leading-relaxed">
                              &quot;{analysisResult.reasonableTest}&quot;
                            </p>
                          </div>

                          <p className="text-xs text-slate-500 leading-relaxed">
                            Under Singapore PDPA, the &quot;Reasonable Purpose Test&quot; asserts whether a reasonable person in the shoes of the individual would consider the collection of specific high-fidelity data types appropriate to perform the given transaction or request.
                          </p>
                        </div>
                      )}

                      {/* Remediation Tab */}
                      {activeTab === "remediation" && (
                        <div className="space-y-3 animate-fadeIn">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono px-2 py-0.5 rounded font-bold uppercase">
                              Step-by-Step Risk Mitigation
                            </span>
                          </div>

                          <div className="space-y-2">
                            {analysisResult.remediationPlan.map((step, idx) => (
                              <div key={idx} className="flex items-start gap-3 p-2.5 bg-slate-50 hover:bg-slate-100 rounded-lg transition-all border border-slate-100">
                                <span className="flex-shrink-0 w-5 h-5 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center text-[10px] font-extrabold mt-0.5">
                                  {idx + 1}
                                </span>
                                <div>
                                  <p className="text-sm text-slate-700 leading-relaxed font-medium">
                                    {step}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Quick remediation visual action indicator */}
                          <div className="mt-4 p-3 bg-emerald-50/50 rounded-lg border border-emerald-100 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span className="text-xs text-emerald-800 font-semibold">Verify compliance after masking script</span>
                            </div>
                            <button
                              onClick={() => setRemediationApplied(true)}
                              className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded shadow-sm transition-all"
                            >
                              Redact Document Text
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action Panel Footer */}
                    <div className="bg-slate-50 p-4 rounded-xl flex items-center justify-between border border-slate-100 mt-auto">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-ping"></div>
                        <span className="text-[11px] text-slate-400 font-mono">PDPA SENTINEL SECURITY ENGINE LOGGED</span>
                      </div>
                      <button
                        onClick={handleExport}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                      >
                        Download Compliance Ticket <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                  </div>

                </div>

              </div>
            )}

            {/* Empty Initial State / Pending trigger */}
            {!isAnalyzing && !analysisResult && !error && (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center" id="empty-state">
                <Shield className="w-16 h-16 text-slate-200 mb-3" />
                <h3 className="text-sm font-bold text-slate-800 mb-1 font-display">No Scan Triggered</h3>
                <p className="text-xs text-slate-400 max-w-sm mb-4">
                  Select a business preset on the left or paste your own document, then trigger the PDPA Compliance Agent to analyze data protection risks.
                </p>
                <button
                  onClick={runAnalysis}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-md transition-all active:scale-95"
                >
                  Analyze Default Scenario
                </button>
              </div>
            )}

          </div>

        </div>

      </main>

      {/* Floating Regulatory Quick Reference Footer Bar */}
      <footer className="bg-white border-t border-slate-200 px-8 py-3 text-xs text-slate-400 flex flex-col md:flex-row items-center justify-between gap-4 mt-auto" id="app-footer">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-indigo-500" />
          <span>
            This application is an Agentic AI demonstrator evaluating Singapore **Personal Data Protection Act (PDPA)** guidelines.
          </span>
        </div>
        <div className="flex gap-4">
          <a
            href="https://www.pdpc.gov.sg/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-600 underline"
          >
            PDPC official site
          </a>
          <span>•</span>
          <span className="font-mono text-[10px]">Model: gemini-3.5-flash-001</span>
        </div>
      </footer>
    </div>
  );
}
