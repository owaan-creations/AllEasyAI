import { GoogleGenAI } from "@google/genai";

// Fallback chain: best → good → cheapest
const FALLBACK_CHAIN = [
  "gemini-3.5-flash",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
];

function getApiKey(): string {
  // User's custom key from localStorage (set in Settings)
  const custom = localStorage.getItem("alleasy_apikey");
  if (custom && custom.length > 5) return custom;
  // System key from env
  return import.meta.env.VITE_GEMINI_API_KEY || "";
}

let cachedAi: GoogleGenAI | null = null;
let cachedKey = "";

function getAi(): GoogleGenAI {
  const key = getApiKey();
  if (!cachedAi || cachedKey !== key) {
    cachedAi = new GoogleGenAI({ apiKey: key, httpOptions: { headers: { "User-Agent": "alleasy-ai-browser" } } });
    cachedKey = key;
  }
  return cachedAi;
}

export function hasValidApiKey(): boolean {
  return getApiKey().length > 5;
}

export function getCurrentModel(): string {
  return localStorage.getItem("alleasy_model") || FALLBACK_CHAIN[0];
}

export function setCurrentModel(model: string) {
  localStorage.setItem("alleasy_model", model);
}

// Generate content with automatic fallback
export async function generateWithFallback(opts: {
  model?: string;
  contents: string;
  config?: any;
}): Promise<{ result: any; modelUsed: string }> {
  const startModel = opts.model || getCurrentModel();
  const chain = [startModel, ...FALLBACK_CHAIN.filter((m) => m !== startModel)];
  const ai = getAi();
  let lastErr: any = null;

  for (const m of chain) {
    try {
      const result = await ai.models.generateContent({ ...opts, model: m });
      if (m !== startModel) {
        console.log(`[Fallback] Switched from ${startModel} to ${m}`);
      }
      setCurrentModel(m);
      return { result, modelUsed: m };
    } catch (err: any) {
      lastErr = err;
      const msg = String(err.message || "").toLowerCase();
      if (msg.includes("429") || msg.includes("quota") || msg.includes("resource_exhausted")) continue;
      if (msg.includes("404") || msg.includes("not found")) continue;
      throw err;
    }
  }
  throw lastErr;
}

// Stream content with automatic fallback
export async function generateStreamWithFallback(opts: {
  model?: string;
  contents: string;
  config?: any;
}): Promise<{ stream: any; modelUsed: string }> {
  const startModel = opts.model || getCurrentModel();
  const chain = [startModel, ...FALLBACK_CHAIN.filter((m) => m !== startModel)];
  const ai = getAi();
  let lastErr: any = null;

  for (const m of chain) {
    try {
      const stream = await ai.models.generateContentStream({ ...opts, model: m });
      if (m !== startModel) {
        console.log(`[Fallback] Switched from ${startModel} to ${m}`);
      }
      setCurrentModel(m);
      return { stream, modelUsed: m };
    } catch (err: any) {
      lastErr = err;
      const msg = String(err.message || "").toLowerCase();
      if (msg.includes("429") || msg.includes("quota") || msg.includes("resource_exhausted")) continue;
      if (msg.includes("404") || msg.includes("not found")) continue;
      throw err;
    }
  }
  throw lastErr;
}

export function isRateLimited(err: any): boolean {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes("429") || msg.includes("quota") || msg.includes("resource_exhausted");
}

export function isNotFound(err: any): boolean {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes("404") || msg.includes("not found");
}
