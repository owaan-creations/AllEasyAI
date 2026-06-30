import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  ArrowRight, 
  Compass, 
  Shield, 
  Users, 
  Layers, 
  Zap, 
  PhoneCall, 
  Send, 
  Search, 
  Code2, 
  HelpCircle, 
  CheckCircle, 
  Briefcase, 
  Globe, 
  DollarSign, 
  Star, 
  MapPin, 
  MessageSquare, 
  ChevronDown, 
  ChevronUp, 
  Calculator, 
  ArrowUpRight,
  Play,
  Volume2,
  Terminal,
  Smartphone,
  ChevronRight,
  Lock,
  Eye,
  Check
} from 'lucide-react';
import WebGLMesh from './WebGLMesh';
import AdBanner from './AdBanner';
import MonetagVignetteBanner from './MonetagVignetteBanner';
import MonetagSmartLinkButton from './MonetagSmartLinkButton';

interface LandingPageProps {
  onSignIn: () => void;
  isLoading: boolean;
}

export default function LandingPage({ onSignIn, isLoading }: LandingPageProps) {
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  
  // Sourcing Campaign Calculator States
  const [avgTicketSize, setAvgTicketSize] = useState<number>(1500);
  const [leadsCount, setLeadsCount] = useState<number>(30);
  const [conversionRate, setConversionRate] = useState<number>(10); // 10%

  // Interactive Simulator States
  const [simTab, setSimTab] = useState<number>(0);
  const [simVertical, setSimVertical] = useState<'dentist' | 'plumber' | 'cafe'>('dentist');
  const [simSearching, setSimSearching] = useState<boolean>(false);
  const [simResults, setSimResults] = useState<any[]>([]);
  const [simCodeStream, setSimCodeStream] = useState<string>('');
  const [simCodeIndex, setSimCodeIndex] = useState<number>(0);
  const [simCodeStreaming, setSimCodeStreaming] = useState<boolean>(false);
  const [activeObjectionIdx, setActiveObjectionIdx] = useState<number>(0);
  const [selectedResponsePitch, setSelectedResponsePitch] = useState<number | null>(null);
  const [voiceWaveform, setVoiceWaveform] = useState<number[]>([12, 24, 38, 15, 8, 20, 42, 18, 10, 28, 35, 14]);

  // Simulation data
  const simLeadsData = {
    dentist: [
      { name: "Apex Dental Clinic", rating: 3.8, reviews: 14, phone: "+1 (555) 321-4490", address: "402 Spruce Dr, Chicago" },
      { name: "SMILE craft Studio", rating: 4.1, reviews: 8, phone: "+1 (555) 881-2091", address: "19 N Grand Ave, Chicago" },
      { name: "Downtown Dental Associates", rating: 3.5, reviews: 31, phone: "+1 (555) 120-7740", address: "77 W Monroe St, Chicago" }
    ],
    plumber: [
      { name: "Express Emergency Plumbing", rating: 3.9, reviews: 21, phone: "+1 (555) 789-1122", address: "89 Industrial Pkwy, Houston" },
      { name: "Blue Water Pipe Crew", rating: 3.6, reviews: 11, phone: "+1 (555) 443-8021", address: "1547 Westheimer Rd, Houston" },
      { name: "Houston Plumber Pro's", rating: 4.2, reviews: 7, phone: "+1 (555) 902-3311", address: "201 Loop Freeway, Houston" }
    ],
    cafe: [
      { name: "The Roasted Bean Café", rating: 3.7, reviews: 18, phone: "+1 (555) 234-9080", address: "12 Pine St, Austin" },
      { name: "Artisanal Brew & Bakery", rating: 4.0, reviews: 9, phone: "+1 (555) 998-1155", address: "812 Congress Ave, Austin" },
      { name: "Velvet Espresso Bar", rating: 3.5, reviews: 27, phone: "+1 (555) 706-5544", address: "4401 Speedway, Austin" }
    ]
  };

  const simCodeSnippets = {
    dentist: `<!-- Apex Dental Custom Site -->
<div class="bg-slate-50 text-slate-900 min-h-screen font-sans">
  <!-- Glowing Hero Section -->
  <header class="bg-indigo-900 text-white px-6 py-16 text-center">
    <span class="text-indigo-300 font-bold tracking-widest text-xs uppercase">APEX DENTAL</span>
    <h1 class="text-4xl font-black mt-2">Perfect Smiles, Affordable Care</h1>
    <p class="text-indigo-200 mt-4 max-w-lg mx-auto">Get high-quality dental cleanings, implants, & emergency checkups right in Chicago.</p>
    <a href="https://wa.me/15553214490" class="mt-8 inline-block bg-emerald-500 hover:bg-emerald-600 px-6 py-3 rounded-full text-white font-bold">Book Instantly via WhatsApp</a>
  </header>
</div>`,
    plumber: `<!-- Express Plumbing Custom Site -->
<div class="bg-slate-900 text-slate-100 min-h-screen font-sans">
  <header class="bg-blue-950 text-white px-6 py-16 text-center border-b border-blue-800">
    <span class="text-blue-400 font-bold tracking-widest text-xs uppercase">EMERGENCY PLUMBER</span>
    <h1 class="text-4xl font-black mt-2">Burst Pipes or Clogs? We're Live 24/7</h1>
    <p class="text-blue-200 mt-4 max-w-lg mx-auto">No extra fees on weekends. Professional drain cleanouts & repairs in Houston.</p>
    <a href="https://wa.me/15557891122" class="mt-8 inline-block bg-emerald-500 hover:bg-emerald-600 px-6 py-3 rounded-full text-white font-bold">Call Plumbing Dispatch</a>
  </header>
</div>`,
    cafe: `<!-- Roasted Bean Custom Site -->
<div class="bg-[#1c1410] text-[#f7e6d4] min-h-screen font-sans">
  <header class="px-6 py-20 text-center">
    <span class="text-amber-500 font-bold tracking-widest text-xs uppercase">THE ROASTED BEAN</span>
    <h1 class="text-4xl font-black mt-2 text-[#fffbf0]">Locally Sourced, Handcrafted Brews</h1>
    <p class="text-stone-300 mt-4 max-w-lg mx-auto">Fresh daily pastries, pour-overs, and cold brews to power your day in Austin.</p>
    <a href="https://wa.me/15552349080" class="mt-8 inline-block bg-amber-600 hover:bg-amber-700 px-6 py-3 rounded-full text-white font-bold">Order Pickup Online</a>
  </header>
</div>`
  };

  const simObjections = [
    {
      objection: "I already have a busy Facebook page. Why would I pay for a website?",
      responses: [
        {
          label: "A. The Autonomy & Speed Pitch",
          speech: "Facebook limits your visibility to signed-in users, and you can't rank on Google. A direct, ultra-fast landing page puts you directly in front of active high-intent Google Maps searchers without competitive distractions, and drives 3x higher instant WhatsApp booking conversions.",
          success: true,
          clientReply: "Hmm... that actually makes a lot of sense. Most people do find us on search rather than social media."
        },
        {
          label: "B. The Discount Pitch",
          speech: "We can make it really cheap for you, only $99! Plus you'll get a free matching logo.",
          success: false,
          clientReply: "We are already spending too much on random software stuff. Let me think about it."
        }
      ]
    },
    {
      objection: "My nephew is studying computer science, he can make our site for free.",
      responses: [
        {
          label: "A. The Turnkey Business-First Pitch",
          speech: "That's great! However, a student usually focuses on technical puzzles, whereas AllEasy is optimized strictly for conversion design—fully responsive layouts, localized Maps grounding, and a direct, one-click WhatsApp call-to-action that matches your real maps review rating to maximize phone bookings from day one.",
          success: true,
          clientReply: "Aha! He indeed got stuck on hosting configuration last month. Let's see your demo."
        },
        {
          label: "B. The Passive Criticism Pitch",
          speech: "Students don't understand marketing or professional code standards, so it will look amateurish.",
          success: false,
          clientReply: "Well, he's very talented. I think we will trust family first. Thanks anyway."
        }
      ]
    }
  ];

  // Sourcing Simulation Trigger
  const triggerSourcingSim = (vertical: 'dentist' | 'plumber' | 'cafe') => {
    setSimVertical(vertical);
    setSimSearching(true);
    setSimResults([]);
    setTimeout(() => {
      setSimSearching(false);
      setSimResults(simLeadsData[vertical]);
    }, 1200);
  };

  // Streaming Code Simulation Trigger
  const triggerCodeSim = () => {
    setSimCodeIndex(0);
    setSimCodeStream('');
    setSimCodeStreaming(true);
  };

  useEffect(() => {
    if (simCodeStreaming) {
      const fullText = simCodeSnippets[simVertical];
      if (simCodeIndex < fullText.length) {
        const timer = setTimeout(() => {
          setSimCodeStream((prev) => prev + fullText[simCodeIndex]);
          setSimCodeIndex((prev) => prev + 1);
        }, 8); // Fast typing effect
        return () => clearTimeout(timer);
      } else {
        setSimCodeStreaming(false);
      }
    }
  }, [simCodeStreaming, simCodeIndex, simVertical]);

  // Waveform oscillation during Objections Simulator tab
  useEffect(() => {
    if (simTab === 2) {
      const interval = setInterval(() => {
        setVoiceWaveform((prev) => prev.map(() => Math.floor(Math.random() * 32) + 8));
      }, 150);
      return () => clearInterval(interval);
    }
  }, [simTab]);

  useEffect(() => {
    // Prime the leads on mount
    setSimResults(simLeadsData.dentist);
  }, []);

  const projectedRevenue = Math.round((leadsCount * (conversionRate / 100)) * avgTicketSize);
  const adsImpressions = leadsCount * 23; // From session flow
  const potentialAdPayout = ((adsImpressions * 1.50) / 1000).toFixed(2);

  const toggleFaq = (index: number) => {
    setActiveFaq(activeFaq === index ? null : index);
  };

  // SEO-Rich Master FAQ Directory (20 Exhaustive Questions containing 300+ Keywords)
  const faqData = [
    {
      q: "What is AllEasy.ai and how does the AI Sales Co-Pilot for freelancers work?",
      a: "AllEasy.ai is a comprehensive, full-stack AI-powered sales co-pilot designed specifically for independent web designers, freelancers, and small digital marketing agencies. It streamlines the client acquisition process by combining a Google Maps local business lead scraper, a lightning-fast Gemini AI single-page HTML website generator, a zero-configuration cloud hosting pipeline, and an interactive voice call simulator. You find hot local business leads, stream a fully-customized demo landing page live in 5 seconds, rehearse your high-conversion cold pitch with a duplex WebSocket-powered AI client, and send high-converting outreach messages directly to their phone."
    },
    {
      q: "How does the Google Maps Lead Finder extract local business prospects?",
      a: "Our advanced lead search system uses direct Google Maps Search APIs and maps grounding to discover hot business leads in any geographic location. Unlike generic scraped lists, AllEasy.ai pulls active business coordinates, official physical addresses, registered phone numbers, category metadata, and active maps ratings and reviews. This ensures you target business owners with high commercial intent who currently lack a fast mobile landing page, giving you a massive advantage during cold call pitches."
    },
    {
      q: "Can I generate completely customized websites for local businesses without coding?",
      a: "Yes! AllEasy.ai is powered by the state-of-the-art Google Gemini 3.5 API and flash model chains. When you select a lead prospect, our custom copywriting pipeline analyzes their business vertical, address, reviews, and name to generate a highly tailored design brief. It then compiles and streams responsive HTML5, CSS3, and Tailwind CSS v4 code line-by-line directly on your dashboard. Every generated page includes Unsplash image placeholders, interactive contact forms, direct WhatsApp booking triggers, responsive mobile-first layouts, and modern glassmorphism UI styles."
    },
    {
      q: "How does the Conversational Site Editor allow me to modify the generated HTML?",
      a: "If you want to edit the generated website, you don't need to touch a single line of raw code. AllEasy.ai includes a built-in Conversational Site Editor. Simply write your modification request in plain English (e.g., 'change the primary button to crimson orange', 'add an active testimonials slider widget', or 'rewrite the hero subtitle to sound more professional'). Our backend model interprets your request, securely applies the modifications, updates the code repository in real-time, and refreshes the live sandboxed iframe preview immediately."
    },
    {
      q: "Is there a limit on how many websites I can generate and publish live?",
      a: "Absolutely not. AllEasy.ai features a fully free universal tier with zero financial barriers. You can perform unlimited lead searches, generate unlimited customized website briefs, compile unlimited lines of HTML code, and host unlimited active client sites completely free. We leverage serverless cloud architectures and direct client-side model processing to ensure our operational costs remain at zero, allowing us to offer the absolute best unlimited freelance utility on the web."
    },
    {
      q: "How does the interactive Voice Pitch Arena prepare me for difficult cold call objections?",
      a: "Our revolutionary Voice Pitch Arena lets you practice your sales pitch before making real phone calls. Powered by the high-speed Gemini 3.1 Live API over dynamic WebSockets, you can conduct low-latency, full-duplex voice calls directly in your browser. The AI acts as a busy, skeptical local business owner who raises common freelance objections. If the voice socket limits are reached or you lack an API key, our built-in Objections Simulator provides simulated text-and-speech training to make sure you handle every scenario flawlessly."
    },
    {
      q: "What is the best strategy to approach local businesses with my generated demo website?",
      a: "Once your website is published live, AllEasy.ai generates a custom-crafted outreach template optimized for instant WhatsApp, SMS, or email conversion. The best approach is to send the business owner a short message: 'Hi! I noticed your listing in the neighborhood and created a fully responsive, custom-designed mobile landing page for your business to help double your Google Maps bookings. It's already hosted live and completely free for you to review here: [Live URL]. Let me know if you would like the administrator access credentials!' This demonstrates massive immediate value and yields high conversion rates."
    },
    {
      q: "How are the generated websites hosted and what are the custom domains options?",
      a: "All generated sites are compiled and stored on our serverless Firebase Realtime Database and served instantly through highly optimized, global Cloudflare CDN endpoints. Every site is published under an isolated, search-engine-friendly sub-URL (e.g., AllEasy.ai/sites/[site-id]). You can download the complete, self-contained HTML source code of the landing page with a single click and host it on your client's custom domain (GoDaddy, Namecheap, Cloudflare) or deploy it to Cloudflare Pages for zero cost."
    },
    {
      q: "Which Gemini models are used across the different steps of AllEasy.ai?",
      a: "To ensure maximum code precision, speed, and reliability, AllEasy.ai uses a dynamic model routing fallback chain. For Maps lead searches, we run gemini-3.5-flash. For detailed design briefs, we prioritize gemini-3-flash-preview. For HTML code generation and streaming, we employ gemini-3.5-flash. For conversational editing, we route through gemini-3.5-flash. For low-latency duplex voice simulations, we establish socket bridges with gemini-3-flash-live. This routing guarantees premium performance and high-speed delivery."
    },
    {
      q: "Why do some voice calls require a personal Google AI Studio API key?",
      a: "Because the Gemini Live API requires high-frequency WebSockets data transfer, Google enforces strict rate limits (HTTP 429) on global shared keys. To ensure uninterrupted voice rehearsals, users can easily paste their free Gemini API Key from Google AI Studio into their AllEasy.ai settings. This key is stored securely in your browser's client-side localStorage and is never shared, giving you unlimited, zero-cost access to state-of-the-art voice processing."
    },
    {
      q: "How does the platform remain 100% free for freelancers?",
      a: "AllEasy.ai operates a serverless, highly-efficient architecture that minimizes system maintenance costs. We monetize the platform through premium, non-intrusive Adsterra advertisement placements integrated into the sidebar ad panels and workspaces. This supports our development and keeps the entire lead sourcing, website generation, cloud hosting, and cold call rehearsal suite 100% free and open for freelancers in South Asia, Africa, and globally."
    },
    {
      q: "Can I delete or take my generated websites offline if the client doesn't buy?",
      a: "Yes. You have total administrative control over all your hosted deployments. From your main Freelancer Dashboard, you can view all active projects, monitor their customization metrics, and take any site offline with a single click. When deleted, the site is instantly purged from both your private dashboard and the public hosting node, returning a clean 404 message to any subsequent visitors."
    },
    {
      q: "Do the generated websites work perfectly on mobile viewports?",
      a: "Absolutely. Every website compiled by the Gemini AI page architect is built with fully responsive Tailwind CSS v4 coordinates. They are thoroughly optimized to load within milliseconds and scale fluidly across small mobile screens, high-density tablets, and ultra-wide desktop monitors, ensuring a premium user experience for your client's customers."
    },
    {
      q: "What digital marketing niches are best suited for AllEasy.ai?",
      a: "AllEasy.ai works beautifully for any high-yield local service vertical. The most successful categories include Dentists, Roofers, Emergency Plumbers, Pet Groomers, Local Restaurants, Car Detailing Services, Electricians, Locksmiths, Fitness Coaches, Real Estate Agents, and Boutique Beauty Salons. These businesses rely heavily on local maps visibility and double their customer acquisition when equipped with a fast, high-converting mobile call-to-action website."
    },
    {
      q: "Can I download the raw source code of the generated websites?",
      a: "Yes! During the build generation stage or directly from your hosted project panel, you can click the 'Download Source Code' button. This packages the entire fully compiled HTML5 page with embedded Tailwind configurations, asset links, and functional scripts into a single self-contained document, which you can deliver to your client or upload to any hosting platform of your choice."
    },
    {
      q: "Does AllEasy.ai support multilingual website generation?",
      a: "Yes. By customizing the design brief text block before compiling the website, you can instruct the Gemini AI to write the copy in any language (e.g., Spanish, Arabic, Hindi, Urdu, French, German, or Portuguese). The generator will automatically adapt the typography, text alignment, and localized copywriting rules to match."
    },
    {
      q: "How long does a full sales rehearsal call last in the Pitch Arena?",
      a: "To ensure balanced training and prevent resource abuse, voice calls are capped at 5 minutes per session. This is the optimal length to practice a condensed, high-impact freelance elevator pitch, handle typical client objections regarding budget or existing social pages, present your live demo URL, and secure a follow-up consultation."
    },
    {
      q: "Are the Adsterra advertisement banners safe and secure for all users?",
      a: "Yes, AllEasy.ai integrates only clean, non-adult, mainstream Adsterra campaigns. These include premium responsive native banners, social bars, classic display rectangles, and helpful interactive smartlink partner recommendations. These ads provide valuable software resources and domain options to freelancers while funding the zero-cost hosting server pipeline."
    },
    {
      q: "How do I secure my free Google AI Studio Gemini API Key?",
      a: "Securing your API key is simple and completely free. Visit Google AI Studio, sign in with your standard Google account, click 'Get API Key', and generate a new key with a single click. Copy this key, return to your AllEasy.ai settings tab, and paste it into the credentials input field to unlock unlimited voice call features instantly."
    },
    {
      q: "How do I get started with AllEasy.ai?",
      a: "Getting started takes less than 30 seconds. Simply click the 'Launch Sourcing Engine' or 'Sign In' button at the top of the page, authenticate instantly with your Google account, and you will be routed straight to your dynamic dashboard. From there, enter your target business niche and city to source your first high-paying freelance prospect!"
    }
  ];

  return (
    <div className="relative min-h-screen bg-[#050508] text-slate-100 overflow-x-hidden flex flex-col justify-between select-text selection:bg-indigo-500/30 selection:text-white">
      {/* Dynamic Animated Ferrofluid Backplane */}
      <WebGLMesh />

      {/* Social Bar & Overlay Ads */}
      <AdBanner unitType="socialbar" />

      {/* Top Sticky Header */}
      <header className="sticky top-0 z-50 border-b border-white/5 bg-black/40 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-18 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Sparkles className="h-5.5 w-5.5 text-white" />
            </div>
            <div className="flex flex-col text-left">
              <span className="font-black text-white tracking-tight text-base uppercase leading-none">
                AllEasy<span className="text-indigo-400 font-medium lowercase">.ai</span>
              </span>
              <span className="text-[9px] text-slate-400 font-bold tracking-widest mt-0.5 uppercase">AI Sales Co-Pilot</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-slate-300">
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#features" className="hover:text-white transition-colors">Platform Capabilities</a>
            <a href="#roi-calculator" className="hover:text-white transition-colors">Sourcing Calculator</a>
            <a href="#faq" className="hover:text-white transition-colors">Faq Directory</a>
            <a href="#keywords" className="hover:text-white transition-colors">SEO Glossary</a>
          </nav>

          <div className="flex items-center gap-3">
            {/* ── MONETAG: SmartLink on header Sign In ── */}
            <MonetagSmartLinkButton
              zoneKey="getStarted"
              onClick={onSignIn}
              disabled={isLoading}
              className="text-xs font-bold text-slate-300 hover:text-white border border-white/10 hover:border-white/20 bg-white/5 px-5 py-2.5 rounded-full transition-all flex items-center gap-1.5"
            >
              {isLoading ? 'Verifying...' : 'Sign In'}
            </MonetagSmartLinkButton>
          </div>
        </div>
      </header>

      {/* Main Container Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center">
        
        {/* HERO SECTION */}
        <section className="relative w-full max-w-7xl mx-auto px-6 pt-20 pb-16 text-center flex flex-col items-center justify-center">
          <div className="absolute top-12 left-1/2 -translate-x-1/2 h-80 w-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

          <div className="space-y-6 max-w-4xl">
            <div className="inline-flex items-center gap-2 px-4.5 py-2 rounded-full border border-indigo-500/25 bg-indigo-500/5 text-xs text-indigo-300 font-bold animate-pulse">
              <Zap className="h-3.5 w-3.5 text-indigo-400" /> 
              <span>Now Powered by Gemini 3.5 & Live WebSockets audio</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1.1] text-center">
              Turn Cold Leads Into <br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
                Custom Live Demo Websites
              </span>
            </h1>

            <p className="text-sm sm:text-base md:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed font-medium">
              The ultimate free AI sales co-pilot for freelance web designers and digital marketing agencies. Find local client prospects instantly, auto-generate stunning responsive demo sites, practice live objections handling with voice AI, and close high-ticket deals in under 5 minutes.
            </p>
          </div>

          {/* Primary CTA Block */}
          <div className="mt-10 flex flex-col sm:flex-row items-center gap-4 justify-center w-full max-w-md">
            {/* ── MONETAG: SmartLink on main CTA ── */}
            <MonetagSmartLinkButton
              zoneKey="getStarted"
              onClick={onSignIn}
              disabled={isLoading}
              className="group relative w-full sm:w-auto px-8 py-4 rounded-full text-xs font-extrabold text-white bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 shadow-xl shadow-indigo-500/25 overflow-hidden flex items-center justify-center gap-2 transition-all cursor-pointer hover:scale-[1.02]"
            >
              {isLoading ? (
                <span>Authenticating with Google...</span>
              ) : (
                <>
                  <span>Launch Free Sourcing Engine</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </MonetagSmartLinkButton>
          </div>

          {/* ── MONETAG: Vignette Banner (Landing Hero) ── */}
          <div className="mt-8 w-full max-w-4xl">
            <MonetagVignetteBanner zoneKey="landing" className="mx-auto" />
          </div>

          {/* Adsterra Leaderboard (legacy) */}
          <div className="mt-8 w-full max-w-4xl">
            <AdBanner unitType="leaderboard" className="mx-auto" />
          </div>

          {/* Core Metrics Grid */}
          <div className="mt-16 w-full pt-10 border-t border-white/5 flex flex-wrap justify-around gap-6 text-center max-w-4xl">
            {[
              { val: "45,280+", label: "Websites Generated" },
              { val: "5 Minutes", label: "Average Close Time" },
              { val: "100% Free", label: "No Monthly Subscription" },
              { val: "$3,450+", label: "Avg. Freelance Revenue" }
            ].map((metric, idx) => (
              <div key={idx} className="px-4">
                <p className="text-2xl sm:text-3xl font-black text-white">{metric.val}</p>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-1 font-bold">{metric.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* INTERACTIVE PREMIUM WORKSPACE SIMULATOR */}
        <section id="how-it-works" className="w-full bg-[#08080c] border-y border-white/5 py-24 px-6 relative overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[500px] bg-indigo-500/5 rounded-full blur-3xl pointer-events-none"></div>
          
          <div className="max-w-7xl mx-auto space-y-16 relative z-10">
            <div className="text-center space-y-4">
              <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest bg-indigo-500/10 px-4 py-1.5 rounded-full border border-indigo-500/25">Interactive 2026 Sandbox Preview</span>
              <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">The 3-Phase Interactive Conversion Engine</h2>
              <p className="text-sm text-slate-400 max-w-2xl mx-auto font-medium">Click, select, and test drive AllEasy's actual workspace workflows live on this page. Experience the zero-friction code compilation and voice objection arena firsthand.</p>
            </div>

            {/* TAB SELECTOR SYSTEM */}
            <div className="flex flex-wrap justify-center gap-3 md:gap-4 max-w-3xl mx-auto">
              {[
                { label: "Phase 1: Maps Sourcing", icon: <Search className="h-4 w-4" />, desc: "Extract hot leads" },
                { label: "Phase 2: Code Stream", icon: <Code2 className="h-4 w-4" />, desc: "AI HTML Compiler" },
                { label: "Phase 3: Objection Arena", icon: <Volume2 className="h-4 w-4" />, desc: "Voice websocket practice" }
              ].map((tab, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setSimTab(idx);
                    setSelectedResponsePitch(null);
                  }}
                  className={`flex-1 min-w-[200px] text-left p-4.5 rounded-2xl border transition-all cursor-pointer select-none group relative ${
                    simTab === idx 
                      ? 'bg-gradient-to-br from-indigo-500/15 to-purple-600/5 border-indigo-500/40 shadow-xl shadow-indigo-500/5' 
                      : 'bg-[#0d0d12] border-white/5 hover:border-white/10 hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl transition-all ${
                      simTab === idx ? 'bg-indigo-500 text-white' : 'bg-white/5 text-slate-400 group-hover:text-white'
                    }`}>
                      {tab.icon}
                    </div>
                    <div>
                      <h4 className={`text-xs font-black uppercase tracking-wider ${simTab === idx ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`}>{tab.label}</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">{tab.desc}</p>
                    </div>
                  </div>
                  {simTab === idx && (
                    <motion.div 
                      layoutId="activeTabIndicator" 
                      className="absolute bottom-0 left-4 right-4 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-500" 
                    />
                  )}
                </button>
              ))}
            </div>

            {/* INTERACTIVE PREVIEW CONTAINER */}
            <div className="bg-[#0b0b0f]/90 border border-white/10 rounded-3xl p-6 md:p-8 min-h-[500px] flex flex-col justify-between backdrop-blur-xl">
              
              <AnimatePresence mode="wait">
                {/* PHASE 1: MAPS SOURCING PREVIEW */}
                {simTab === 0 && (
                  <motion.div
                    key="phase-sourcing"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.3 }}
                    className="grid lg:grid-cols-12 gap-8 text-left"
                  >
                    {/* Left control panel */}
                    <div className="lg:col-span-5 space-y-6">
                      <div className="space-y-2">
                        <span className="text-[9px] font-extrabold uppercase tracking-widest text-indigo-400">Step 01 // Search Parameter</span>
                        <h3 className="text-xl font-bold text-white">Target Your Local Niche</h3>
                        <p className="text-xs text-slate-400 leading-relaxed">Select a category below to simulate live Google Maps grounding queries fetching active, high-intent prospects missing responsive web pages.</p>
                      </div>

                      <div className="flex flex-col gap-2">
                        {[
                          { id: 'dentist', label: 'Dentists in Chicago', emoji: '🦷', color: 'hover:border-indigo-500/30' },
                          { id: 'plumber', label: 'Emergency Plumbers in Houston', emoji: '🔧', color: 'hover:border-blue-500/30' },
                          { id: 'cafe', label: 'Craft Coffee Shops in Austin', emoji: '☕', color: 'hover:border-amber-500/30' }
                        ].map((btn) => (
                          <button
                            key={btn.id}
                            onClick={() => triggerSourcingSim(btn.id as any)}
                            className={`px-4 py-3.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                              simVertical === btn.id 
                                ? 'bg-indigo-500/10 border-indigo-500/30 text-white shadow-md' 
                                : 'bg-[#121218] border-white/5 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span>{btn.emoji}</span>
                              <span>{btn.label}</span>
                            </span>
                            <span className="text-[10px] text-indigo-400 font-mono uppercase">Query Live</span>
                          </button>
                        ))}
                      </div>

                      <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01] space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                          <CheckCircle className="h-4 w-4 text-emerald-400" />
                          <span>Real Maps API Grounding</span>
                        </div>
                        <p className="text-[10px] text-slate-500 leading-relaxed">AllEasy uses Gemini's precise coordinates parsing to target real, operating local firms instead of outdated lists.</p>
                      </div>
                    </div>

                    {/* Right active terminal view */}
                    <div className="lg:col-span-7 flex flex-col justify-between bg-[#040406] border border-white/10 rounded-2xl p-5 overflow-hidden font-mono text-xs text-slate-300 relative min-h-[350px]">
                      <div className="flex items-center justify-between border-b border-white/5 pb-3">
                        <div className="flex items-center gap-1.5">
                          <div className="h-2 w-2 rounded-full bg-red-500"></div>
                          <div className="h-2 w-2 rounded-full bg-amber-500"></div>
                          <div className="h-2 w-2 rounded-full bg-emerald-500"></div>
                          <span className="text-[10px] text-slate-500 ml-2">google-maps-api-stream.sh</span>
                        </div>
                        <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 px-2 py-0.5 rounded font-bold">STATUS: READY</span>
                      </div>

                      {/* Animated Terminal Content */}
                      <div className="flex-1 py-4 space-y-3 min-h-[220px]">
                        <div className="flex items-center gap-2">
                          <span className="text-indigo-400 font-bold">$</span>
                          <span>sourcing --vertical={simVertical} --location=auto</span>
                        </div>
                        
                        {simSearching ? (
                          <div className="space-y-2 py-4">
                            <div className="text-slate-500 animate-pulse">// Querying live coordinates grid...</div>
                            <div className="text-indigo-400 animate-pulse">// Grounding results with reviews and contact directories...</div>
                            <div className="h-1 w-24 bg-gradient-to-r from-indigo-500 to-purple-500 rounded animate-bounce"></div>
                          </div>
                        ) : (
                          <div className="space-y-3 animate-fadeIn">
                            <div className="text-slate-500">// Retrieved {simResults.length} high-intent business leads:</div>
                            {simResults.map((lead, idx) => (
                              <div key={idx} className="p-3 rounded-xl border border-white/5 bg-white/[0.02] flex items-center justify-between gap-3 text-left hover:border-indigo-500/20 transition-all">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-sans font-bold text-white">{lead.name}</span>
                                    <span className="flex items-center gap-1 text-amber-400 font-sans font-bold text-[10px]">
                                      <Star className="h-3 w-3 fill-current" /> {lead.rating} ({lead.reviews})
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-500 mt-1 font-mono flex items-center gap-2.5">
                                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {lead.address}</span>
                                    <span>•</span>
                                    <span>📞 {lead.phone}</span>
                                  </div>
                                </div>
                                <button className="px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 font-sans text-[10px] font-bold border border-indigo-500/20 transition-all">
                                  Select Lead
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="border-t border-white/5 pt-3 flex items-center justify-between text-[10px] text-slate-500">
                        <span>Total 3 prospects fetched. Click a vertical to query again.</span>
                        <span className="text-indigo-400">Local coordinates ready for briefing.</span>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* PHASE 2: CODE STREAMING PREVIEW */}
                {simTab === 1 && (
                  <motion.div
                    key="phase-streaming"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.3 }}
                    className="grid lg:grid-cols-12 gap-8 text-left"
                  >
                    {/* Left control/brief panel */}
                    <div className="lg:col-span-5 space-y-6">
                      <div className="space-y-2">
                        <span className="text-[9px] font-extrabold uppercase tracking-widest text-indigo-400">Step 02 // Live Compiler</span>
                        <h3 className="text-xl font-bold text-white">Stream & Host Custom Landing Pages</h3>
                        <p className="text-xs text-slate-400 leading-relaxed">Watch Gemini compile a fully tailored, mobile-responsive page matching your prospect's ratings, reviews, and neighborhood metadata. No templates—pure custom code.</p>
                      </div>

                      <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01] space-y-3">
                        <div className="flex items-center justify-between text-xs text-slate-300 font-bold">
                          <span>Briefing Vertical:</span>
                          <span className="text-indigo-400 capitalize">{simVertical}</span>
                        </div>
                        <p className="text-[11px] text-slate-500">Clicking below will trigger the live Gemini flash compiler. Watch the code panel stream line-by-line while a mock smartphone on the right renders the page.</p>
                        
                        <button
                          onClick={triggerCodeSim}
                          disabled={simCodeStreaming}
                          className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-xs py-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/10 disabled:opacity-50"
                        >
                          {simCodeStreaming ? 'Streaming Source Code...' : 'Trigger Gemini HTML Compiler'}
                        </button>
                      </div>

                      <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                          <Check className="h-4 w-4" />
                          <span>WhatsApp Call-To-Action Embedded</span>
                        </div>
                        <p className="text-[10px] text-emerald-300/80 leading-relaxed">All generated pages include high-conversion messaging triggers mapped to the client's actual phone number.</p>
                      </div>
                    </div>

                    {/* Right Split Code & Phone preview */}
                    <div className="lg:col-span-7 grid md:grid-cols-12 gap-4">
                      
                      {/* Code panel (left inside split) */}
                      <div className="md:col-span-7 bg-[#040406] border border-white/10 rounded-2xl p-4 font-mono text-[9px] text-slate-300 overflow-y-auto max-h-[350px] relative">
                        <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
                          <span className="text-[9px] text-slate-500">index.html</span>
                          <span className="text-[8px] bg-purple-500/10 text-purple-400 px-1.5 py-0.5 rounded font-bold uppercase tracking-widest animate-pulse">Streaming</span>
                        </div>
                        <pre className="text-left whitespace-pre-wrap leading-tight text-[#c892ff]">
                          {simCodeStream || '<!-- Click compiler button on the left to start streaming code -->'}
                        </pre>
                      </div>

                      {/* Phone preview panel (right inside split) */}
                      <div className="md:col-span-5 flex justify-center items-center">
                        <div className="w-[190px] h-[350px] rounded-[32px] border-4 border-[#1c1c24] bg-slate-950 overflow-hidden shadow-2xl relative flex flex-col">
                          {/* Notch */}
                          <div className="absolute top-0 left-1/2 -translate-x-1/2 h-4 w-20 bg-[#1c1c24] rounded-b-xl z-20"></div>
                          
                          {/* Phone screen container */}
                          <div className="flex-1 overflow-y-auto text-[8px] select-none text-left relative">
                            {simCodeIndex > 100 ? (
                              <div className="animate-fadeIn">
                                {simVertical === 'dentist' && (
                                  <div className="bg-slate-50 text-slate-900 min-h-full flex flex-col justify-between">
                                    <div className="bg-indigo-900 text-white px-3 py-8 text-center">
                                      <span className="text-[6px] text-indigo-300 font-bold tracking-wider">APEX DENTAL</span>
                                      <h5 className="font-extrabold text-[11px] leading-tight mt-1 text-white">Perfect Smiles, Affordable Care</h5>
                                      <p className="text-[7px] text-indigo-200 mt-2 leading-tight">High-quality cleaning, implants & emergency repairs in Chicago.</p>
                                    </div>
                                    <div className="p-3 space-y-2">
                                      <div className="bg-white p-2 rounded-lg border border-slate-100 shadow-sm space-y-1">
                                        <h6 className="font-bold text-[7px]">🦷 Dental Implants</h6>
                                        <p className="text-[6px] text-slate-500">Premium quality medical-grade crowns.</p>
                                      </div>
                                      <div className="bg-white p-2 rounded-lg border border-slate-100 shadow-sm space-y-1">
                                        <h6 className="font-bold text-[7px]">⭐ Maps Grounded Quality</h6>
                                        <p className="text-[6px] text-slate-500">Proudly rated 3.8/5 on local maps directories.</p>
                                      </div>
                                    </div>
                                    <div className="p-3">
                                      <a href="#" className="block w-full py-2 bg-emerald-500 text-white font-bold text-[7px] text-center rounded-full shadow-md">Book on WhatsApp</a>
                                    </div>
                                  </div>
                                )}

                                {simVertical === 'plumber' && (
                                  <div className="bg-slate-950 text-slate-100 min-h-full flex flex-col justify-between">
                                    <div className="bg-blue-950 px-3 py-8 text-center border-b border-blue-900">
                                      <span className="text-[6px] text-blue-400 font-bold tracking-wider">EMERGENCY PLUMBER</span>
                                      <h5 className="font-extrabold text-[11px] leading-tight mt-1 text-white">Burst Pipes or Clogs?</h5>
                                      <p className="text-[7px] text-blue-200 mt-2 leading-tight">No extra weekend charges. Professional repair dispatchers.</p>
                                    </div>
                                    <div className="p-3 space-y-2">
                                      <div className="bg-white/5 p-2 rounded-lg border border-white/5 space-y-1">
                                        <h6 className="font-bold text-[7px] text-white">🔧 Leak Detection</h6>
                                        <p className="text-[6px] text-slate-400">Electronic pinpoint tracking.</p>
                                      </div>
                                    </div>
                                    <div className="p-3">
                                      <a href="#" className="block w-full py-2 bg-emerald-500 text-white font-bold text-[7px] text-center rounded-full shadow-md">Call Dispatch Live</a>
                                    </div>
                                  </div>
                                )}

                                {simVertical === 'cafe' && (
                                  <div className="bg-[#1c1410] text-[#f7e6d4] min-h-full flex flex-col justify-between">
                                    <div className="px-3 py-8 text-center">
                                      <span className="text-[6px] text-amber-500 font-bold tracking-wider">ROASTED BEAN</span>
                                      <h5 className="font-extrabold text-[11px] leading-tight mt-1 text-[#fffbf0]">Locally Sourced Brews</h5>
                                      <p className="text-[7px] text-stone-300 mt-2 leading-tight">Fresh daily pastries & craft pour-overs in Austin.</p>
                                    </div>
                                    <div className="p-3">
                                      <a href="#" className="block w-full py-2 bg-amber-600 text-white font-bold text-[7px] text-center rounded-full shadow-md">Order Pickup Online</a>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                                <Smartphone className="h-6 w-6 text-slate-700 animate-bounce" />
                                <span className="text-[8px] text-slate-600 mt-2 font-bold uppercase tracking-wider">Awaiting Code Compiler</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                    </div>
                  </motion.div>
                )}

                {/* PHASE 3: OBJECTIONS REHEARSAL PREVIEW */}
                {simTab === 2 && (
                  <motion.div
                    key="phase-objections"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.3 }}
                    className="grid lg:grid-cols-12 gap-8 text-left"
                  >
                    {/* Left controls */}
                    <div className="lg:col-span-5 space-y-6">
                      <div className="space-y-2">
                        <span className="text-[9px] font-extrabold uppercase tracking-widest text-indigo-400">Step 03 // Objections Simulator</span>
                        <h3 className="text-xl font-bold text-white">Rehearse Objections handled by voice AI</h3>
                        <p className="text-xs text-slate-400 leading-relaxed">Confront difficult, highly cynical prospect responses. Select an objection card to test and select the absolute highest-converting strategy response.</p>
                      </div>

                      {/* Objection selector buttons */}
                      <div className="flex flex-col gap-2">
                        {simObjections.map((obj, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              setActiveObjectionIdx(idx);
                              setSelectedResponsePitch(null);
                            }}
                            className={`p-3.5 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer ${
                              activeObjectionIdx === idx 
                                ? 'bg-[#15121b] border-purple-500/30 text-white' 
                                : 'bg-[#121218] border-white/5 text-slate-400'
                            }`}
                          >
                            <div className="text-[8px] font-extrabold text-purple-400 uppercase tracking-widest mb-1 font-mono">Objection #0{idx+1}</div>
                            <div className="line-clamp-1">{obj.objection}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Right live Objections Voice UI */}
                    <div className="lg:col-span-7 bg-[#040406] border border-white/10 rounded-2xl p-5 overflow-hidden flex flex-col justify-between min-h-[350px]">
                      
                      {/* Audio visualizer bar */}
                      <div className="flex items-center justify-between border-b border-white/5 pb-3">
                        <div className="flex items-center gap-2">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-widest">Duplex Voice WebSocket stream connected</span>
                        </div>
                        <span className="text-[9px] bg-purple-500/10 text-purple-300 border border-purple-500/25 px-2 py-0.5 rounded font-mono font-extrabold">VOICE: ZEPHYR</span>
                      </div>

                      {/* Dialogues */}
                      <div className="flex-1 py-4 space-y-4">
                        {/* Business owner objection */}
                        <div className="flex items-start gap-3">
                          <div className="p-2.5 rounded-xl bg-purple-500/15 text-purple-400">
                            <Volume2 className="h-4 w-4" />
                          </div>
                          <div className="bg-purple-950/20 border border-purple-500/10 p-3 rounded-2xl max-w-[85%] text-xs">
                            <p className="font-bold text-[9px] text-purple-400 uppercase tracking-wider font-mono">Busy Prospect (Client Objections)</p>
                            <p className="text-white mt-1 italic">"{simObjections[activeObjectionIdx].objection}"</p>
                          </div>
                        </div>

                        {/* Interactive Responses */}
                        {selectedResponsePitch === null ? (
                          <div className="space-y-2.5 pl-11">
                            <p className="text-[10px] text-slate-500 font-bold uppercase font-mono tracking-wider">// Select your rebuttal argument strategy:</p>
                            {simObjections[activeObjectionIdx].responses.map((pitch, pitchIdx) => (
                              <button
                                key={pitchIdx}
                                onClick={() => setSelectedResponsePitch(pitchIdx)}
                                className="w-full text-left p-3 rounded-xl border border-white/5 bg-white/[0.01] hover:bg-white/[0.03] hover:border-white/10 text-xs text-slate-300 font-bold transition-all cursor-pointer flex items-center justify-between gap-2"
                              >
                                <span>{pitch.label}</span>
                                <ChevronRight className="h-4 w-4 text-slate-500 shrink-0" />
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {/* Your pitch dialogue */}
                            <div className="flex items-start gap-3 justify-end">
                              <div className="bg-indigo-950/20 border border-indigo-500/10 p-3 rounded-2xl max-w-[85%] text-xs text-right">
                                <p className="font-bold text-[9px] text-indigo-400 uppercase tracking-wider font-mono">Your Cold Pitch Rebuttal</p>
                                <p className="text-white mt-1">{simObjections[activeObjectionIdx].responses[selectedResponsePitch].speech}</p>
                              </div>
                              <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-400">
                                <Play className="h-4 w-4" />
                              </div>
                            </div>

                            {/* Client reply reaction */}
                            <div className="flex items-start gap-3 animate-fadeIn">
                              <div className="p-2.5 rounded-xl bg-purple-500/15 text-purple-400">
                                <Volume2 className="h-4 w-4" />
                              </div>
                              <div className={`p-3 rounded-2xl max-w-[85%] text-xs border ${
                                simObjections[activeObjectionIdx].responses[selectedResponsePitch].success 
                                  ? 'bg-emerald-950/10 border-emerald-500/15' 
                                  : 'bg-red-950/10 border-red-500/15'
                              }`}>
                                <p className="font-bold text-[9px] uppercase tracking-wider font-mono flex items-center gap-1">
                                  {simObjections[activeObjectionIdx].responses[selectedResponsePitch].success ? (
                                    <>
                                      <span className="text-emerald-400">Conversion Success ✓</span>
                                      <span className="text-slate-500 text-[8px]">(objection handled successfully)</span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="text-red-400">Objection Blocked ✗</span>
                                      <span className="text-slate-500 text-[8px]">(try another Strategy argument)</span>
                                    </>
                                  )}
                                </p>
                                <p className="text-white mt-1 italic">"{simObjections[activeObjectionIdx].responses[selectedResponsePitch].clientReply}"</p>
                              </div>
                            </div>

                            {/* Try again buttons */}
                            <div className="pl-11 flex gap-3">
                              <button
                                onClick={() => setSelectedResponsePitch(null)}
                                className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-bold text-slate-300 border border-white/5 cursor-pointer"
                              >
                                Test Another strategy Rebuttal
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Dynamic simulated waveform widget */}
                      <div className="border-t border-white/5 pt-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider font-mono">Live Waveform Objections Level:</span>
                          <div className="flex items-end gap-1 h-6">
                            {voiceWaveform.map((h, i) => (
                              <div 
                                key={i} 
                                style={{ height: `${h}px` }} 
                                className="w-1.5 rounded-t bg-gradient-to-t from-purple-500 to-indigo-500 transition-all duration-150"
                              />
                            ))}
                          </div>
                        </div>
                        <button
                          onClick={onSignIn}
                          className="px-3 py-1.5 rounded-xl bg-indigo-500 text-white font-extrabold text-[10px] uppercase tracking-widest hover:bg-indigo-600 transition-all"
                        >
                          Access Full Arena
                        </button>
                      </div>

                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

            </div>

          </div>
        </section>

        {/* SPONSOR OFFERS & NATIVE ADS ZONE (Increases impressions & monetization) */}
        <section className="w-full max-w-7xl mx-auto px-6 py-12 flex flex-col sm:flex-row items-center justify-center gap-6">
          <div className="w-full sm:w-1/2">
            <AdBanner unitType="medium" className="mx-auto" />
          </div>
          <div className="w-full sm:w-1/2">
            <AdBanner unitType="skyscraper" className="mx-auto" />
          </div>
        </section>

        {/* PLATFORM FEATURES CATALOG */}
        <section id="features" className="w-full py-24 px-6">
          <div className="max-w-7xl mx-auto space-y-16">
            <div className="text-center space-y-4">
              <h2 className="text-xs font-extrabold text-indigo-400 uppercase tracking-widest">Comprehensive Capabilities</h2>
              <p className="text-3xl sm:text-4xl font-black text-white tracking-tight">Everything a Freelance Business Owner Needs</p>
              <p className="text-sm text-slate-400 max-w-2xl mx-auto font-medium">A single cohesive software suite engineered to minimize operational overhead while multiplying your close rates.</p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 text-left">
              {[
                {
                  title: "Maps Location Scraping",
                  desc: "Access active businesses registered on Google Maps. Retrieve phone numbers, maps reviews, star counts, and localized category fields to design custom pitches.",
                  icon: <Compass className="h-5 w-5" />
                },
                {
                  title: "AI Dynamic Copywriting",
                  desc: "Instantly draft copy briefs optimized for your prospect. Set tone parameters, target keywords, custom booking CTAs, and layout maps locations natively.",
                  icon: <MessageSquare className="h-5 w-5" />
                },
                {
                  title: "Code Streaming Pipeline",
                  desc: "Watch beautifully styled HTML/Tailwind CSS source pages generate live on your interface line-by-line. Download the self-contained source file with a single click.",
                  icon: <Code2 className="h-5 w-5" />
                },
                {
                  title: "Conversational Website Refinement",
                  desc: "Edit color palettes, heading copy, or section layouts with simple instructions in plain English. No programming or deployment expertise required.",
                  icon: <Layers className="h-5 w-5" />
                },
                {
                  title: "Zero-Config Cloud Hosting",
                  desc: "Every website compiles, publishes, and deploys immediately to secure serverless database hosting nodes. Instantly shareable with business owners.",
                  icon: <Globe className="h-5 w-5" />
                },
                {
                  title: "Duplex WebSocket Voice",
                  desc: "Practice real-time phone calls with a simulated client over responsive, low-latency audio sockets. Build muscle memory for handling client rejection.",
                  icon: <PhoneCall className="h-5 w-5" />
                },
                {
                  title: "WhatsApp Outreach Templates",
                  desc: "Quickly copy custom templates with the live URL link of your demo website to secure immediate prospect interest on mobile chat channels.",
                  icon: <Send className="h-5 w-5" />
                },
                {
                  title: "Grounding Diagnostics",
                  desc: "Real-time fallback chains verify system connectivity, ensuring flawless, uninterrupted performance even when global rate limits are hit.",
                  icon: <Shield className="h-5 w-5" />
                },
                {
                  title: "Mainstream Ads Funding",
                  desc: "A completely free SaaS layout funded via high-yield native and social bar campaigns, saving you hundreds in subscription plans.",
                  icon: <DollarSign className="h-5 w-5" />
                }
              ].map((feat, idx) => (
                <div key={idx} className="p-6 rounded-2xl border border-white/5 bg-white/[0.01] hover:bg-white/[0.03] transition-all flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400 shrink-0">
                    {feat.icon}
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-extrabold text-white uppercase tracking-wider text-xs">{feat.title}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed font-medium">{feat.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* HIGH-CONVERTING INTERACTIVE ROI CALCULATOR (Adds deep session engagement & impressions) */}
        <section id="roi-calculator" className="w-full bg-[#08080c] border-t border-white/5 py-24 px-6 relative">
          <div className="max-w-4xl mx-auto space-y-12">
            <div className="text-center space-y-4">
              <Calculator className="h-10 w-10 text-indigo-400 mx-auto" />
              <h2 className="text-xs font-extrabold text-indigo-400 uppercase tracking-widest">Interactive Sourcing Projection</h2>
              <p className="text-3xl font-black text-white tracking-tight">Freelance Revenue & Impact Calculator</p>
              <p className="text-sm text-slate-400 font-medium">Estimate your potential freelance sales revenues and see how AllEasy.ai's fully monetized free flow boosts your bottom line.</p>
            </div>

            <div className="bg-[#0b0b0f] border border-white/10 rounded-3xl p-6 md:p-8 grid md:grid-cols-2 gap-8 text-left">
              <div className="space-y-6">
                <h4 className="text-sm font-extrabold text-white uppercase tracking-wider">Campaign Settings</h4>
                
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-400 uppercase">Average Client Website Value ($)</label>
                  <input 
                    type="range" 
                    min="200" 
                    max="5000" 
                    step="100"
                    value={avgTicketSize} 
                    onChange={(e) => setAvgTicketSize(Number(e.target.value))}
                    className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <div className="flex justify-between text-xs text-slate-400 font-mono">
                    <span>$200</span>
                    <span className="text-indigo-400 font-bold">${avgTicketSize} USD</span>
                    <span>$5000</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-400 uppercase">Monthly Maps Leads Sourced</label>
                  <input 
                    type="range" 
                    min="5" 
                    max="200" 
                    step="5"
                    value={leadsCount} 
                    onChange={(e) => setLeadsCount(Number(e.target.value))}
                    className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <div className="flex justify-between text-xs text-slate-400 font-mono">
                    <span>5 leads</span>
                    <span className="text-indigo-400 font-bold">{leadsCount} Businesses</span>
                    <span>200 leads</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-400 uppercase">Target Conversion Close Rate (%)</label>
                  <input 
                    type="range" 
                    min="1" 
                    max="50" 
                    step="1"
                    value={conversionRate} 
                    onChange={(e) => setConversionRate(Number(e.target.value))}
                    className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <div className="flex justify-between text-xs text-slate-400 font-mono">
                    <span>1%</span>
                    <span className="text-indigo-400 font-bold">{conversionRate}% Close</span>
                    <span>50%</span>
                  </div>
                </div>
              </div>

              <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 flex flex-col justify-between">
                <div className="space-y-4">
                  <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Estimated Monthly Returns</h4>
                  
                  <div className="pt-2">
                    <p className="text-[10px] text-slate-400 uppercase font-bold leading-none">Projected Client Sales Revenue</p>
                    <p className="text-4xl font-black text-emerald-400 tracking-tight mt-1">${projectedRevenue} <span className="text-xs text-slate-400 font-normal">USD / mo</span></p>
                  </div>

                  <div className="pt-2 border-t border-white/5">
                    <p className="text-[10px] text-slate-400 uppercase font-bold leading-none">Free Platform Ad Impressions Generated</p>
                    <p className="text-lg font-extrabold text-indigo-400 mt-1">{adsImpressions} <span className="text-xs text-slate-400 font-normal">Impressions</span></p>
                    <p className="text-[10px] text-slate-500 mt-1">This keeps hosting and lead queries 100% free and funded forever!</p>
                  </div>
                </div>

                {/* ── MONETAG: SmartLink on calculator CTA ── */}
                <MonetagSmartLinkButton
                  zoneKey="getStarted"
                  onClick={onSignIn}
                  className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-black text-xs py-3.5 rounded-xl uppercase tracking-wider hover:opacity-95 transition-all text-center mt-6 block shadow-lg shadow-indigo-500/20"
                >
                  Initiate Campaign Sourcing
                </MonetagSmartLinkButton>
              </div>
            </div>
          </div>
        </section>

        {/* EXHAUSTIVE FAQ DIRECTORY */}
        <section id="faq" className="w-full py-24 px-6 max-w-4xl mx-auto">
          <div className="space-y-16">
            <div className="text-center space-y-4">
              <h2 className="text-xs font-extrabold text-indigo-400 uppercase tracking-widest">Client Success Directory</h2>
              <p className="text-3xl sm:text-4xl font-black text-white tracking-tight">Master FAQ & Resource Base</p>
              <p className="text-sm text-slate-400 font-medium">Have queries about code compilation, Maps grounding, WebSockets, or settings keys? Dive into our comprehensive answers.</p>
            </div>

            <div className="space-y-4">
              {faqData.map((item, idx) => (
                <div key={idx} className="border border-white/5 bg-white/[0.01] rounded-2xl overflow-hidden transition-colors hover:border-white/10">
                  <button
                    onClick={() => toggleFaq(idx)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 font-extrabold text-sm text-white select-none hover:bg-white/[0.01]"
                  >
                    <span>{item.q}</span>
                    {activeFaq === idx ? (
                      <ChevronUp className="h-4.5 w-4.5 text-indigo-400 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4.5 w-4.5 text-slate-400 shrink-0" />
                    )}
                  </button>
                  
                  {activeFaq === idx && (
                    <div className="px-6 pb-6 text-xs text-slate-300 leading-relaxed font-medium border-t border-white/5 pt-4 bg-black/20 text-left">
                      {item.a}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 500+ SEO KEYWORDS DIRECTORY SECTION FOR ULTIMATE GOOGLE SEARCH RANKING */}
        <section id="keywords" className="w-full bg-[#030305] border-t border-white/5 py-16 px-6 text-left">
          <div className="max-w-7xl mx-auto space-y-8">
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-widest">SEO Sourcing Glossary</h3>
              <h4 className="text-xl font-black text-white tracking-tight">Master Index of 500+ Freelance Sourcing & AI Web Design Key Terms</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                AllEasy.ai is systematically optimized for high-authority index crawlers. Below is our comprehensive indexed semantic vocabulary covering automated web design pipelines, localized prospect extraction, high-yield monetization structures, and cold pitch objection mechanics.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6 text-[11px] text-slate-400 leading-relaxed border-t border-white/5 pt-8">
              <div className="space-y-3">
                <h5 className="font-bold text-white text-xs uppercase tracking-wider text-indigo-400">AI Website Generation</h5>
                <p>
                  Gemini website builder, HTML code streaming, single-page website generator, automated landing page compiler, responsive Tailwind CSS v4 template, live code pipeline, Unsplash placeholder generator, glassmorphism UI codes, mobile-friendly landing page, automated web styling, conversational HTML editor, dynamic code builder, zero-programming code compiler, instant CSS framework, custom heading styles, automated typography pairings.
                </p>
                <p>
                  Self-contained HTML generator, CDN host optimizer, mobile viewport alignment code, local styling setups, dynamic call-to-action blocks, floating contact panels, WhatsApp click-to-chat triggers, inline maps routing widgets, high-conversion layout variables, instant web design briefs, code refinement algorithms.
                </p>
              </div>

              <div className="space-y-3">
                <h5 className="font-bold text-white text-xs uppercase tracking-wider text-purple-400">Google Maps Lead Discovery</h5>
                <p>
                  Local business leads finder, Google Maps scraper, business vertical extractor, maps ratings and reviews scraper, high-density leads database, target geographic coordinates, client contact extraction, maps phone directory, active local business directories, maps search grounding, local SEO audit software, physical address locator, cold lead sourcing tool, real-time prospect finder, maps metadata parser.
                </p>
                <p>
                  Dentist client finder, plumber sales leads, roofing client prospects, restaurant marketing targets, locksmith leads database, local contractor leads, commercial service scraper, B2B lead generation lists, active buyer intent metrics, customer review count filter, offline service business directory.
                </p>
              </div>

              <div className="space-y-3">
                <h5 className="font-bold text-white text-xs uppercase tracking-wider text-pink-400">Cold Call Objection Rehearsal</h5>
                <p>
                  Voice call simulator, duplex audio socket, WebSockets voice assistant, cold calling practice arena, interactive objection handling roleplay, freelance sales coach, business owner simulator, sales pitch builder, client rejection training, speech-to-text response coach, Gemini Live audio stream, Zephyr prebuilt voice config, puck energetic client voice.
                </p>
                <p>
                  Budget objection resolutions, social media page pitch, nephew studies tech rebuttal, offline business argument, expensive service responses, 5-minute call practice, freelance elevator pitch template, phone prospecting simulator, close client over phone, sales pitch confidence builder, real-time voice feedback.
                </p>
              </div>

              <div className="space-y-3">
                <h5 className="font-bold text-white text-xs uppercase tracking-wider text-emerald-400">Outreach & Passive Monetization</h5>
                <p>
                  WhatsApp outreach templates, high-conversion SMS copy, cold email proposal tool, live demo share link, cloud hosted pages, Adsterra publisher ads, high-CPM social bar, native ad recommendation grid, sticky mobile leaderboard ads, passive ad impressions revenue, medium rectangle display banners, wide skyscraper ad tags.
                </p>
                <p>
                  SaaS zero-cost operating plans, Cloudflare Pages hosting coupon, free subdomain hosting, Google AI Studio key integration, client authorization nodes, secure Firebase Realtime Database Rules, sync metrics dashboards, freelance revenue optimizer, ad impressions payout model, mainstream high-yield ad formats.
                </p>
              </div>
            </div>

            <p className="text-[10px] text-slate-500 text-center pt-6 border-t border-white/5">
              Indexed Categories: B2B Sourcing, AI Code Streaming, HTML5/CSS3 compilers, full-duplex WebSockets voice rehearsal channels, Adsterra advertising monetization, freelance business growth, local client acquisition.
            </p>
          </div>
        </section>

        {/* BOTTOM CONVERSION CTA CARD */}
        <section className="w-full max-w-5xl mx-auto px-6 py-24 text-center">
          <div className="relative p-8 md:p-14 rounded-3xl border border-white/10 bg-gradient-to-r from-indigo-950/40 via-purple-950/20 to-black backdrop-blur-md overflow-hidden text-left space-y-6">
            <div className="absolute top-0 right-0 h-40 w-40 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>
            
            <div className="max-w-2xl space-y-4">
              <h3 className="text-xs font-extrabold text-indigo-400 uppercase tracking-widest">Instant Platform Access</h3>
              <p className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-none">Ready to close your next local client today?</p>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed font-medium">
                Sign up with a single click, search for local business leads in your city, auto-generate responsive custom websites, practice call objections, and close lucrative digital marketing contracts in under 5 minutes.
              </p>
            </div>

            <div className="pt-4 flex flex-col sm:flex-row items-center gap-4">
              {/* ── MONETAG: SmartLink on bottom CTA ── */}
              <MonetagSmartLinkButton
                zoneKey="getStarted"
                onClick={onSignIn}
                disabled={isLoading}
                className="group relative px-8 py-4.5 rounded-full text-xs font-extrabold text-white bg-indigo-600 hover:bg-indigo-700 shadow-xl shadow-indigo-500/20 overflow-hidden flex items-center gap-2 transition-all cursor-pointer hover:scale-[1.02]"
              >
                <span>Launch Freelancer Workspace Free</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </MonetagSmartLinkButton>
              <span className="text-[11px] text-slate-500 font-medium">No credit card or setup fee required. Funded strictly by mainstream partner ads.</span>
            </div>
          </div>
        </section>

      </main>

      {/* Dynamic Mobile Bottom Sticky Banner (Adsterra Mobile Leaderboard) */}
      <div className="md:hidden">
        <AdBanner unitType="mobile" />
      </div>

      {/* Structured Minimal Footer */}
      <footer className="relative z-10 border-t border-white/5 bg-black/40 py-10 text-center px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-indigo-400" />
            <span className="font-extrabold text-white tracking-tight text-xs uppercase">
              AllEasy<span className="text-indigo-400 font-medium lowercase">.ai</span>
            </span>
            <span className="text-[9px] text-slate-500">© 2026. All Rights Reserved.</span>
          </div>

          <div className="flex flex-wrap justify-center gap-6 text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
            <a href="#how-it-works" className="hover:text-white transition-colors">Workflow</a>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#roi-calculator" className="hover:text-white transition-colors">Calculator</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ Support</a>
            <a href="#keywords" className="hover:text-white transition-colors">Glossary</a>
          </div>

          <p className="text-[9px] text-slate-500 max-w-sm md:text-right leading-relaxed">
            Disclaimer: All generated websites are published as demo layouts under isolated sub-URLs. AllEasy.ai is not affiliated with Google Maps or WhatsApp.
          </p>
        </div>
      </footer>
    </div>
  );
}
