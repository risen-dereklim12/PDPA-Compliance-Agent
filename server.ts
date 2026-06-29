import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import mammoth from "mammoth";

// Load environment variables with override enabled to prioritize file values over shell defaults
dotenv.config({ path: ".env", override: true });
dotenv.config({ path: ".env.local", override: true });

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Lazy-loaded Gemini Client
let aiClient: GoogleGenAI | null = null;
function getGeminiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("WARNING: GEMINI_API_KEY is not defined in the environment.");
    } else {
      console.log("GEMINI_API_KEY Details - Length:", apiKey.length);
      console.log("GEMINI_API_KEY Details - Starts with:", apiKey.slice(0, 10));
      console.log("GEMINI_API_KEY Details - Ends with:", apiKey.slice(-10));
      console.log("GEMINI_API_KEY Details - Char Codes:", Array.from(apiKey).map(c => c.charCodeAt(0)));
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey || "MOCK_KEY_FOR_DEV",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// API Routes
app.post("/api/analyze", async (req, res) => {
  try {
    const { context, text, image, mimeType } = req.body;

    if (!context) {
      return res.status(400).json({ error: "Context is required." });
    }

    const ai = getGeminiClient();
    const contents: any[] = [];

    let analyzedText = text;
    const isDocx = !!((mimeType && mimeType.includes("wordprocessingml")) || (image && image.includes("wordprocessingml")));
    const isPdf = !!((mimeType && mimeType.includes("pdf")) || (image && image.includes("pdf")));

    console.log("DEBUG: /api/analyze called");
    console.log("DEBUG: text exists:", !!text);
    console.log("DEBUG: image exists:", !!image);
    console.log("DEBUG: mimeType:", mimeType);
    console.log("DEBUG: isDocx:", isDocx);
    console.log("DEBUG: isPdf:", isPdf);

    // Construct parts
    if (image) {
      console.log("DEBUG: image prefix starts with:", image.slice(0, 100));
      // Safely extract the base64 data by splitting off the prefix
      const base64Data = image.includes(";base64,") ? image.split(";base64,").pop()! : image;
      console.log("DEBUG: base64Data starts with:", base64Data.slice(0, 50));

      
      if (isDocx) {
        // Parse DOCX content using mammoth
        const buffer = Buffer.from(base64Data, "base64");
        const docxResult = await mammoth.extractRawText({ buffer });
        analyzedText = docxResult.value;
      } else {
        // Pass images and PDFs directly to Gemini
        contents.push({
          inlineData: {
            data: base64Data,
            mimeType: mimeType || (isPdf ? "application/pdf" : "image/jpeg"),
          },
        });
      }
    }

    const promptText = `
Role: You are the Singapore PDPA Compliance Agent, an expert in the Personal Data Protection Act (PDPA) of Singapore and specific Advisory Guidelines from the PDPC (Personal Data Protection Commission).

Objective: Your task is to analyze Personally Identifiable Information (PII) detected in a specific business context and provide a risk assessment and remediation plan.

Business Context of Collection: "${context}"
${analyzedText ? `Input Document Text:\n"""\n${analyzedText}\n"""` : (isPdf ? "Input Document: Provided as a PDF file. Extract the text, detect PII, and analyze." : "Input Document: Provided as an image. Extract the text, detect PII, and analyze.")}

Rules of Engagement (Singapore PDPA Rules):
1. NRIC/FIN Policy: Collection, use, or disclosure of NRIC numbers (or FIN, Birth Certificate, Passport numbers) is generally PROHIBITED since 1 Sept 2019. It is ONLY allowed if:
   a. It is required under the law (e.g., Employment, Property transactions, Telecommunications).
   b. It is necessary to accurately establish the identity of the individual to a high degree of fidelity (e.g., Healthcare, Financial services, High-value insurance).
2. Reasonable Purpose: Organizations may collect personal data only for purposes that a reasonable person would consider appropriate in the circumstances.
3. Data Minimization: If a partial NRIC (last 3 digits and letter) or a phone number is enough, the full NRIC must not be collected.
4. Guidelines for Reasoning:
   - If Context is "Lucky Draw" or "Retail Membership" and PII includes "NRIC" or "FIN": Mark overallRiskLevel as HIGH.
   - If Context is "Medical" or "Banking" and PII includes "NRIC" or "FIN": Mark overallRiskLevel as LOW (or MEDIUM depending on secondary factors like unprotected channels), but remind them of security/protection obligations.
   - If Context is "Visitor Log" or "Condo Security Entry" and PII includes "Full NRIC" or "Full FIN": Mark overallRiskLevel as HIGH (Partial NRIC is usually sufficient).

Your output MUST be a structured JSON object adhering exactly to the specified JSON schema.

Generate detailed "agentThinkingSteps" that show the sequential logic your agent took:
1. "Document ingestion & character extraction (OCR)"
2. "Identifying and logging specific PII entities (NRIC, names, phones, emails)"
3. "PDPA compliance analysis (Reasonable purpose, NRIC Advisory guidelines alignment)"
4. "Compiling actionable remediation checklist"
`;

    contents.push({ text: promptStringWithJSONSchema(promptText) });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: [
            "extractedText",
            "detectedPII",
            "overallRiskLevel",
            "pdpaEvaluation",
            "reasonableTest",
            "remediationPlan",
            "agentThinkingSteps"
          ],
          properties: {
            extractedText: {
              type: Type.STRING,
              description: "The full text extracted or analyzed from the document/image."
            },
            detectedPII: {
              type: Type.ARRAY,
              description: "List of all personally identifiable information detected in the content.",
              items: {
                type: Type.OBJECT,
                required: ["type", "value", "riskLevel", "explanation"],
                properties: {
                  type: {
                    type: Type.STRING,
                    description: "The category of PII, e.g., 'NRIC_FIN', 'PHONE_NUMBER', 'FULL_NAME', 'EMAIL_ADDRESS', 'POSTAL_ADDRESS', 'DATE_OF_BIRTH', or 'OTHER'"
                  },
                  value: {
                    type: Type.STRING,
                    description: "The actual text/value of the detected PII (with sensitive characters highlighted or annotated if needed)."
                  },
                  riskLevel: {
                    type: Type.STRING,
                    description: "Risk level of collecting this specific PII in this business context: 'LOW', 'MEDIUM', or 'HIGH'."
                  },
                  explanation: {
                    type: Type.STRING,
                    description: "Brief reason why this specific item is or is not compliant in this business context."
                  }
                }
              }
            },
            overallRiskLevel: {
              type: Type.STRING,
              description: "The calculated overall compliance risk level: 'LOW', 'MEDIUM', or 'HIGH'."
            },
            pdpaEvaluation: {
              type: Type.STRING,
              description: "A detailed explanation of why the collection is or is not compliant under the PDPA. MUST cite 'Purpose Limitation' or 'NRIC Advisory Guidelines' specifically."
            },
            reasonableTest: {
              type: Type.STRING,
              description: "An assessment of whether a reasonable person would consider this data collection necessary for the stated context."
            },
            remediationPlan: {
              type: Type.ARRAY,
              description: "Actionable remediation steps to make the organization compliant.",
              items: {
                type: Type.STRING
              }
            },
            agentThinkingSteps: {
              type: Type.ARRAY,
              description: "The step-by-step reasoning thought process of the agent.",
              items: {
                type: Type.STRING
              }
            }
          }
        }
      }
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error("No response from Gemini API.");
    }

    const parsedData = JSON.parse(resultText);
    res.json(parsedData);
  } catch (error: any) {
    console.error("Analysis Error:", error);
    res.status(500).json({
      error: error.message || "Failed to analyze document.",
      details: "Ensure GEMINI_API_KEY is configured in your secrets."
    });
  }
});

// Helper function to bundle the prompt
function promptStringWithJSONSchema(promptText: string): string {
  return promptText;
}

// Vite integration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`PDPA Agent Server running on http://localhost:${PORT}`);
  });
}

startServer();
