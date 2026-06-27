import express from "express";
import { createServer } from "http";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Standard ESM setup for dirname/filename since we are running as a module or bundled
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const promptModel = process.env.GEMINI_PROMPT_MODEL || "gemini-3-flash-preview";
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

  // Map common locations to their lat/lng + country code for the API
  const locationMap: Record<string, { ll: string; gl: string }> = {
    "karachi":    { ll: "@24.8607,67.0011,12z", gl: "pk" },
    "lahore":     { ll: "@31.5204,74.3587,12z", gl: "pk" },
    "islamabad":  { ll: "@33.6844,73.0479,12z", gl: "pk" },
    "rawalpindi": { ll: "@33.5651,73.0169,12z", gl: "pk" },
    "faisalabad": { ll: "@31.4504,73.1350,12z", gl: "pk" },
    "multan":     { ll: "@30.1575,71.5249,12z", gl: "pk" },
    "peshawar":   { ll: "@34.0151,71.5249,12z", gl: "pk" },
    "quetta":     { ll: "@30.1798,66.9750,12z", gl: "pk" },
    "sialkot":    { ll: "@32.4945,74.5229,12z", gl: "pk" },
    "gujranwala": { ll: "@32.1877,74.1945,12z", gl: "pk" },
    "new york":   { ll: "@40.7128,-74.0060,12z", gl: "us" },
    "los angeles":{ ll: "@34.0522,-118.2437,12z", gl: "us" },
    "chicago":    { ll: "@41.8781,-87.6298,12z", gl: "us" },
    "houston":    { ll: "@29.7604,-95.3698,12z", gl: "us" },
    "london":     { ll: "@51.5074,-0.1278,12z", gl: "uk" },
    "dubai":      { ll: "@25.2048,55.2708,12z", gl: "ae" },
    "default":    { ll: "@30.3753,69.3451,6z", gl: "pk" },
  };

  const locKey = location.trim().toLowerCase();
  const locData = locationMap[locKey] || locationMap["default"];
  const searchQuery = `${businessName} in ${location}`;

  try {
    console.log("\n" + "═".repeat(55));
    console.log("  🔍 Google Maps Extractor API");
    console.log(`  📍 Search: "${searchQuery}"`);
    console.log(`  🌐 Coords: ${locData.ll} | Country: ${locData.gl}`);
    console.log("═".repeat(55));

    const apiKey = "0TVhWSTodWAMZSanqPTzsmqqPrDBChzMuLPF3h1J9FHQZrJ7";
    const response = await fetch("https://cloud.gmapsextractor.com/api/v2/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        q: searchQuery,
        page: 1,
        ll: locData.ll,
        hl: "en",
        gl: locData.gl,
        extra: true,
      }),
    });

    const rawBody = await response.text();
    console.log(`  📦 Response status: ${response.status}`);
    console.log(`  📦 Response body (first 500 chars): ${rawBody.slice(0, 500)}`);

    if (!response.ok) {
      throw new Error(`Maps API returned ${response.status}: ${rawBody.slice(0, 200)}`);
    }

    let data: any;
    try {
      data = JSON.parse(rawBody);
    } catch {
      throw new Error("Invalid JSON from Maps API");
    }

    // The API may return results under different keys
    const results = data.local_results || data.results || data.data || data.items || data.places || [];
    console.log(`  📋 Parsed ${results.length} results (keys: ${Object.keys(data).join(", ")})`);

    // Log first result to see actual field names
    if (results.length > 0) {
      console.log("  📋 Sample result fields:", Object.keys(results[0]).join(", "));
      console.log("  📋 Sample result:", JSON.stringify(results[0]).slice(0, 600));
    }

    const leads: any[] = [];
    const seen = new Set<string>();

    for (const item of results) {
      if (leads.length >= 10) break;

      const name = item.Name || item.name || item.title || "";
      const phone = (item.Phone || item.phone || item.Telephone || item.telephone || item.primary_phone || item.Primaryphone || "").toString().trim();
      const address = item.Fulladdress || item.fulladdress || item.address || item.vicinity || "";
      const category = (Array.isArray(item.Categories) ? item.Categories[0] : item.Categories) || item.category || item.type || businessName;
      const rating = parseFloat(item["Average Rating"] || item.Rating || item.rating || item.stars || "0") || 0;
      const reviews = parseInt(item["Review Count"] || item.Reviews || item.reviews || item.review_count || "0", 10) || 0;
      const website = item.Website || item.website || item.url || "";
      const priceRange = item.Price || item.PriceRange || item.price_range || item.priceLevel || "";
      const mapsUrl = item["Google Maps URL"] || item.google_maps_url || "";
      const emails = item.emails || [];
      const about = item.About || "";

      if (!phone) continue;
      const cleanPhone = phone.replace(/[^\d+]/g, "");
      if (seen.has(cleanPhone)) continue;
      seen.add(cleanPhone);

      console.log(`  ✅ Lead #${leads.length + 1}: ${name.slice(0, 35).padEnd(35)} | ${cleanPhone}`);

      leads.push({
        id: `lead-${leads.length}-${Date.now()}`,
        name,
        phone: cleanPhone,
        location,
        address: address || location,
        category: typeof category === "string" ? category : businessName,
        rating,
        reviews,
        priceRange: typeof priceRange === "string" ? priceRange : "",
        website,
        mapsUrl,
        socials: [],
        notes: [
          about || "",
          emails.length > 0 ? `Emails: ${emails.join(", ")}` : "",
        ].filter(Boolean),
        score: Math.floor(85 + Math.random() * 13),
      });
    }

    if (leads.length > 0) {
      leads.sort((a: any, b: any) => b.score - a.score);
      console.log("\n" + "═".repeat(55));
      console.log(`  ✅ COMPLETE — ${leads.length} leads collected`);
      console.log("═".repeat(55) + "\n");
      return res.json({ leads, source: "gmaps-extractor" });
    }

    console.log("\n  ❌ No leads with phone numbers found in response\n");
    res.status(404).json({ error: "No leads found. The API returned results but none had phone numbers. Try a different niche or location.", leads: [] });
  } catch (err: any) {
    console.error("\n  ❌ Error:", err.message, "\n");
    res.status(500).json({ error: err.message, leads: [] });
  }
});

