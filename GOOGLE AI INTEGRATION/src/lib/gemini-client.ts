import { GoogleGenAI } from "@google/genai";

// Models list in fallback order
const MODELS_FALLBACK_CHAIN = [
  "gemini-3.5-flash",
  "gemini-flash-latest", // Represents Gemini 3 Flash alias
  "gemini-3.1-flash-lite"
];

export interface GeminiResponse {
  text: string;
  modelUsed: string;
  groundingChunks?: any[];
  error?: string;
}

export type FallbackNotifier = (info: {
  attemptedModel: string;
  activeModel: string;
  status: "success" | "fallback" | "error";
  message: string;
}) => void;

/**
 * Executes a call to the Gemini API, attempting to use models in sequence in case of failure.
 */
export async function generateWithFallback(
  apiKey: string,
  prompt: string,
  configOptions: {
    systemInstruction?: string;
    useMaps?: boolean;
    latLng?: { latitude: number; longitude: number };
    responseSchema?: any;
    responseMimeType?: string;
  } = {},
  onStatusChange?: FallbackNotifier
): Promise<GeminiResponse> {
  if (!apiKey || apiKey.trim() === "") {
    throw new Error("Gemini API Key is missing. Please enter your API Key first.");
  }

  const ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  let lastError: any = null;

  for (let i = 0; i < MODELS_FALLBACK_CHAIN.length; i++) {
    const currentModel = MODELS_FALLBACK_CHAIN[i];
    try {
      if (i > 0 && onStatusChange) {
        // We are falling back, notify the user
        onStatusChange({
          attemptedModel: MODELS_FALLBACK_CHAIN[i - 1],
          activeModel: currentModel,
          status: "fallback",
          message: `Falling back to ${currentModel} due to a connection or capability issue...`
        });
      }

      // Build parameters
      const params: any = {
        model: currentModel,
        contents: prompt,
        config: {}
      };

      if (configOptions.systemInstruction) {
        params.config.systemInstruction = configOptions.systemInstruction;
      }

      // Handle Maps grounding tool
      if (configOptions.useMaps) {
        params.config.tools = [{ googleMaps: {} }];
        if (configOptions.latLng) {
          params.config.toolConfig = {
            retrievalConfig: {
              latLng: configOptions.latLng
            }
          };
        }
        // Note: responseMimeType and responseSchema are NOT allowed when using the googleMaps tool.
      } else {
        if (configOptions.responseMimeType) {
          params.config.responseMimeType = configOptions.responseMimeType;
        }
        if (configOptions.responseSchema) {
          params.config.responseSchema = configOptions.responseSchema;
        }
      }

      const response = await ai.models.generateContent(params);
      
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

      // Notify success
      if (onStatusChange) {
        onStatusChange({
          attemptedModel: currentModel,
          activeModel: currentModel,
          status: "success",
          message: `Successfully generated content using ${currentModel}.`
        });
      }

      return {
        text: response.text || "",
        modelUsed: currentModel,
        groundingChunks: groundingChunks
      };

    } catch (error: any) {
      console.warn(`Error running Gemini model ${currentModel}:`, error);
      lastError = error;
      // Continue to next model in fallback loop
    }
  }

  // If all models failed, raise error
  if (onStatusChange) {
    onStatusChange({
      attemptedModel: MODELS_FALLBACK_CHAIN[MODELS_FALLBACK_CHAIN.length - 1],
      activeModel: "none",
      status: "error",
      message: `All models in the fallback chain failed: ${lastError?.message || lastError}`
    });
  }

  return {
    text: "",
    modelUsed: "none",
    error: lastError?.message || String(lastError)
  };
}
