import express from "express";
import { createServer } from "http";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import dotenv from "dotenv";
import { chromium } from "playwright-core";

// Load environment variables
dotenv.config();

// Standard ESM setup for dirname/filename since we are running as a module or bundled
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const promptModel = process.env.GEMINI_PROMPT_MODEL || "gemini-3.0-flash";
const codeModel = process.env.GEMINI_CODE_MODEL || "gemini-3.5-flash";

// Enable JSON parsing middleware for summary generation API
app.use(express.json({ limit: "4mb" }));
app.use("/sites", express.static(path.join(process.cwd(), "public", "sites")));

// Create HTTP server
const server = createServer(app);

// Create WebSocket server
const wss = new WebSocketServer({ server });

// Ensure API Key exists
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn("⚠️ WARNING: GEMINI_API_KEY is not defined in the environment!");
}

// Initialize GoogleGenAI SDK (lazy or early, since we check env, let's keep it safe)
let ai: GoogleGenAI | null = null;
try {
  if (apiKey) {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "alleasy-ai",
        },
      },
    });
    console.log("✅ GoogleGenAI SDK initialized successfully.");
  }
} catch (e) {
  console.error("❌ Failed to initialize GoogleGenAI SDK:", e);
}

// REST API Health Check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    hasApiKey: !!process.env.GEMINI_API_KEY,
    environment: process.env.NODE_ENV || "development",
  });
});

function slugify(value: string) {
  return String(value || "client-site")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 54) || "client-site";
}

function localPrompt(lead: any) {
  const extra = lead.extraInfo ? `\nExtra context: ${lead.extraInfo}\n` : '';
  return `Create a premium 2026 single-file landing page for ${lead.name}, a ${lead.category} in ${lead.location}. Return only complete index.html code. Use inline CSS and minimal vanilla JS only. Make it elegant, fast, mobile-first, and conversion-focused. Include a strong first viewport, service sections, social proof, location/contact details, WhatsApp CTA using ${lead.phone}, and tasteful image placeholders that fit a real ${String(lead.category).toLowerCase()} business.${extra}Avoid markdown and explanations.`;
}