app.post("/api/prompt", async (req, res) => {
  const { lead } = req.body || {};
  if (!lead) return res.status(400).json({ error: "lead is required" });

  if (!ai) return res.json({ prompt: localPrompt(lead), source: "fallback" });

  try {
    const leadInfo = [
      `Business Name: ${lead.name || "N/A"}`,
      `Phone: ${lead.phone || "N/A"}`,
      `Category: ${lead.category || "N/A"}`,
      `Location: ${lead.location || "N/A"}`,
      lead.extraInfo ? `Extra Info: ${lead.extraInfo}` : null,
    ].filter(Boolean).join("\n");

    const response = await ai.models.generateContent({
      model: promptModel,
      contents: `You are an expert web design brief writer for local businesses. Your job is to create a detailed, actionable prompt that another AI will use to generate a single-file HTML website.

IMPORTANT RULES:
- Output ONLY the prompt/brief. No greetings, no explanations, no preamble.
- The prompt must instruct the next AI to return a SINGLE index.html file with ALL HTML, CSS, and JavaScript inline.
- No external libraries, no CDN links, no frameworks. Pure HTML + CSS + vanilla JS only.
- Focus on: visual design, layout, color scheme, typography, sections, CTAs, and mobile responsiveness.
- Make the design premium, modern, and conversion-focused for a real local business.

Here is the business info:

${leadInfo}

Write a detailed design brief/prompt that will produce a stunning, professional landing page for this ${lead.category} business.`,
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
        systemInstruction: `You are an elite frontend developer who creates stunning, single-file landing pages for local businesses.

STRICT RULES:
- Output ONLY the complete HTML code. No markdown, no backticks, no code fences, no explanations, no comments, no greetings.
- Your entire response MUST be a single valid index.html file starting with <!DOCTYPE html> and ending with </html>.
- ALL CSS must be inline in a <style> tag. ALL JavaScript must be inline in a <script> tag.
- NO external resources: no CDN links, no Google Fonts imports, no external stylesheets, no external scripts.
- Use system fonts only (system-ui, -apple-system, Segoe UI, Arial, sans-serif).

DESIGN REQUIREMENTS:
- Premium, modern 2026 design aesthetic. Dark theme with vibrant accent colors.
- Mobile-first responsive layout using CSS Grid and Flexbox.
- Smooth CSS animations and transitions (hover effects, scroll reveals if JS allows).
- Hero section with strong headline, subtext, and WhatsApp CTA button.
- Services/features section with icon-style cards.
- Social proof section (reviews, ratings, trust badges).
- Location/contact section with phone number and address.
- Sticky or prominent WhatsApp floating button.
- Professional typography with clear hierarchy (large headings, readable body text).
- Real business data from the client info below. Make it look like a real website, not a template.`,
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
