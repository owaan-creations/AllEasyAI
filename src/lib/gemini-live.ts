const GEMINI_WS = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";

export interface GeminiLiveCallbacks {
  onReady: () => void;
  onAudio: (base64Audio: string) => void;
  onInterrupted: () => void;
  onError: (error: string) => void;
  onClosed: (code: number, reason: string) => void;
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
      const setup: any = {
        model: "models/gemini-3.1-flash-live-preview",
        generationConfig: { responseModalities: ["AUDIO"] },
      };

      if (config.systemInstruction) {
        setup.systemInstruction = { parts: [{ text: config.systemInstruction }] };
      }

      this.ws!.send(JSON.stringify({ setup }));
      this.callbacks.onReady();
    });

    this.ws.addEventListener("message", async (event) => {
      try {
        let data = event.data;
        if (data instanceof Blob) data = await data.text();
        else if (data instanceof ArrayBuffer) data = new TextDecoder().decode(data);

        const msg = JSON.parse(data);

        if (msg.error) {
          this.callbacks.onError(msg.error.message || "Server error");
          return;
        }

        const content = msg.serverContent || msg.server_content;
        if (!content) return;

        if (content.interrupted) {
          this.callbacks.onInterrupted();
          return;
        }

        const turn = content.modelTurn || content.model_turn;
        if (turn && turn.parts) {
          for (const p of turn.parts) {
            const inline = p.inlineData || p.inline_data;
            if (inline && inline.data) {
              this.callbacks.onAudio(inline.data);
            }
          }
        }
      } catch {
        // Not JSON, ignore
      }
    });

    this.ws.addEventListener("close", (e) => {
      this.callbacks.onClosed(e.code, e.reason);
      this.ws = null;
    });

    this.ws.addEventListener("error", () => {
      this.callbacks.onError("WebSocket connection failed.");
    });
  }

  sendAudio(base64Pcm: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      realtimeInput: {
        audio: {
          mimeType: "audio/pcm;rate=16000",
          data: base64Pcm,
        },
      },
    }));
  }

  disconnect() {
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.close(1000, "Client disconnect");
        }
      } catch {}
      this.ws = null;
    }
  }

  get connected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