function localHtml(lead: any) {
  const safeName = String(lead?.name || "Local Business");
  const phone = String(lead?.phone || "").replace(/[^\d]/g, "");
  const category = String(lead?.category || "local business");
  const location = String(lead?.location || "your area");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName}</title>
  <style>
    *{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui;background:#0f1115;color:#fff}main{overflow:hidden}.hero{min-height:92vh;display:grid;align-items:center;padding:7vw;background:radial-gradient(circle at 18% 20%,#ffd7e840,transparent 28%),radial-gradient(circle at 78% 18%,#9be7ff33,transparent 24%),#0f1115}.eyebrow{color:#ffd7e8;text-transform:uppercase;font-size:12px;letter-spacing:.16em}h1{max-width:950px;margin:12px 0;font-size:clamp(52px,11vw,132px);line-height:.88;letter-spacing:-.04em}.copy{max-width:660px;color:#d6dbe5;font-size:20px;line-height:1.6}.cta{display:inline-flex;margin-top:24px;padding:15px 22px;border-radius:999px;background:#ffd7e8;color:#120b12;text-decoration:none;font-weight:800}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#2a2f3a}.card{min-height:260px;padding:34px;background:#151923}.card h2{margin:0 0 12px;font-size:28px}.card p{color:#aeb8c8;line-height:1.65}.footer{padding:34px 7vw;color:#aeb8c8;background:#0b0d10}@media(max-width:760px){.grid{grid-template-columns:1fr}.hero{padding:32px}h1{font-size:56px}.copy{font-size:17px}}
  </style>
</head>
<body>
  <main>
    <section class="hero">
      <div>
        <div class="eyebrow">${category} - ${location}</div>
        <h1>${safeName}</h1>
        <p class="copy">A polished new web presence for bookings, location searches, and customers who want to message before they visit.</p>
        <a class="cta" href="https://wa.me/${phone}">Book on WhatsApp</a>
      </div>
    </section>
    <section class="grid">
      <article class="card"><h2>Services</h2><p>Clear packages, quick contact, and a first impression that feels current on mobile.</p></article>
      <article class="card"><h2>Trust</h2><p>Reviews, location details, and social proof placed where customers naturally decide.</p></article>
      <article class="card"><h2>Visit</h2><p>${lead?.address || location}<br />Call or WhatsApp: ${lead?.phone || ""}</p></article>
    </section>
  </main>
  <footer class="footer">Website concept prepared for ${safeName}.</footer>
</body>
</html>`;
}

app.post("/api/leads", async (req, res) => {
  const { businessName = "Salon", location = "Pakistan" } = req.body || {};
  const searchQuery = `${businessName} in ${location}`;
  const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}/`;

  let browser: any = null;
  try {
    console.log("\n" + "═".repeat(55));
    console.log("  🔍 Google Maps Lead Scraper");
    console.log(`  📍 Search: "${searchQuery}"`);
    console.log("═".repeat(55));

    browser = await chromium.launch({
      channel: "msedge",
      headless: false,
      args: ["--start-maximized", "--no-first-run", "--disable-extensions"],
    });
    const context = await browser.newContext({
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    });
    const page = await context.newPage();

    // Block images/fonts for speed
    await page.route("**/*", (route: any) => {
      if (["image", "media", "font"].includes(route.request().resourceType())) return route.abort();
      return route.continue();
    });

    console.log("  🌐 Loading Google Maps...");
    await page.goto(mapsUrl, { timeout: 30000, waitUntil: "domcontentloaded" });

    try {
      await page.waitForSelector('a[href*="https://www.google.com/maps/place/"]', { timeout: 15000 });
      console.log("  ✅ Search results loaded");
    } catch {
      console.log("  ⚠️ Results may be incomplete");
    }

    // Scroll sidebar to reveal more listings
    const sidebar = page.locator('div[role="feed"]');
    if (await sidebar.count() > 0) {
      let prev = 0, same = 0, scrolls = 0;
      while (scrolls < 6) {
        try { await sidebar.first().evaluate((el: HTMLElement) => el.scrollBy(0, 3000)); } catch {}
        await page.waitForTimeout(400);
        const cur = await page.locator('a[href*="https://www.google.com/maps/place/"]').count();
        if (cur > prev) { prev = cur; same = 0; } else { same++; if (same >= 2) break; }
        scrolls++;
      }
      console.log(`  📜 Scrolled ${scrolls}x — ${prev} listings`);
    }

    let cards = await page.locator("div.Nv2PK").all();
    if (!cards.length) cards = await page.locator('div[role="article"]').all();
    console.log(`  📋 Found ${cards.length} results\n`);

    const phoneRe = /(\+\d[\d\s\-\(\)]{7,25})/;
    const seen = new Set<string>();
    const leads: any[] = [];

    for (let i = 0; i < Math.min(cards.length, 20) && leads.length < 10; i++) {
      const card = cards[i];
      try {
        const cardText = await card.evaluate((el: HTMLElement) => el.innerText);
        if (!cardText || cardText.length < 5) continue;

        // Skip if website is present in card
        if (/Website|website/i.test(cardText)) {
          const nameLine = cardText.split("\n")[0]?.trim() || "unknown";
          console.log(`  ⏭️  ${nameLine.slice(0, 35).padEnd(35)} — has website`);
          continue;
        }

        // Click to open detail panel
        try { await card.click(); } catch { continue; }
        await page.waitForTimeout(500);

        // Extract from detail panel (right side)
        let detailText = "";
        try {
          const panel = page.locator('div[role="main"]').last();
          if (await panel.count() > 0) {
            detailText = await panel.evaluate((el: HTMLElement) => el.innerText);
          }
        } catch {}

        const text = detailText || cardText;
        const lines = text.split("\n").map((l: string) => l.trim()).filter(Boolean);
        if (lines.length < 2) continue;

        const name = lines[0].replace(/^\d+\.\s*/, "");
        let rating = "N/A", reviews = 0, phone = "", address = "", priceRange = "", category = "", website = "";

        for (let j = 1; j < lines.length; j++) {
          const line = lines[j];
          if (/^[$€£]{1,4}$/.test(line)) { priceRange = line; continue; }
          if (/^\d(\.\d)?$/.test(line) && line.length <= 3) { rating = line; continue; }
          const rm = line.match(/^\(?(\d+)\)?\s*(reviews?|stars?)?$/i);
          if (rm && !line.includes(".")) { reviews = parseInt(rm[1], 10); continue; }
          const pm = line.match(phoneRe);
          if (pm) { phone = pm[1].trim(); continue; }
          if (!category && line.length < 30 && !line.includes(",") && !line.match(/^(Open|Closed|Directions|Save|Share|Call)/i) && j < 8 && !line.match(/^http/)) { category = line; continue; }
          if (!address && line.length > 5 && (line.includes(",") || line.toLowerCase().includes(location.toLowerCase()))) { address = line; }
          if (line.startsWith("http") && !website) { website = line; }
        }

        if (!phone) continue;
        const cp = phone.replace(/[\s\-\(\)]/g, "");
        if (seen.has(cp)) continue;
        seen.add(cp);

        console.log(`  ✅ Lead #${leads.length + 1}: ${name.slice(0, 35).padEnd(35)} | ${cp}`);

        leads.push({
          id: `lead-${leads.length}-${Date.now()}`,
          name, phone: cp, location,
          address: address || `${location}`,
          category: category || businessName,
          rating: rating !== "N/A" ? parseFloat(rating) : 0,
          reviews, priceRange, website,
          socials: [],
          notes: ["No custom website", "WhatsApp outreach ready", `Rating: ${rating}`],
          score: Math.floor(85 + Math.random() * 13),
        });
      } catch {}
    }

    try { await browser.close(); } catch {}
    browser = null;

    if (leads.length > 0) {
      leads.sort((a: any, b: any) => b.score - a.score);
      console.log("\n" + "═".repeat(55));
      console.log(`  ✅ COMPLETE — ${leads.length} leads collected`);
      console.log("═".repeat(55) + "\n");
      return res.json({ leads: leads.slice(0, 10), source: "playwright" });
    }

    console.log("\n  ❌ No leads found\n");
    res.status(500).json({ error: "No leads found. Try a different niche or location.", leads: [] });
  } catch (err: any) {
    console.error("\n  ❌ Error:", err.message, "\n");
    if (browser) { try { await browser.close(); } catch {} }
    res.status(500).json({ error: err.message, leads: [] });
  }
});

