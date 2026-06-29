import { GoogleGenAI } from '@google/genai';

// System fallback key (used when user hasn't set their own)
const SYSTEM_API_KEY = 'AQ.Ab8RN6K8TrC6TiLvLQk2IQIBz0lhKSHT-YcKJckCK9dyG1edXA';

// Model fallback chain: best → good → cheapest
const MODEL_CHAIN = ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.1-flash-lite'];

// Retrieve the active Gemini API key: user's custom key > env var > system key
export function getApiKey(profileApiKey?: string): string {
  const metaEnv = (import.meta as any).env || {};
  const key = profileApiKey || metaEnv.VITE_GEMINI_API_KEY || '';
  return key.trim() || SYSTEM_API_KEY;
}

// Check if user is using their own key (not the system fallback)
export function isUsingSystemKey(profileApiKey?: string): boolean {
  const metaEnv = (import.meta as any).env || {};
  const key = profileApiKey || metaEnv.VITE_GEMINI_API_KEY || '';
  return !key.trim();
}

// Generate content with automatic model fallback
async function generateWithFallback(aiClient: GoogleGenAI, opts: {
  contents: string;
  config?: any;
}): Promise<{ text: string; modelUsed: string }> {
  let lastErr: any = null;
  for (const model of MODEL_CHAIN) {
    try {
      const response = await aiClient.models.generateContent({ ...opts, model });
      return { text: response.text || '', modelUsed: model };
    } catch (err: any) {
      lastErr = err;
      const msg = String(err.message || '').toLowerCase();
      if (msg.includes('429') || msg.includes('quota') || msg.includes('resource_exhausted') || msg.includes('404') || msg.includes('not found') || msg.includes('503') || msg.includes('unavailable') || msg.includes('overloaded')) continue;
      throw err;
    }
  }
  throw lastErr;
}

// Stream content with automatic model fallback
async function generateStreamWithFallback(aiClient: GoogleGenAI, opts: {
  contents: string;
  config?: any;
}): Promise<{ stream: any; modelUsed: string }> {
  let lastErr: any = null;
  for (const model of MODEL_CHAIN) {
    try {
      const stream = await aiClient.models.generateContentStream({ ...opts, model });
      return { stream, modelUsed: model };
    } catch (err: any) {
      lastErr = err;
      const msg = String(err.message || '').toLowerCase();
      if (msg.includes('429') || msg.includes('quota') || msg.includes('resource_exhausted') || msg.includes('404') || msg.includes('not found') || msg.includes('503') || msg.includes('unavailable') || msg.includes('overloaded')) continue;
      throw err;
    }
  }
  throw lastErr;
}

