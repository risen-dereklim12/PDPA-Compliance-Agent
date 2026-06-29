export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export interface DetectedPII {
  type: string;
  value: string;
  riskLevel: RiskLevel;
  explanation: string;
}

export interface AnalysisResponse {
  extractedText: string;
  detectedPII: DetectedPII[];
  overallRiskLevel: RiskLevel;
  pdpaEvaluation: string;
  reasonableTest: string;
  remediationPlan: string[];
  agentThinkingSteps: string[];
}

export interface ContextPreset {
  id: string;
  context: string;
  name: string;
  description: string;
  defaultText: string;
  defaultImageName?: string;
  expectedRisk: RiskLevel;
}