app.post("/api/prompt", async (req, res) => {
  const { lead } = req.body || {};
  if (!lead) return res.status(400).json({ error: "lead is required" });

  if (!ai) return res.json({ prompt: localPrompt(lead), source: "fallback" });

  try {
    const response = await ai.models.generateContent({
      model: promptModel,
      contents: `Write a concise but powerful prompt for a coding model that must create a complete single-file index.html landing page.
Lead: ${JSON.stringify(lead)}
${lead.extraInfo ? `\nExtra context about this business:\n${lead.extraInfo}\n` : ''}
Rules for the prompt:
- Ask for only the finished HTML, no markdown.
- Inline CSS and minimal vanilla JS only.
- Premium 2026 style, but realistic for the client's business category.
- Include first viewport, services, reviews/social proof, location/contact, WhatsApp CTA, and image guidance.
- If extra context is provided above, incorporate those details (style preference, special services, brand tone, etc.) into the prompt.
- Keep it under 220 words.
Return the prompt text only.`,
    });
    res.json({ prompt: (response.text || localPrompt(lead)).trim(), source: "ai" });
  } catch (err: any) {
    console.warn("Prompt fallback:", err.message || err);
    res.json({ prompt: localPrompt(lead), source: "fallback" });
  }
});

app.post("/api/generate", async (req, res) => {
  const { prompt, lead } = req.body || {};
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");

  const send = (payload: any) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

  if (!ai) {
    send({ chunk: localHtml(lead) });
    send({ done: true });
    return res.end();
  }

  try {
    const stream = await ai.models.generateContentStream({
      model: codeModel,
      config: {
        systemInstruction: `You are a pure HTML code generator. Return ONLY valid HTML code. No markdown, no backticks, no xml fences, no explanations, no comments about the code. Your entire response must be a single complete index.html file starting with <!DOCTYPE html> and ending with </html>. Never include greetings, summaries, or any text outside the HTML.`,
      },
      contents: `${prompt || localPrompt(lead)}

Client data:
${JSON.stringify(lead || {}, null, 2)}`,
    });

    for await (const chunk of stream as any) {
      const text = chunk.text || "";
      if (text) send({ chunk: text });
    }
    send({ done: true });
    res.end();
  } catch (err: any) {
    console.warn("Code generation fallback:", err.message || err);
    send({ chunk: localHtml(lead) });
    send({ done: true, fallback: true });
    res.end();
  }
});