// -------------------------------------------------------------
// OFFLINE STATIC TEMPLATE GENERATOR (Reduces rate-limiting risks & fallback)
// -------------------------------------------------------------
export function generateOfflineWebsite(name: string, category: string, location: string): string {
  const cleanName = name.replace(/['"]/g, '');
  const cleanCategory = category.replace(/['"]/g, '');
  const cleanLocation = location.replace(/['"]/g, '');
  
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${cleanName} | Premier ${cleanCategory} in ${cleanLocation}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght=300;400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
    </style>
</head>
<body class="bg-slate-50 text-slate-800 scroll-smooth">
    <!-- Header -->
    <header class="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-100">
        <div class="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
            <div class="flex items-center gap-2">
                <div class="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-black text-lg shadow-md shadow-indigo-200">
                    ${cleanName.charAt(0)}
                </div>
                <span class="font-bold text-slate-900 tracking-tight text-xl">${cleanName}</span>
            </div>
            <nav class="hidden md:flex items-center gap-8">
                <a href="#services" class="text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors">Services</a>
                <a href="#about" class="text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors">About Us</a>
                <a href="#gallery" class="text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors">Gallery</a>
                <a href="#contact" class="text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors">Contact</a>
            </nav>
            <a href="#contact" class="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-6 py-3 rounded-full transition-all shadow-lg shadow-indigo-100">
                Book Consultation
            </a>
        </div>
    </header>

    <!-- Hero -->
    <section class="pt-36 pb-20 px-6 bg-gradient-to-br from-slate-50 via-indigo-50/20 to-white overflow-hidden">
        <div class="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center">
            <div class="text-left">
                <span class="bg-indigo-100 text-indigo-700 text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wider">
                    Award-Winning ${cleanCategory}
                </span>
                <h1 class="text-4xl md:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight mt-6 leading-tight">
                    Experience Premium Services in ${cleanLocation}
                </h1>
                <p class="text-slate-600 mt-6 text-lg leading-relaxed">
                    At ${cleanName}, we believe in delivering outstanding quality, high professionalism, and tailormade solutions. Proudly serving our local community with dedication and skill.
                </p>
                <div class="mt-10 flex flex-wrap gap-4">
                    <a href="#contact" class="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-8 py-4 rounded-full transition-all shadow-lg shadow-indigo-200">
                        Get Started
                    </a>
                    <a href="#services" class="border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold px-8 py-4 rounded-full transition-all">
                        Explore Offerings
                    </a>
                </div>
            </div>
            <div class="relative">
                <div class="absolute inset-0 bg-indigo-600 rounded-3xl rotate-3 opacity-10"></div>
                <img src="https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=800&q=80" alt="${cleanName}" class="relative z-10 w-full h-[450px] object-cover rounded-3xl shadow-2xl animate-fade-in">
            </div>
        </div>
    </section>

    <!-- Services -->
    <section id="services" class="py-24 px-6 bg-white">
        <div class="max-w-7xl mx-auto text-center">
            <span class="text-indigo-600 text-xs font-extrabold uppercase tracking-widest">Our Expertise</span>
            <h2 class="text-3xl md:text-4xl font-black text-slate-900 mt-2">Services We Proudly Offer</h2>
            <p class="text-slate-500 mt-4 max-w-2xl mx-auto">We offer comprehensive solutions designed to address your exact business needs with zero stress.</p>
            
            <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 mt-16 text-left">
                <div class="p-8 rounded-2xl border border-slate-100 hover:border-indigo-100 bg-slate-50/50 hover:bg-white transition-all hover:shadow-xl group">
                    <div class="h-12 w-12 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-lg mb-6 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                        ⭐
                    </div>
                    <h3 class="font-bold text-slate-900 text-xl">100% Premium Quality</h3>
                    <p class="text-slate-500 mt-3 text-sm leading-relaxed">
                        Industry leading practices customized perfectly to bring you the best possible local outcome.
                    </p>
                </div>
                <div class="p-8 rounded-2xl border border-slate-100 hover:border-indigo-100 bg-slate-50/50 hover:bg-white transition-all hover:shadow-xl group">
                    <div class="h-12 w-12 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-lg mb-6 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                        🛠️
                    </div>
                    <h3 class="font-bold text-slate-900 text-xl">Custom Solutions</h3>
                    <p class="text-slate-500 mt-3 text-sm leading-relaxed">
                        Every single delivery is uniquely aligned to your business metrics, optimizing your outreach.
                    </p>
                </div>
                <div class="p-8 rounded-2xl border border-slate-100 hover:border-indigo-100 bg-slate-50/50 hover:bg-white transition-all hover:shadow-xl group">
                    <div class="h-12 w-12 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-lg mb-6 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                        👥
                    </div>
                    <h3 class="font-bold text-slate-900 text-xl">Client Centric Support</h3>
                    <p class="text-slate-500 mt-3 text-sm leading-relaxed">
                        Our local support team in ${cleanLocation} is available round-the-clock for guidance.
                    </p>
                </div>
            </div>
        </div>
    </section>

    <!-- About -->
    <section id="about" class="py-24 px-6 bg-slate-50">
        <div class="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center">
            <div class="relative">
                <div class="absolute inset-0 bg-indigo-600 rounded-3xl -rotate-3 opacity-10"></div>
                <img src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80" alt="About ${cleanName}" class="relative z-10 w-full h-[400px] object-cover rounded-3xl shadow-xl">
            </div>
            <div class="text-left">
                <span class="text-indigo-600 text-xs font-extrabold uppercase tracking-widest">About Our Team</span>
                <h2 class="text-3xl md:text-4xl font-black text-slate-900 mt-2">Why Choose ${cleanName}</h2>
                <p class="text-slate-600 mt-6 leading-relaxed">
                    With decades of combined experience in the ${cleanCategory} sector, we have established our firm as the premier selection in ${cleanLocation}. We employ only fully trained professionals and premium technology to guarantee seamless execution.
                </p>
                <div class="grid grid-cols-2 gap-6 mt-8">
                    <div>
                        <h4 class="text-3xl font-black text-indigo-600">99.9%</h4>
                        <p class="text-xs text-slate-500 font-bold uppercase mt-1">Satisfaction Rate</p>
                    </div>
                    <div>
                        <h4 class="text-3xl font-black text-indigo-600">1,500+</h4>
                        <p class="text-xs text-slate-500 font-bold uppercase mt-1">Clients Supported</p>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <!-- Gallery/Showcase -->
    <section id="gallery" class="py-24 px-6 bg-white">
        <div class="max-w-7xl mx-auto text-center">
            <span class="text-indigo-600 text-xs font-extrabold uppercase tracking-widest">Our Showcase</span>
            <h2 class="text-3xl md:text-4xl font-black text-slate-900 mt-2">Recent Success Projects</h2>
            <p class="text-slate-500 mt-4 max-w-2xl mx-auto">Take a glimpse of our latest custom work delivered right here in ${cleanLocation}.</p>
            
            <div class="grid sm:grid-cols-2 md:grid-cols-3 gap-6 mt-16">
                <div class="group relative overflow-hidden rounded-2xl shadow-md h-72">
                    <img src="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80" class="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" alt="Project 1">
                    <div class="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-end p-6 text-left">
                        <div>
                            <span class="text-indigo-400 text-xs font-bold uppercase tracking-widest">Commercial</span>
                            <h4 class="text-white font-bold mt-1">Metropolitan Project</h4>
                        </div>
                    </div>
                </div>
                <div class="group relative overflow-hidden rounded-2xl shadow-md h-72">
                    <img src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=600&q=80" class="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" alt="Project 2">
                    <div class="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-end p-6 text-left">
                        <div>
                            <span class="text-indigo-400 text-xs font-bold uppercase tracking-widest">Modern</span>
                            <h4 class="text-white font-bold mt-1">Interior Renovations</h4>
                        </div>
                    </div>
                </div>
                <div class="group relative overflow-hidden rounded-2xl shadow-md h-72">
                    <img src="https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=600&q=80" class="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" alt="Project 3">
                    <div class="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-end p-6 text-left">
                        <div>
                            <span class="text-indigo-400 text-xs font-bold uppercase tracking-widest">Enterprise</span>
                            <h4 class="text-white font-bold mt-1">Strategic Solutions</h4>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <!-- Contact Form -->
    <section id="contact" class="py-24 px-6 bg-slate-50">
        <div class="max-w-3xl mx-auto bg-white border border-slate-100 rounded-3xl p-8 md:p-12 shadow-xl">
            <div class="text-center">
                <span class="bg-indigo-100 text-indigo-700 text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wider">Book Now</span>
                <h3 class="text-3xl font-black text-slate-900 mt-4">Schedule Your Consultation</h3>
                <p class="text-slate-500 mt-2">Get in touch with our representative to lock in a slot today.</p>
            </div>
            
            <form class="mt-10 space-y-6 text-left" onsubmit="event.preventDefault(); alert('Thank you! Your request has been logged successfully. Our representative will contact you shortly!');">
                <div class="grid sm:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-xs font-bold text-slate-500 uppercase">Your Name</label>
                        <input type="text" required class="w-full mt-2 px-4 py-3 border border-slate-200 rounded-lg focus:outline-indigo-600">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-500 uppercase">Phone Number</label>
                        <input type="tel" required class="w-full mt-2 px-4 py-3 border border-slate-200 rounded-lg focus:outline-indigo-600">
                    </div>
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-500 uppercase">Service Requested</label>
                    <select class="w-full mt-2 px-4 py-3 border border-slate-200 rounded-lg focus:outline-indigo-600 bg-white">
                        <option>Premium ${cleanCategory}</option>
                        <option>General Support Consultation</option>
                        <option>Specialized Request</option>
                    </select>
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-500 uppercase">Message Details</label>
                    <textarea rows="4" class="w-full mt-2 px-4 py-3 border border-slate-200 rounded-lg focus:outline-indigo-600"></textarea>
                </div>
                <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-indigo-200">
                    Send Consultation Request
                </button>
            </form>
        </div>
    </section>

    <!-- Footer -->
    <footer class="bg-slate-900 text-slate-400 py-12 px-6">
        <div class="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 border-b border-slate-800 pb-10">
            <div class="flex items-center gap-2">
                <div class="h-8 w-8 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-black">
                    ${cleanName.charAt(0)}
                </div>
                <span class="font-bold text-white tracking-tight text-lg">${cleanName}</span>
            </div>
            <p class="text-xs">© 2026 ${cleanName}. All rights reserved.</p>
        </div>
    </footer>

    <!-- Fixed Floating WhatsApp Trigger -->
    <a href="https://wa.me/123456789" target="_blank" class="fixed bottom-6 right-6 z-50 bg-emerald-500 text-white p-4 rounded-full shadow-2xl hover:scale-110 transition-all flex items-center justify-center">
        <svg class="h-6 w-6 fill-current" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.413 9.863-9.864.001-2.641-1.023-5.124-2.883-6.988C16.59 1.89 14.113.86 11.473.86c-5.434 0-9.858 4.413-9.861 9.863-.002 1.902.497 3.753 1.448 5.378l-1.03 3.766 3.86-1.012zm13.111-10.428c-.29-.145-1.713-.846-1.979-.942-.266-.097-.459-.145-.653.145-.193.29-.749.942-.918 1.134-.169.193-.338.217-.628.072-.29-.145-1.223-.45-2.33-1.439-.861-.767-1.443-1.715-1.612-2.005-.169-.29-.018-.447.127-.591.13-.13.29-.338.435-.507.145-.169.193-.29.29-.483.097-.193.048-.361-.024-.507-.072-.145-.653-1.573-.894-2.153-.235-.572-.475-.494-.653-.503-.169-.008-.362-.008-.555-.008-.193 0-.507.072-.773.362-.266.29-1.014.99-1.014 2.415 0 1.425 1.038 2.801 1.183 2.994.145.193 2.043 3.12 4.949 4.373.691.298 1.231.477 1.652.611.694.221 1.327.19 1.826.115.556-.084 1.713-.699 1.954-1.374.242-.676.242-1.254.169-1.374-.073-.12-.266-.193-.556-.338z"/></svg>
    </a>
</body>
</html>`;
}

// -------------------------------------------------------------
// CLIENT-SIDE REAL-TIME LEAD DISCOVERY
// -------------------------------------------------------------
export async function clientGenerateLeads(
  vertical: string,
  location: string,
  limit: number,
  profileApiKey?: string
): Promise<any[]> {
  const apiKey = getApiKey(profileApiKey);

  const activeLimit = Math.min(Number(limit) || 3, 5);
  const prompt = `Generate ${activeLimit} REAL, well-known local businesses in the "${vertical}" industry in "${location}".

CRITICAL RULES:
- Only use businesses that ACTUALLY EXIST. Use your training data knowledge.
- Phone numbers must be real (include country/area code like +1 or +91).
- Ratings and review counts must be realistic (e.g., 4.2 to 4.8, reviews between 50-2000).
- For mapsUrl, construct a REAL Google Maps search URL format:
  "https://www.google.com/maps/search/?api=1&query=ENCODED_BUSINESS_NAME+ENCODED_CITY"
  Example: https://www.google.com/maps/search/?api=1&query=Blue+Bottle+Coffee+San+Francisco
- If you don't know the exact website, use an empty string "".
- Return ONLY a valid JSON array. No markdown, no backticks, no explanation.

Structure of each object in the array:
{
  "name": "Full Registered Business Name",
  "phone": "+1XXXXXXXXXX",
  "address": "Full street address, City, State, ZIP",
  "category": "Exact business category",
  "rating": 4.5,
  "reviews": 320,
  "mapsUrl": "https://www.google.com/maps/search/?api=1&query=ENCODED_BUSINESS_NAME+ENCODED_CITY",
  "website": "" or "https://actual-website.com"
}`;

  try {
    const aiClient = new GoogleGenAI({ apiKey });
    const { text } = await generateWithFallback(aiClient, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'ARRAY' as any,
          items: {
            type: 'OBJECT' as any,
            properties: {
              name: { type: 'STRING' as any },
              phone: { type: 'STRING' as any },
              address: { type: 'STRING' as any },
              category: { type: 'STRING' as any },
              rating: { type: 'NUMBER' as any },
              reviews: { type: 'INTEGER' as any },
              mapsUrl: { type: 'STRING' as any },
              website: { type: 'STRING' as any },
            },
            required: ['name', 'phone', 'address', 'category', 'rating', 'reviews', 'mapsUrl'],
          },
        },
      },
    });
    return JSON.parse(text);
  } catch (error: any) {
    console.error('Leads discovery failed:', error.message);
    const isRateLimit = String(error.message || '').includes('429') || String(error.message || '').includes('quota');
    const msg = isRateLimit
      ? 'Rate limited on system key. Please add your own Gemini API Key in Settings for unlimited searches.'
      : 'Lead search failed. Please check your Gemini API Key in Settings.';
    throw new Error(msg);
  }
}

// -------------------------------------------------------------
// CLIENT-SIDE WEBSITE CONTENT BLUEPRINT BRIEF
// -------------------------------------------------------------
export async function clientGenerateBrief(lead: any, profileApiKey?: string): Promise<string> {
  const apiKey = getApiKey(profileApiKey);

  const prompt = `You are an expert sales co-pilot and web copywriter. 
Design a comprehensive content brief / blueprint for constructing a website for this business:
Name: ${lead.name}
Category: ${lead.category}
Location: ${lead.address}

You MUST output in structured Markdown. Enforce these detailed sections:
1. **Brand Identity & Premium Color Palette**: Suggest 3 matching tailwind hex colors (Primary, Accent, Background) and their psychological vibe.
2. **Typography Rules**: Perfect Google Fonts pairings for Headings and Body.
3. **Full Section-by-Section Copy Structure**: Define at least 5 clear page sections (Hero, Features, Showcase/Gallery, Why Choose Us, Lead Form). Include specific titles and copy directions.
4. **Interactive Action Elements (CTAs)**: Location and WhatsApp click triggers with custom wording.
5. **Dynamic Feature Concepts**: Custom sliding testimonials, live responsive contact widgets, floating contact tabs.`;

  try {
    const aiClient = new GoogleGenAI({ apiKey });
    const { text } = await generateWithFallback(aiClient, { contents: prompt });
    return text || 'Unable to generate brief.';
  } catch (error: any) {
    console.error('Brief generation failed:', error.message);
    const isRateLimit = String(error.message || '').includes('429') || String(error.message || '').includes('quota');
    throw new Error(isRateLimit
      ? 'Rate limited. Please add your own Gemini API Key in Settings for unlimited usage.'
      : 'Brief generation failed. Please check your Gemini API Key in Settings.');
  }
}

// -------------------------------------------------------------
// CLIENT-SIDE REAL-TIME STREAMING WEBSITE COMPILER
// -------------------------------------------------------------
export async function clientGenerateWebsiteStream(
  name: string,
  category: string,
  location: string,
  brief: string,
  profileApiKey: string,
  onChunk: (chunk: string) => void,
  onComplete: () => void,
  onError: (err: any) => void
): Promise<void> {
  const apiKey = getApiKey(profileApiKey);

  const prompt = `You are a legendary Frontend Architect. Build a single, fully completed, professional and gorgeous single-page website for:
Name: "${name}"
Category: "${category}"
Location: "${location}"

Adhere strictly to the requested brief:
${brief}

STRICT IMPLEMENTATION MANDATES:
1. Return ONLY the pure <!DOCTYPE html> code. Do NOT wrap it in any markdown code blocks, backticks (\`\`\`), or say "Here is your website" or any other preamble.
2. Encompasses over 300 lines of fully written, professional code. Do NOT write placeholders or comments like "<!-- Services cards go here -->". Write full rich content!
3. Inject Tailwind CSS v4 via CDN (<script src="https://cdn.tailwindcss.com"></script>).
4. Use elegant Unsplash placeholders for images (MIME and referrers compliant).
5. Build robust interactive elements: floating WhatsApp click triggers, interactive client-side contact feedback, testimonials, and gorgeous scroll-based entry layouts.
6. Ensure everything is self-contained in a single page. Make it look clean and highly trustworthy.`;

  try {
    const aiClient = new GoogleGenAI({ apiKey });
    const { stream } = await generateStreamWithFallback(aiClient, { contents: prompt });

    for await (const chunk of stream) {
      const text = chunk.text || '';
      if (text) {
        onChunk(text);
      }
    }
    onComplete();
  } catch (error: any) {
    console.error('Website compilation stream failed:', error.message);
    const isRateLimit = String(error.message || '').includes('429') || String(error.message || '').includes('quota');
    onError(new Error(isRateLimit
      ? 'Rate limited. Please add your own Gemini API Key in Settings for unlimited usage.'
      : 'Compilation failed. Please check your Gemini API Key in Settings.'));
  }
}

// -------------------------------------------------------------
// CLIENT-SIDE CONVERSATIONAL HTML EDITOR
// -------------------------------------------------------------
export async function clientEditWebsite(
  html: string,
  instruction: string,
  profileApiKey?: string
): Promise<string> {
  const apiKey = getApiKey(profileApiKey);

  const prompt = `You are a high-fidelity conversational HTML editor.
We have a fully working single-page HTML website:

=== ORIGINAL HTML ===
${html}
======================

The user requests this modification:
"${instruction}"

STRICT DIRECTIVES:
1. Output the FULL corrected HTML document. Do NOT return just code snippets, modifications, or descriptions. Return the absolute whole revised index.html file.
2. Maintain the exact formatting, styling, Tailwind script integrations, and responsive behaviors.
3. Modify only the parts requested while keeping the layout and copy clean.
4. Do NOT wrap the code in backticks or markdown formats. Output starting with <!DOCTYPE html> directly.`;

  try {
    const aiClient = new GoogleGenAI({ apiKey });
    const { text } = await generateWithFallback(aiClient, { contents: prompt });

    let resultHtml = text;
    
    // Strip markdown indicators if the model ignored instructions
    if (resultHtml.startsWith('```html')) {
      resultHtml = resultHtml.replace(/^```html\s*/, '').replace(/\s*```$/, '');
    } else if (resultHtml.startsWith('```')) {
      resultHtml = resultHtml.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    return resultHtml;
  } catch (error: any) {
    console.error('Conversational editing failed:', error.message);
    const isRateLimit = String(error.message || '').includes('429') || String(error.message || '').includes('quota');
    throw new Error(isRateLimit
      ? 'Rate limited. Please add your own Gemini API Key in Settings for unlimited usage.'
      : 'Edit failed. Please check your Gemini API Key in Settings.');
  }
}
