import { GoogleGenAI } from "@google/genai";

const FALLBACK_CHAIN = [
  "gemini-3.5-flash",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
  "gemini-2.0-flash",
];

const MAPS_MODEL = "gemini-3.1-flash-lite";

function getApiKey(): string {
  return localStorage.getItem("alleasy_apikey") || "";
}

export function readApiKey(): string {
  return getApiKey();
}

export function saveApiKey(key: string): void {
  localStorage.setItem("alleasy_apikey", key);
}

export function hasValidApiKey(): boolean {
  return getApiKey().length > 5;
}

let cachedAi: GoogleGenAI | null = null;
let cachedKey = "";

function getAi(apiKey?: string): GoogleGenAI {
  const key = apiKey || getApiKey();
  if (!cachedAi || cachedKey !== key) {
    cachedAi = new GoogleGenAI({ apiKey: key, httpOptions: { headers: { "User-Agent": "alleasy-ai-browser" } } });
    cachedKey = key;
  }
  return cachedAi;
}

function delay(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

function extractStatus(err: any): number | null {
  if (!err) return null;
  const msg = String(err.message || "");
  const match = msg.match(/\b(\d{3})\b/);
  if (match) return parseInt(match[1]);
  if (err.status) return err.status;
  if (err.code) return err.code;
  return null;
}

export async function generateWithFallback(opts: {
  model?: string;
  contents: string;
  config?: any;
  apiKey?: string;
  onFallback?: (model: string, reason: string) => void;
}): Promise<{ text: string; modelUsed: string }> {
  const startModel = opts.model || FALLBACK_CHAIN[0];
  const chain = [startModel, ...FALLBACK_CHAIN.filter((m) => m !== startModel)];
  const ai = getAi(opts.apiKey);
  let lastErr: any = null;

  for (let i = 0; i < chain.length; i++) {
    const m = chain[i];
    for (let retry = 0; retry < 3; retry++) {
      try {
        const result = await ai.models.generateContent({ ...opts, model: m, contents: opts.contents });
        return { text: result.text || "", modelUsed: m };
      } catch (err: any) {
        lastErr = err;
        const status = extractStatus(err);
        const msg = String(err.message || "").toLowerCase();

        if (status === 429 || msg.includes("quota") || msg.includes("resource_exhausted")) {
          if (opts.onFallback && i < chain.length - 1) opts.onFallback(chain[i + 1], "Rate limit reached");
          break;
        }
        if (status === 404 || msg.includes("not found")) {
          if (opts.onFallback && i < chain.length - 1) opts.onFallback(chain[i + 1], "Model unavailable");
          break;
        }
        if (status === 503 || msg.includes("unavailable") || msg.includes("overloaded")) {
          if (retry < 2) {
            await delay(1000 * Math.pow(2, retry));
            continue;
          }
          if (opts.onFallback && i < chain.length - 1) opts.onFallback(chain[i + 1], "Service busy");
          break;
        }
        throw err;
      }
    }
  }
  throw lastErr;
}

export async function generateStreamWithFallback(opts: {
  model?: string;
  contents: string;
  config?: any;
  apiKey?: string;
  onFallback?: (model: string, reason: string) => void;
}): Promise<{ stream: any; modelUsed: string }> {
  const startModel = opts.model || FALLBACK_CHAIN[0];
  const chain = [startModel, ...FALLBACK_CHAIN.filter((m) => m !== startModel)];
  const ai = getAi(opts.apiKey);
  let lastErr: any = null;

  for (let i = 0; i < chain.length; i++) {
    const m = chain[i];
    for (let retry = 0; retry < 3; retry++) {
      try {
        const stream = await ai.models.generateContentStream({ ...opts, model: m, contents: opts.contents });
        return { stream, modelUsed: m };
      } catch (err: any) {
        lastErr = err;
        const status = extractStatus(err);
        const msg = String(err.message || "").toLowerCase();

        if (status === 429 || msg.includes("quota") || msg.includes("resource_exhausted")) {
          if (opts.onFallback && i < chain.length - 1) opts.onFallback(chain[i + 1], "Rate limit reached");
          break;
        }
        if (status === 404 || msg.includes("not found")) {
          if (opts.onFallback && i < chain.length - 1) opts.onFallback(chain[i + 1], "Model unavailable");
          break;
        }
        if (status === 503 || msg.includes("unavailable") || msg.includes("overloaded")) {
          if (retry < 2) {
            await delay(1000 * Math.pow(2, retry));
            continue;
          }
          if (opts.onFallback && i < chain.length - 1) opts.onFallback(chain[i + 1], "Service busy");
          break;
        }
        throw err;
      }
    }
  }
  throw lastErr;
}

export async function generateWithMapsGrounding(
  apiKey: string,
  prompt: string,
  latLng?: { latitude: number; longitude: number },
  onFallback?: (model: string, reason: string) => void
): Promise<{ text: string; groundingChunks: any[]; modelUsed: string }> {
  const ai = getAi(apiKey);

  const config: any = {
    tools: [{ googleMaps: {} }],
  };
  if (latLng) {
    config.toolConfig = {
      retrievalConfig: { latLng },
    };
  }

  for (let retry = 0; retry < 3; retry++) {
    try {
      const response = await ai.models.generateContent({
        model: MAPS_MODEL,
        contents: prompt,
        config,
      });

      const chunks = (response as any).candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      return { text: response.text || "", groundingChunks: chunks, modelUsed: MAPS_MODEL };
    } catch (err: any) {
      const status = extractStatus(err);
      if (status === 503 || String(err.message || "").toLowerCase().includes("unavailable")) {
        if (retry < 2) {
          await delay(1000 * Math.pow(2, retry));
          continue;
        }
      }
      if (onFallback) onFallback(MAPS_MODEL, String(err.message || ""));
      throw err;
    }
  }
  throw new Error("Maps grounding failed after retries");
}

export function isRateLimited(err: any): boolean {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes("429") || msg.includes("quota") || msg.includes("resource_exhausted");
}

export function isNotFound(err: any): boolean {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes("404") || msg.includes("not found");
}