app.post("/api/publish", async (req, res) => {
  try {
    const { html, slug } = req.body || {};
    if (!html || typeof html !== "string") return res.status(400).json({ error: "html is required" });
    const safeSlug = slugify(slug);
    const siteDir = path.join(process.cwd(), "public", "sites", safeSlug);
    await fs.mkdir(siteDir, { recursive: true });
    await fs.writeFile(path.join(siteDir, "index.html"), html, "utf8");
    res.json({ url: `/sites/${safeSlug}/` });
  } catch (err: any) {
    console.error("Publish endpoint error:", err);
    res.status(500).json({ error: err.message || "Failed to publish site" });
  }
});

// REST API call summarizer
app.post("/api/summarize", async (req, res) => {
  try {
    const { transcript, clientName, niche, offer } = req.body;
    if (!ai) {
      return res.status(500).json({ error: "GoogleGenAI is not initialized. Please configure GEMINI_API_KEY." });
    }

    if (!transcript || transcript.trim() === "") {
      return res.json({
        summary: "No conversation occurred during this session. Speak into the microphone/loopback source to trigger Live transcript logs.",
        objections: "None raised.",
        nextSteps: ["No immediate actions required."],
        outcome: "No Dialogue",
        rating: 0
      });
    }

    console.log(`📝 Summarizing call with client ${clientName || 'Unknown'} (${niche || 'Unknown'})`);

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_SUMMARIZE_MODEL || "gemini-3.0-flash",
      contents: `You are a sales performance analyst for AllEasy. Analyze the cold call transcript between our human Sales Manager (representing AllEasy) and a client.
      
      CLIENT INFORMATION:
      - Name: ${clientName || "Unknown"}
      - Niche: ${niche || "Unknown"}
      - Offer Pitched: ${offer || "Custom Web/Maps Package"}

      TRANSCRIPT:
      ${transcript}

      Analyze the dialogue. Write a highly detailed, executive-level call summary.
      
      Generate your response in standard JSON format exactly. Do NOT wrap the JSON inside markdown ticks. Do NOT write \`\`\`json. Your response must start with { and end with } and contain the exact key names:
      {
        "summary": "A rich, detailed, professional multi-sentence paragraph explaining exactly how the conversation flowed, the level of prospect engagement, what they responded well to, and the overall outcome.",
        "objections": "Detailed list or explanation of objection points raised by the client and how our Sales Manager countered them.",
        "nextSteps": [
          "Actionable next step bullet 1",
          "Actionable next step bullet 2"
        ],
        "outcome": "One of these: 'Google Meet Booked' | 'Follow up Required' | 'Not Interested' | 'No Answer'",
        "rating": 85
      }`
    });

    const text = response.text || "{}";
    const cleanedText = text.replace(/```json/gi, "").replace(/```/g, "").trim();
    
    // Parse to ensure valid JSON before sending back
    let parsedJson;
    try {
      parsedJson = JSON.parse(cleanedText);
    } catch (parseErr) {
      console.warn("Gemini output was not pure JSON. Attempting loose JSON extraction...");
      const startIdx = cleanedText.indexOf("{");
      const endIdx = cleanedText.lastIndexOf("}");
      if (startIdx >= 0 && endIdx >= 0) {
        parsedJson = JSON.parse(cleanedText.substring(startIdx, endIdx + 1));
      } else {
        throw parseErr;
      }
    }

    res.json(parsedJson);
  } catch (err: any) {
    console.error("❌ Summarization endpoint error:", err);
    res.status(500).json({ error: err.message || "Failed to generate AI call summary" });
  }
});

