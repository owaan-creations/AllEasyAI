/**
 * Browser-side Gemini Live API client.
 * Connects directly to Gemini WebSocket — no server needed.
 * Handles protocol translation between our app format and Gemini's format.
 */

const GEMINI_WS = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";

export interface GeminiLiveCallbacks {
  onReady: () => void;
  onAudio: (base64Audio: string) => void;
  onInterrupted: () => void;
  onError: (error: string) => void;
  onClosed: () => void;
}

export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  private callbacks: GeminiLiveCallbacks;
  private apiKey: string;

  constructor(apiKey: string, callbacks: GeminiLiveCallbacks) {
    this.apiKey = apiKey;
    this.callbacks = callbacks;
  }

  connect(config: { voiceName?: string; systemInstruction?: string }) {
    if (this.ws) this.disconnect();

    this.ws = new WebSocket(`${GEMINI_WS}?key=${this.apiKey}`);

    this.ws.addEventListener("open", () => {
      // Send setup message in Gemini's format
      this.ws!.send(JSON.stringify({
        setup: {
          model: "models/gemini-3.1-flash-live-preview",
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: config.voiceName || "Puck",
                },
              },
            },
          },
          systemInstruction: config.systemInstruction
            ? { parts: [{ text: config.systemInstruction }] }
            : undefined,
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
      }));
      this.callbacks.onReady();
    });

    this.ws.addEventListener("message", (event) => {
      const raw = typeof event.data === "string" ? event.data : String(event.data);
      try {
        const msg = JSON.parse(raw);

        // Handle Gemini's BidiGenerateContentServerMessage format
        const sc = msg.serverContent;
        if (sc) {
          if (sc.interrupted) {
            this.callbacks.onInterrupted();
            return;
          }
          const parts = sc.modelTurn?.parts;
          if (parts) {
            for (const p of parts) {
              if (p.inlineData?.data) {
                this.callbacks.onAudio(p.inlineData.data);
              }
            }
          }
        }
      } catch {
        // Not JSON, ignore
      }
    });

    this.ws.addEventListener("close", (e) => {
      this.callbacks.onClosed();
      this.ws = null;
    });

    this.ws.addEventListener("error", () => {
      this.callbacks.onError("Voice service connection failed.");
      this.ws = null;
    });
  }

  sendAudio(base64Pcm: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      realtimeInput: {
        mediaChunks: [{
          mimeType: "audio/pcm;rate=16000",
          data: base64Pcm,
        }],
      },
    }));
  }

  sendText(text: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      clientContent: {
        turns: [{
          role: 'user',
          parts: [{ text }],
        }],
      },
    }));
  }

  disconnect() {
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: "close" }));
        }
        this.ws.close(1000, "Client disconnect");
      } catch {}
      this.ws = null;
    }
  }

  get connected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