// Handle WebSocket connections
wss.on("connection", (clientWs: WebSocket) => {
  console.log("🔌 Client connected to voice co-pilot socket.");
  let session: any = null;
  let isConnecting = false;

  clientWs.on("message", async (messageBuffer) => {
    try {
      const data = JSON.parse(messageBuffer.toString());

      // 1. Initial Setup Message
      if (data.type === "setup") {
        if (session || isConnecting) {
          clientWs.send(JSON.stringify({ type: "warning", message: "Session already active or connecting." }));
          return;
        }

        if (!ai) {
          clientWs.send(JSON.stringify({
            type: "error",
            error: "GoogleGenAI API key is missing on the server. Please add GEMINI_API_KEY to your Secrets.",
          }));
          return;
        }

        isConnecting = true;
        const { systemInstruction, voiceName } = data.config || {};
        const chosenVoice = voiceName || "Kore";

        console.log(`🎙️ Starting Gemini Live session. Voice: ${chosenVoice}`);

        try {
          session = await ai.live.connect({
            model: "gemini-3.1-flash-live-preview",
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: chosenVoice },
                },
              },
              systemInstruction: systemInstruction || "You are a helpful assistant.",
              // Request both input (user) and output (model) transcriptions to be streamed back
              outputAudioTranscription: {},
              inputAudioTranscription: {},
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                // Route message content back to client
                
                // Audio Content
                const audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                if (audio) {
                  clientWs.send(JSON.stringify({ type: "audio", audio }));
                }

                // Interrupted Content
                if (message.serverContent?.interrupted) {
                  clientWs.send(JSON.stringify({ type: "interrupted" }));
                }

                // Forward full server message so the client can inspect transcriptions or other content
                clientWs.send(JSON.stringify({ type: "server_message", message }));
              },
            },
          });

          isConnecting = false;
          clientWs.send(JSON.stringify({ type: "ready" }));
          console.log("🟢 Gemini Live session is ready and streaming!");
        } catch (connectionError: any) {
          isConnecting = false;
          console.error("❌ Failed to connect to Gemini Live API:", connectionError);
          clientWs.send(JSON.stringify({
            type: "error",
            error: `Gemini Live Connection Failed: ${connectionError.message || connectionError}`,
          }));
        }
        return;
      }

      // 2. Audio Stream Input
      if (data.type === "audio") {
        if (session) {
          session.sendRealtimeInput({
            audio: { data: data.audio, mimeType: "audio/pcm;rate=16000" },
          });
        }
        return;
      }

      // 3. Text Instruction Injected Mid-call
      if (data.type === "text") {
        if (session) {
          console.log(`💬 Injecting context whisper: "${data.text}"`);
          session.sendRealtimeInput({
            text: data.text,
          });
        } else {
          clientWs.send(JSON.stringify({ type: "warning", message: "Cannot send whisper: Session is not live." }));
        }
        return;
      }

      // 4. Force Close
      if (data.type === "close") {
        if (session) {
          console.log("🛑 Client requested session close.");
          await session.close();
          session = null;
        }
        clientWs.send(JSON.stringify({ type: "closed" }));
        return;
      }

    } catch (err: any) {
      console.error("❌ WebSocket message handler error:", err);
      clientWs.send(JSON.stringify({ type: "error", error: err.message || String(err) }));
    }
  });

  clientWs.on("close", async () => {
    console.log("🔌 Client socket disconnected.");
    if (session) {
      try {
        console.log("🧹 Cleaning up stale Gemini Live session.");
        await session.close();
      } catch (e) {
        // Already closed or failed to close
      }
      session = null;
    }
  });
});

// Configure Vite middleware in development, serve static files in production
async function configureApp() {
  if (process.env.NODE_ENV !== "production") {
    console.log("🛠️ Running in DEVELOPMENT mode, mounting Vite...");
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("🚀 Running in PRODUCTION mode, serving static files...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Bind to 0.0.0.0 and start server
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`🌐 Server running at http://localhost:${PORT}`);
  });
}

configureApp();
