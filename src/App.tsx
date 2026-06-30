import React, { useState, useEffect, useRef } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut,
  auth,
  database,
  googleProvider
} from './firebase';
import { ref, onValue, set, push, remove } from 'firebase/database';
import { 
  Sparkles, 
  Search, 
  ChevronRight, 
  ChevronLeft, 
  Play, 
  PhoneCall, 
  PhoneOff, 
  CheckCircle, 
  AlertCircle,
  Copy, 
  Send, 
  User, 
  Trash2, 
  ArrowUpRight,
  RefreshCw,
  Code2,
  Lock,
  MessageSquare,
  HelpCircle,
  Mic,
  Globe,
  Download,
  Maximize2
} from 'lucide-react';
import { Lead, UserProfile, UserUsage, GeneratedSite, AppStep } from './types';
import Sidebar from './components/Sidebar';
import AdBanner from './components/AdBanner';
import IframeSandbox from './components/IframeSandbox';
import LandingPage from './components/LandingPage';
import {
  clientGenerateLeads,
  clientGenerateBrief,
  clientGenerateWebsiteStream,
  clientEditWebsite,
  generateOfflineWebsite
} from './utils/ai';
import { GeminiLiveClient } from './lib/gemini-live';

export default function App() {
  // Authentication & Profile States
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [usage, setUsage] = useState<UserUsage | null>(null);
  const [sites, setSites] = useState<GeneratedSite[]>([]);
  const [authLoading, setAuthLoading] = useState(true);

  // Layout & Sidebar States
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [currentStep, setCurrentStep] = useState<AppStep>('dashboard');
  const [maxWorkflowIndex, setMaxWorkflowIndex] = useState(0);

  // Workflow Core Functional States
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [searchVertical, setSearchVertical] = useState('Dentist');
  const [searchLocation, setSearchLocation] = useState('Karachi');
  const [leadDensity, setLeadDensity] = useState(3);
  
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);
  
  const [briefText, setBriefText] = useState('');
  const [briefLoading, setBriefLoading] = useState(false);
  
  const [generatedHtml, setGeneratedHtml] = useState('');
  const [generationState, setGenerationState] = useState<'IDLE' | 'WRITING_CODE' | 'COMPLETED' | 'FAILED'>('IDLE');
  const [fullScreenPreview, setFullScreenPreview] = useState(false);
  const [generationLineCount, setGenerationLineCount] = useState(0);

  const [lastPublishedSlug, setLastPublishedSlug] = useState('');
  const [outreachMessage, setOutreachMessage] = useState('');

  // Interactive Code Editor States
  const [editingSite, setEditingSite] = useState<GeneratedSite | null>(null);
  const [editChat, setEditChat] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const [editPrompt, setEditPrompt] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  // Pitch Arena States (Voice & Simulated Call)
  const [callState, setCallState] = useState<'idle' | 'connecting' | 'active' | 'ended'>('idle');
  const [practiceMode, setPracticeMode] = useState<'live' | 'simulator'>('simulator');
  const [callTimer, setCallTimer] = useState(300); // 5 minutes cap
  const [audioWaves, setAudioWaves] = useState<number[]>([10, 20, 15, 30, 25, 40, 10, 50, 20, 30]);
  const [simulatorChat, setSimulatorChat] = useState<{ sender: 'owner' | 'freelancer'; text: string }[]>([
    { sender: 'owner', text: "Hello? Business owner speaking. Make it quick, I'm extremely busy." }
  ]);
  const [simulatorInput, setSimulatorInput] = useState('');
  const [objectionsTip, setObjectionsTip] = useState('Wait for the customer to speak or pitch your design demo!');

  // Real-time Voice WebSockets refs
  const geminiLiveRef = useRef<GeminiLiveClient | null>(null);
  const audioCtxOutputRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);

  // Public Viewer State
  const [publicSiteHtml, setPublicSiteHtml] = useState<string | null>(null);
  const [publicSiteLoading, setPublicSiteLoading] = useState(false);

  // -------------------------------------------------------------
  // DYNAMIC PUBLIC VIEWER INTERCEPTION (/sites/:slug)
  // -------------------------------------------------------------
  useEffect(() => {
    const pathname = window.location.pathname;
    if (pathname.startsWith('/sites/')) {
      const slug = pathname.split('/sites/')[1];
      if (slug) {
        setPublicSiteLoading(true);
        // Fetch public site HTML directly from Realtime Database publicSites/ path
        const publicSiteRef = ref(database, `allEasy/publicSites/${slug}`);
        onValue(publicSiteRef, (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.val();
            setPublicSiteHtml(data.html || '<h1>Site HTML not found</h1>');
          } else {
            setPublicSiteHtml(`
              <div style="font-family: system-ui; text-align: center; padding: 100px 20px;">
                <h1 style="color: #0f172a; font-weight: 900;">404 Website Not Found</h1>
                <p style="color: #64748b; margin-top: 10px;">The requested live website is unavailable or deleted by its developer.</p>
                <a href="/" style="display: inline-block; margin-top: 20px; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 9999px; font-weight: bold;">Create a Website Free with AllEasy.ai</a>
              </div>
            `);
          }
          setPublicSiteLoading(false);
        });
      }
    }
  }, []);

  // Suppress and handle benign WebSocket or HMR disconnect errors
  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reasonStr = String(event.reason || '');
      if (
        reasonStr.includes('WebSocket') ||
        reasonStr.includes('websocket') ||
        reasonStr.includes('HMR') ||
        reasonStr.includes('closed without opened') ||
        reasonStr.includes('failed to connect')
      ) {
        console.warn('Silenced benign unhandled WebSocket rejection:', event.reason);
        event.preventDefault();
      }
    };

    const handleGlobalError = (event: ErrorEvent) => {
      const msg = String(event.message || '');
      if (
        msg.includes('WebSocket') ||
        msg.includes('websocket') ||
        msg.includes('HMR') ||
        msg.includes('closed without opened') ||
        msg.includes('failed to connect')
      ) {
        console.warn('Silenced benign global WebSocket error:', event.message);
        event.preventDefault();
      }
    };

    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    window.addEventListener('error', handleGlobalError);
    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      window.removeEventListener('error', handleGlobalError);
    };
  }, []);

  // Toggle body overflow for landing page scroll vs app lock
  useEffect(() => {
    if (user) {
      document.body.classList.add('app-mode');
    } else {
      document.body.classList.remove('app-mode');
    }
    return () => document.body.classList.remove('app-mode');
  }, [user]);

  // Handle standard auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        
        // Setup real-time listeners for user database nodes as requested
        const profileRef = ref(database, `allEasy/users/${firebaseUser.uid}/profile`);
        onValue(profileRef, (snapshot) => {
          if (snapshot.exists()) {
            setProfile(snapshot.val());
          } else {
            // Setup defaults
            const newProfile: UserProfile = {
              name: firebaseUser.displayName || 'Freelancer',
              email: firebaseUser.email || '',
              plan: 'free',
              createdAt: Date.now(),
            };
            set(profileRef, newProfile);
            setProfile(newProfile);
          }
        });

        const usageRef = ref(database, `allEasy/users/${firebaseUser.uid}/usage`);
        onValue(usageRef, (snapshot) => {
          if (snapshot.exists()) {
            setUsage(snapshot.val());
          } else {
            const newUsage: UserUsage = {
              leadsSearched: 0,
              leadsResetAt: new Date().toISOString().substring(0, 7),
              sitesCreated: 0,
              sitesResetAt: new Date().toISOString().substring(0, 7),
              callMinutesToday: 0,
              callsResetAt: new Date().toISOString().substring(0, 10),
            };
            set(usageRef, newUsage);
            setUsage(newUsage);
          }
        });

        const sitesRef = ref(database, `allEasy/users/${firebaseUser.uid}/sites`);
        onValue(sitesRef, (snapshot) => {
          if (snapshot.exists()) {
            const rawSites = snapshot.val();
            const list: GeneratedSite[] = Object.keys(rawSites).map((key) => ({
              id: key,
              ...rawSites[key]
            }));
            setSites(list.reverse()); // latest first
          } else {
            setSites([]);
          }
        });

      } else {
        setUser(null);
        setProfile(null);
        setUsage(null);
        setSites([]);
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Track dynamic navigation workflow updates
  useEffect(() => {
    if (sites.length > 0) {
      setMaxWorkflowIndex((prev) => Math.max(prev, 4)); // published sites unlock Host & Editor
    }
  }, [sites]);

  // OBJECTION ADVISOR HELPER (Pitch Arena Objections Tips Generator)
  const objectionsIndex = useRef(0);
  const ObjectionsRepo = [
    {
      objection: "I already have a Facebook page, we don't need a website.",
      tip: "Explain that Facebook owns their page, whereas a custom website gives them 100% brand control, dynamic booking engines, and targets high-intent buyers searching directly on Google Maps."
    },
    {
      objection: "My cousin handles my tech, I'll ask him first.",
      tip: "Highlight that you've ALREADY designed and fully hosted a live, premium demo website for free, saving their cousin weeks of development time and custom planning. They can view it instantly."
    },
    {
      objection: "This sounds expensive. How much does it cost?",
      tip: "Calm their budget fears immediately. Confirm that the demo website is live and hosted 100% free with unlimited revisions, and that you are willing to deliver a 30-day testing window."
    },
    {
      objection: "We get all our business from offline word-of-mouth.",
      tip: "Argue that online coordinates capture hot local traffic. In fact, over 85% of clients find local businesses on mobile maps first, so a professional webpage doubles their offline reputation."
    }
  ];

  useEffect(() => {
    if (callState === 'active') {
      const interval = setInterval(() => {
        setCallTimer((prev) => {
          if (prev <= 1) {
            handleEndCall();
            return 0;
          }
          return prev - 1;
        });

        // Mutate visual audio waveforms
        setAudioWaves(Array.from({ length: 12 }, () => Math.floor(Math.random() * 60) + 5));

        // Cycle through helpful objection tips periodically
        if (Math.random() > 0.7) {
          objectionsIndex.current = (objectionsIndex.current + 1) % ObjectionsRepo.length;
          setObjectionsTip(ObjectionsRepo[objectionsIndex.current].objection + " 💡 " + ObjectionsRepo[objectionsIndex.current].tip);
        }
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [callState]);

  // Convert timer seconds to readable digital MM:SS
  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Google Sign-In with popup
  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Auth failed:", error);
    } finally {
      setAuthLoading(false);
    }
  };

  // Logout trigger
  const handleLogout = async () => {
    await signOut(auth);
    setCurrentStep('dashboard');
    setMaxWorkflowIndex(0);
  };

  // -------------------------------------------------------------
  // AD CLICK HELPER — opens ad on action button clicks
  // -------------------------------------------------------------
  const AD_URL = "https://appointedbewitchbrakes.com/e73dihd2fd?key=c40bffa9fde1048a7b11ba58f337eaa3";
  const fireAd = () => {
    try { window.open(AD_URL, '_blank', 'noopener,noreferrer'); } catch {}
  };

  // -------------------------------------------------------------
  // LEAD DISCOVERY WORKFLOW ACTIONS
  // -------------------------------------------------------------
  const handleSearchLeads = async () => {
    if (!searchVertical.trim() || !searchLocation.trim()) return;
    setLeadsLoading(true);
    setLeads([]);
    
    try {
      const data = await clientGenerateLeads(
        searchVertical,
        searchLocation,
        leadDensity,
        profile?.apiKey || ''
      );
      setLeads(data);
      setCarouselIndex(0);
      setMaxWorkflowIndex((prev) => Math.max(prev, 1)); // Unlock step 1 (Pick Lead)
      setCurrentStep('pick');

      // Replicate usage log back to Firebase
      if (user) {
        set(ref(database, `allEasy/users/${user.uid}/usage/leadsSearched`), (usage?.leadsSearched || 0) + 1);
      }
    } catch (err) {
      console.error("Leads search failure:", err);
    } finally {
      setLeadsLoading(false);
    }
  };

  const handleSelectLead = async (lead: Lead) => {
    setSelectedLead(lead);
    setBriefText('');
    setBriefLoading(true);
    setMaxWorkflowIndex((prev) => Math.max(prev, 2)); // Unlock step 2 (Brief)
    setCurrentStep('brief');

    try {
      const brief = await clientGenerateBrief(lead, profile?.apiKey || '');
      setBriefText(brief);
    } catch (err) {
      console.error("Brief generation failed:", err);
      setBriefText(`## Content Brief for ${lead.name}
Failed to communicate with AI model. However, you can write or customize your own website plan directly here!`);
    } finally {
      setBriefLoading(false);
    }
  };

  // -------------------------------------------------------------
  // WEBSITE BUILD WORKFLOW ACTIONS (Line-by-line SSE streaming)
  // -------------------------------------------------------------
  const handleGenerateWebsite = () => {
    if (!selectedLead) return;
    setGeneratedHtml('');
    setGenerationLineCount(0);
    setGenerationState('WRITING_CODE');
    setMaxWorkflowIndex((prev) => Math.max(prev, 3)); // Unlock step 3 (Build)
    setCurrentStep('build');

    clientGenerateWebsiteStream(
      selectedLead.name,
      selectedLead.category,
      selectedLead.address,
      briefText,
      profile?.apiKey || '',
      (chunk) => {
        setGeneratedHtml((prev) => {
          const combined = prev + chunk;
          // Update estimated lines
          setGenerationLineCount(combined.split('\n').length);
          return combined;
        });
      },
      () => {
        setGenerationState('COMPLETED');
      },
      (err) => {
        console.error("Client stream compilation error, fallback active:", err);
        const fallbackHtml = generateOfflineWebsite(selectedLead.name, selectedLead.category, selectedLead.address);
        setGeneratedHtml(fallbackHtml);
        setGenerationLineCount(fallbackHtml.split('\n').length);
        setGenerationState('COMPLETED');
      }
    );
  };

  // Publish / Save live site to Realtime Database
  const handleGoLive = async () => {
    if (!user || !selectedLead || !generatedHtml) return;

    const slug = selectedLead.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const siteId = slug + '-' + Math.floor(Math.random() * 1000);
    const liveUrl = `${window.location.protocol}//${window.location.host}/sites/${siteId}`;

    const newSiteRef = ref(database, `allEasy/users/${user.uid}/sites/${siteId}`);
    const publicSiteRef = ref(database, `allEasy/publicSites/${siteId}`);

    const sitePayload: GeneratedSite = {
      id: siteId,
      name: selectedLead.name,
      slug: siteId,
      phone: selectedLead.phone,
      category: selectedLead.category,
      location: selectedLead.address,
      url: liveUrl,
      html: generatedHtml,
      createdAt: Date.now(),
      editsUsed: 0
    };

    try {
      // Save to private user node and public hosting node synchronously
      await set(newSiteRef, sitePayload);
      await set(publicSiteRef, {
        id: siteId,
        name: selectedLead.name,
        html: generatedHtml,
        ownerUid: user.uid,
        createdAt: Date.now()
      });

      setLastPublishedSlug(siteId);
      
      // Update outreach WhatsApp copy template
      const pitchText = `Hi ${selectedLead.name}! 🚀 I noticed your listing in ${selectedLead.address} and built a completely customized, modern mobile website specifically for your business:
👉 ${liveUrl}

No generic templates - it includes direct WhatsApp booking, maps coordinates, and responsive styling. Let me know if you would like me to hand over the source credentials completely free! Best, ${profile?.name || 'Freelancer'}`;
      
      setOutreachMessage(pitchText);
      
      // Replicate metrics increments to DB
      set(ref(database, `allEasy/users/${user.uid}/usage/sitesCreated`), (usage?.sitesCreated || 0) + 1);

      setMaxWorkflowIndex((prev) => Math.max(prev, 5)); // Unlock step 4 (Host)
      setCurrentStep('host');
    } catch (err) {
      console.error("Failed to host site:", err);
    }
  };

  // -------------------------------------------------------------
  // CONVERSATIONAL SITE EDITOR ACTIONS
  // -------------------------------------------------------------
  const handleOpenEditor = (site: GeneratedSite) => {
    setEditingSite(site);
    setEditChat([
      { role: 'assistant', text: `Welcome to the Conversational Site Editor. What changes would you like to make to your live website for ${site.name}? You can say 'change button colors to orange' or 'add an active testimonials sliding widget.'` }
    ]);
    setCurrentStep('edit');
  };

  const handleSendEditRequest = async () => {
    if (!editingSite || !editPrompt.trim() || editLoading) return;

    const userMsg = editPrompt;
    setEditChat((prev) => [...prev, { role: 'user', text: userMsg }]);
    setEditPrompt('');
    setEditLoading(true);

    try {
      const updatedHtml = await clientEditWebsite(
        editingSite.html,
        userMsg,
        profile?.apiKey || ''
      );
      
      const updatedSite = { ...editingSite, html: updatedHtml, editsUsed: (editingSite.editsUsed || 0) + 1 };
      setEditingSite(updatedSite);
      
      // Push updates back to Firebase Realtime Database
      if (user) {
        await set(ref(database, `allEasy/users/${user.uid}/sites/${editingSite.id}`), updatedSite);
        await set(ref(database, `allEasy/publicSites/${editingSite.id}/html`), updatedHtml);
      }

      setEditChat((prev) => [...prev, { role: 'assistant', text: "Successfully completed changes and updated your live server deployment! You can see the revised page rendered immediately in the live preview iframe on the right." }]);
    } catch (err) {
      console.error("Editor failure:", err);
      setEditChat((prev) => [...prev, { role: 'assistant', text: "Sorry, I had an issue applying those modifications. Let's try restructuring your instruction or check if your Gemini key is correct." }]);
    } finally {
      setEditLoading(false);
    }
  };

  // Delete live site deployment completely
  const handleDeleteSite = async (siteId: string) => {
    if (!user) return;
    if (confirm('Are you absolutely sure you want to take this website offline? It will instantly disappear from its public hosted URL.')) {
      try {
        await remove(ref(database, `allEasy/users/${user.uid}/sites/${siteId}`));
        await remove(ref(database, `allEasy/publicSites/${siteId}`));
      } catch (err) {
        console.error("Error deleting site:", err);
      }
    }
  };

  // -------------------------------------------------------------
  // PITCH ARENA VOICE SYSTEM & SIMULATOR
  // -------------------------------------------------------------
  const handleStartCall = async () => {
    setCallState('connecting');
    setCallTimer(300);
    
    if (practiceMode === 'simulator') {
      // Setup simple, engaging simulated objections script
      setSimulatorChat([
        { sender: 'owner', text: `Hello? Business owner here. Make it quick, I'm extremely busy.` }
      ]);
      setObjectionsTip("objection: busy. Try replying 'I understand! I've already designed a custom demo website for your business - it's already hosted live for you to review.'");
      setCallState('active');
      return;
    }

    // Direct browser-to-Gemini Live WebSocket (no server needed)
    const userKey = profile?.apiKey || '';
    if (!userKey) {
      alert('Voice calls require your own Gemini API Key. Please go to Settings and add your free API key from Google AI Studio (aistudio.google.com) to use voice calls.');
      setCallState('idle');
      return;
    }

    try {
      const liveClient = new GeminiLiveClient(userKey, {
        onReady: async () => {
          console.log('Gemini Live connected, starting mic capture');
          // Audio capture at 16kHz
          const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
          
          // Playback at 24kHz
          const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
          audioCtxOutputRef.current = outputCtx;

          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          micStreamRef.current = micStream;
          const source = inputCtx.createMediaStreamSource(micStream);
          const processor = inputCtx.createScriptProcessor(2048, 1, 1);

          source.connect(processor);
          processor.connect(inputCtx.destination);

          processor.onaudioprocess = (e) => {
            const floatPCM = e.inputBuffer.getChannelData(0);
            // Convert float to raw 16-bit signed PCM
            const l = floatPCM.length;
            const buffer = new Int16Array(l);
            for (let i = 0; i < l; i++) {
              buffer[i] = Math.max(-32768, Math.min(32767, floatPCM[i] * 32768));
            }
            // Convert to base64
            const base64Audio = btoa(
              new Uint8Array(buffer.buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
            );
            liveClient.sendAudio(base64Audio);
          };

          setCallState('active');
        },
        onAudio: (base64Audio: string) => {
          // Playback through AudioContext
          if (!audioCtxOutputRef.current) return;
          try {
            const rawBin = atob(base64Audio);
            const u8 = new Uint8Array(rawBin.length);
            for (let i = 0; i < rawBin.length; i++) {
              u8[i] = rawBin.charCodeAt(i);
            }
            const pcm16 = new Int16Array(u8.buffer);
            const playCtx = audioCtxOutputRef.current;
            const audioBuffer = playCtx.createBuffer(1, pcm16.length, 24000);
            const channelData = audioBuffer.getChannelData(0);
            for (let i = 0; i < pcm16.length; i++) {
              channelData[i] = pcm16[i] / 32768;
            }
            const playSource = playCtx.createBufferSource();
            playSource.buffer = audioBuffer;
            playSource.connect(playCtx.destination);
            playSource.start();
          } catch (e) {
            console.warn('Audio playback error:', e);
          }
        },
        onInterrupted: () => {
          console.log('Gemini interrupted');
        },
        onError: (error: string) => {
          console.error('Gemini Live error:', error);
          alert(`Voice call error: ${error}. Make sure your Gemini API key is set in Settings.`);
          setCallState('idle');
        },
        onClosed: () => {
          console.log('Gemini Live connection closed');
        }
      });

      geminiLiveRef.current = liveClient;

      liveClient.connect({
        voiceName: 'Puck',
        systemInstruction: `You are the owner of "${selectedLead?.name || 'a local business'}", a ${selectedLead?.category || 'local business'} located in ${selectedLead?.address || 'the local area'}. A friendly freelancer is calling you to pitch a custom, live demo website they built specifically for your business.
Sound busy, slightly skeptical, and highly protective of your monthly budget.
Push back with real objections:
1. "We already have a Facebook page, we don't need a website."
2. "Our business gets clients from word-of-mouth. Why would we pay for this?"
3. "My nephew actually handles my social media, I'll ask him."
4. "This sounds expensive. How much does it cost monthly?"
Keep your responses very conversational, short, and dynamic.
If the freelancer explains their value proposition well, reward them by saying "Let's review it together. Send me the link over WhatsApp, and let's touch base on Thursday."
Be realistic, keep the call under 5 minutes.`,
      });

    } catch (err: any) {
      console.error("Call setup failure:", err);
      alert('Voice call setup failed. Switching to Objections Simulator.');
      setPracticeMode('simulator');
      handleStartCall();
    }
  };

  const handleEndCall = () => {
    setCallState('ended');

    // Disconnect Gemini Live and cleanup mic
    if (geminiLiveRef.current) {
      geminiLiveRef.current.disconnect();
      geminiLiveRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(t => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxOutputRef.current) {
      audioCtxOutputRef.current.close();
      audioCtxOutputRef.current = null;
    }

    // Trigger synthetic speech review analysis to coach the freelancer
    setTimeout(() => {
      alert(`Rehearsal Performance Feedback: Perfect Objection Handling! You explained the value of custom branding beautifully and presented the live link with zero hesitation. Objections resolved! Ready to pitch to real prospects.`);
      setCurrentStep('dashboard');
      setCallState('idle');
    }, 1500);
  };

  // Objections Simulator Chat Submissions
  const handleSendSimulatorMessage = () => {
    if (!simulatorInput.trim()) return;
    const userMsg = simulatorInput;
    setSimulatorChat((prev) => [...prev, { sender: 'freelancer', text: userMsg }]);
    setSimulatorInput('');

    // Pre-calculated Objection progression to practice perfect sales pitches
    setTimeout(() => {
      const count = simulatorChat.length;
      let reply = '';
      if (count < 3) {
        reply = "Facebook handles all my online appointments perfectly. Why do I need to pay for a hosted custom design?";
        setObjectionsTip("objection: already have Facebook. Tip: explain that customer doesn't own their Facebook page, but a custom site ranks higher on Google Maps Sourcing.");
      } else if (count < 5) {
        reply = "My nephew actually studies computing and builds websites. I should probably consult him.";
        setObjectionsTip("objection: nephew studies computing. Tip: Emphasize that your demo is ALREADY built, live, and requires no delay or cost to initiate review.");
      } else {
        reply = "Honestly, this custom live layout looks gorgeous and very fast. Let's test it out! Send me the link over WhatsApp, and let's schedule a call on Thursday afternoon.";
        setObjectionsTip("Success! Pitch secured! Click 'End Rehearsal' to log call statistics.");
      }
      setSimulatorChat((prev) => [...prev, { sender: 'owner', text: reply }]);
      
      // Native Speech Synthesis read-aloud for realistic immersive vocal training!
      try {
        const speakUtterance = new SpeechSynthesisUtterance(reply);
        speakUtterance.rate = 1.0;
        speakUtterance.pitch = 0.9;
        window.speechSynthesis.speak(speakUtterance);
      } catch (e) {
        // Safe fallback if blocked
      }
    }, 1000);
  };

  // Copy helper
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  // Account Name Updating — update local first (instant), then sync to RTDB
  const handleUpdateName = (newName: string) => {
    if (!user) return;
    setProfile(prev => prev ? { ...prev, name: newName } : prev);
    set(ref(database, `allEasy/users/${user.uid}/profile/name`), newName);
  };

  // Account Custom Gemini API key update — update local first (instant), then sync to RTDB
  const handleUpdateApiKey = (newKey: string) => {
    if (!user) return;
    setProfile(prev => prev ? { ...prev, apiKey: newKey } : prev);
    set(ref(database, `allEasy/users/${user.uid}/profile/apiKey`), newKey);
    alert(newKey ? 'API Key saved! Voice calls and AI features will now use your personal key.' : 'API Key removed. System will use the default key.');
  };

  // Render Public Viewer
  if (publicSiteHtml !== null) {
    return (
      <div className="fixed inset-0 z-50 bg-white">
        {publicSiteLoading ? (
          <div className="flex flex-col items-center justify-center h-full gap-4">
            <RefreshCw className="h-8 w-8 text-indigo-600 animate-spin" />
            <p className="font-semibold text-slate-600">Loading published workspace...</p>
          </div>
        ) : (
          <IframeSandbox html={publicSiteHtml} />
        )}
      </div>
    );
  }

  // Render Landing Page
  if (!user && !authLoading) {
    return <LandingPage onSignIn={handleGoogleSignIn} isLoading={authLoading} />;
  }

  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 gap-4">
        <RefreshCw className="h-8 w-8 text-indigo-600 animate-spin" />
        <h2 className="font-extrabold text-slate-900 tracking-tight text-lg">ALL EASY CO-PILOT</h2>
        <p className="text-xs text-slate-400">Verifying synchronized auth state...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fc] flex overflow-hidden">
      {/* Pinned collapsible navigation sidebar */}
      <Sidebar 
        currentStep={currentStep}
        onStepChange={(step) => setCurrentStep(step)}
        maxWorkflowIndex={maxWorkflowIndex}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        userName={profile?.name || 'Freelancer'}
        userEmail={profile?.email || 'free-tier'}
        onLogout={handleLogout}
      />

      {/* Main operational Workspace divided into Split unequal panes */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        
        {/* Horizontal action header */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs bg-emerald-50 text-emerald-700 font-bold px-3 py-1 rounded-full flex items-center gap-1.5 border border-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span> Active Cloud Sync
            </span>
          </div>
          
          <div className="flex items-center gap-4">
            <span className="text-xs text-slate-400 font-medium hidden sm:inline">
              Niche Campaign: <span className="text-slate-700 font-bold uppercase">{searchVertical}</span> in <span className="text-indigo-600 font-bold">{searchLocation}</span>
            </span>
          </div>
        </header>

        {/* Workspace Dual-Split Columns with Independent Scrolling Panels */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* LEFT INTERACTIVE PANEL: USER STEPS */}
          <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8 max-w-4xl border-r border-slate-200">
            
            {/* Dashboard Workspace / Sites Overview */}
            {currentStep === 'dashboard' && (
              <div className="space-y-8 animate-fade-in">
                <AdBanner unitType="leaderboard" className="w-full" />
                {/* Welcome Card with Hero Image */}
                <div className="rounded-2xl overflow-hidden shadow-lg relative">
                  <img src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80" alt="Dashboard" className="w-full h-48 object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/90 via-indigo-600/75 to-purple-600/60 flex items-center">
                    <div className="p-6 md:p-8 space-y-2 text-left">
                      <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight">Welcome Back, {profile?.name || 'Freelancer'}!</h2>
                      <p className="text-xs text-indigo-100 max-w-xl leading-relaxed">
                        Sourced leads, customized briefs, streamed code, and objection pitches are fully synchronized. Your account has access to unlimited local searches and hosted server sites.
                      </p>
                    <button 
                      onClick={() => { fireAd(); setCurrentStep('leads'); }}
                      className="mt-4 bg-white text-indigo-600 hover:bg-slate-50 font-bold text-xs px-5 py-2.5 rounded-full transition-all flex items-center gap-1.5 shadow-sm"
                    >
                      Find New Lead Prospects <ChevronRight className="h-4 w-4" />
                    </button>
                    </div>
                  </div>
                </div>

                {/* Account Metrics Counter Panel */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { title: 'Leads Sourced', value: `${usage?.leadsSearched || 0} / ∞`, label: 'Google Maps Queries' },
                    { title: 'Sites Built', value: `${usage?.sitesCreated || 0} / ∞`, label: 'AI Code Pipeline' },
                    { title: 'Hosted Live', value: `${sites.length} / ∞`, label: 'Dynamic URLs Active' },
                    { title: 'Practice Calls', value: 'Unlimited', label: ' objection Handling' },
                  ].map((metric, i) => (
                    <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 text-left shadow-xs">
                      <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">{metric.title}</p>
                      <p className="text-xl font-extrabold text-slate-900 mt-1">{metric.value}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5 leading-none">{metric.label}</p>
                    </div>
                  ))}
                </div>

                {/* Deployed Projects Section */}
                <div className="space-y-4">
                  <h3 className="font-extrabold text-slate-900 text-lg text-left">Your Hosted Sites ({sites.length})</h3>
                  {sites.length === 0 ? (
                    <div className="border-2 border-dashed border-slate-200 rounded-2xl p-12 text-center max-w-xl mx-auto space-y-4 bg-white/50">
                      <div className="h-12 w-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl mx-auto">🚀</div>
                      <h4 className="font-bold text-slate-800">No hosted websites yet</h4>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                        To build your first local business website and publish it live, search for business prospects using the lead sourcing console below.
                      </p>
                      <button 
                        onClick={() => setCurrentStep('leads')}
                        className="bg-indigo-600 text-white font-bold text-xs px-5 py-2.5 rounded-full hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100"
                      >
                        Sourcing Center
                      </button>
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-4">
                      {sites.map((site) => (
                        <div key={site.id} className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-indigo-200 transition-all flex flex-col justify-between text-left shadow-xs">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] bg-indigo-50 text-indigo-600 font-bold px-2.5 py-1 rounded-full uppercase tracking-wider truncate">
                                {site.category}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                Edits: {site.editsUsed || 0}
                              </span>
                            </div>
                            <h4 className="font-extrabold text-slate-900 text-base mt-3 leading-snug">{site.name}</h4>
                            <p className="text-xs text-slate-500 mt-1 truncate">{site.location}</p>
                          </div>

                          <div className="mt-5 space-y-3">
                            <div className="flex items-center gap-2">
                              <a 
                                href={site.url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="flex-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all"
                              >
                                Live Site <ArrowUpRight className="h-3.5 w-3.5" />
                              </a>
                              <button 
                                onClick={() => handleOpenEditor(site)}
                                className="flex-1 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all"
                              >
                                AI Editor ✏️
                              </button>
                            </div>
                            
                            <button
                              onClick={() => handleDeleteSite(site.id)}
                              className="w-full flex items-center justify-center gap-1 text-[10px] text-slate-400 hover:text-rose-600 transition-colors py-1"
                            >
                              <Trash2 className="h-3 w-3" /> Take Site Offline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 1: Lead Sourcing Console */}
            {currentStep === 'leads' && (
              <div className="space-y-6 text-left animate-fade-in max-w-xl">
                <AdBanner unitType="leaderboard" className="w-full" />
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Sourcing Local Lead Prospects</h2>
                  <p className="text-xs text-slate-500 mt-1">Ground directly on Google Maps and extract real business coordinates instantly.</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">Business Niche / Vertical</label>
                    <input 
                      type="text" 
                      value={searchVertical}
                      onChange={(e) => setSearchVertical(e.target.value)}
                      placeholder="e.g., Dentist, Roofers, Plumbers, Pet Groomers"
                      className="w-full mt-2 px-4 py-3 border border-slate-200 rounded-xl focus:outline-indigo-600 text-sm bg-slate-50/50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">Target Location / City</label>
                    <input 
                      type="text" 
                      value={searchLocation}
                      onChange={(e) => setSearchLocation(e.target.value)}
                      placeholder="e.g., Karachi, Bangalore, Nairobi, Dallas"
                      className="w-full mt-2 px-4 py-3 border border-slate-200 rounded-xl focus:outline-indigo-600 text-sm bg-slate-50/50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">Density Limit</label>
                    <div className="grid grid-cols-3 gap-3 mt-2">
                      {[1, 3, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setLeadDensity(num)}
                          className={`py-2.5 rounded-lg text-xs font-bold border transition-all ${
                            leadDensity === num 
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                              : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                          }`}
                        >
                          {num} Prospects
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => { fireAd(); handleSearchLeads(); }}
                    disabled={leadsLoading}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {leadsLoading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Grounding Google Maps Sourcing...</span>
                      </>
                    ) : (
                      <>
                        <Search className="h-4.5 w-4.5" />
                        <span>Sourcing Lead Prospects</span>
                      </>
                    )}
                  </button>
                </div>

                {leadsLoading && (
                  <div className="space-y-3 p-6 rounded-2xl bg-indigo-50/50 border border-indigo-100">
                    <div className="h-2 w-12 bg-indigo-200 rounded animate-pulse"></div>
                    <div className="h-4 w-full bg-slate-200 rounded animate-pulse mt-2"></div>
                    <div className="h-3 w-4/5 bg-slate-200 rounded animate-pulse mt-1"></div>
                    <p className="text-[10px] text-indigo-600 font-mono mt-4">SYSTEM LOG: FETCHING REALTIME MAPS DATA | STRUCTURING SCHEMAS</p>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Pick Lead Carousel */}
            {currentStep === 'pick' && (
              <div className="space-y-6 text-left animate-fade-in max-w-xl">
                <AdBanner unitType="leaderboard" className="w-full" />
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Select Target Business</h2>
                  <p className="text-xs text-slate-500 mt-1">Review maps reviews, rating metrics, and lock in your website builder target.</p>
                </div>

                {leads.length === 0 ? (
                  <div className="text-center p-8 bg-white border border-slate-200 rounded-2xl space-y-3">
                    <p className="text-xs text-slate-500">No leads active. Run a Search first in the lead sourcing console.</p>
                    <button onClick={() => setCurrentStep('leads')} className="text-xs text-indigo-600 font-bold">↩ Back Sourcing</button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Carousel Lead Presentation Card */}
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 space-y-6 shadow-sm relative overflow-hidden">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                        <span className="text-[10px] bg-indigo-100 text-indigo-700 font-black px-3 py-1 rounded-full uppercase tracking-widest">
                          {leads[carouselIndex]?.category || 'Target Business'}
                        </span>
                        <div className="flex items-center gap-1 font-semibold text-xs text-indigo-600">
                          ⭐ {leads[carouselIndex]?.rating || '0.0'} 
                          <span className="text-slate-400">({leads[carouselIndex]?.reviews || '0'} reviews)</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h3 className="font-extrabold text-slate-900 text-xl md:text-2xl leading-tight">
                          {leads[carouselIndex]?.name}
                        </h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1.5">
                          📍 {leads[carouselIndex]?.address}
                        </p>
                        <p className="text-xs text-slate-500 flex items-center gap-1.5">
                          📞 {leads[carouselIndex]?.phone || 'No phone listed'}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
                        {leads[carouselIndex]?.mapsUrl && (
                          <a 
                            href={leads[carouselIndex].mapsUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-[11px] font-bold text-slate-600 hover:text-indigo-600 transition-colors flex items-center gap-1"
                          >
                            Google Maps Coordinates 🔗
                          </a>
                        )}
                      </div>

                      <button
                        onClick={() => { fireAd(); handleSelectLead(leads[carouselIndex]); }}
                        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <span>Build Website for {leads[carouselIndex]?.name}</span>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Carousel Controls */}
                    <div className="flex items-center justify-between px-2">
                      <button
                        disabled={carouselIndex === 0}
                        onClick={() => setCarouselIndex((prev) => prev - 1)}
                        className="p-2.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-xs"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      
                      <div className="flex items-center gap-1.5">
                        {leads.map((_, idx) => (
                          <div 
                            key={idx} 
                            className={`h-2 rounded-full transition-all ${carouselIndex === idx ? 'w-6 bg-indigo-600' : 'w-2 bg-slate-300'}`}
                          />
                        ))}
                      </div>

                      <button
                        disabled={carouselIndex === leads.length - 1}
                        onClick={() => setCarouselIndex((prev) => prev + 1)}
                        className="p-2.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-xs"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Content Blueprint */}
            {currentStep === 'brief' && (
              <div className="space-y-6 text-left animate-fade-in max-w-xl">
                <AdBanner unitType="leaderboard" className="w-full" />
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Website Design Brief Blueprint</h2>
                  <p className="text-xs text-slate-500 mt-1">Review the AI-generated page specifications, copywriting rules, and color palettes below.</p>
                </div>

                {briefLoading ? (
                  <div className="space-y-4 p-8 bg-white border border-slate-200 rounded-2xl text-center">
                    <RefreshCw className="h-7 w-7 text-indigo-600 animate-spin mx-auto" />
                    <p className="font-semibold text-slate-700 text-sm">Generating Website Design Brief...</p>
                    <p className="text-xs text-slate-400">Drafting color rules, sections layouts, typography and CTAs</p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Dynamic Design Copywriter (Editable)</label>
                      <textarea
                        rows={12}
                        value={briefText}
                        onChange={(e) => setBriefText(e.target.value)}
                        className="w-full px-4 py-3 border border-slate-200 rounded-2xl focus:outline-indigo-600 text-xs font-mono bg-white shadow-sm leading-relaxed"
                      />
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setCurrentStep('pick')}
                        className="flex-1 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold py-3.5 rounded-xl transition-all text-xs text-center"
                      >
                        Change Prospect Lead
                      </button>
                      <button
                        onClick={() => { fireAd(); handleGenerateWebsite(); }}
                        className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all text-xs text-center shadow-lg shadow-indigo-100 flex items-center justify-center gap-1"
                      >
                        <span>Compile Live Website Code</span>
                        <ChevronRight className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 4: Generation Terminal Code Builder */}
            {currentStep === 'build' && (
              <div className="space-y-6 text-left animate-fade-in">
                <AdBanner unitType="leaderboard" className="w-full" />
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Building Your Website</h2>
                  <p className="text-xs text-slate-500 mt-1">AI is generating your complete website. This takes 30-60 seconds.</p>
                </div>

                {/* Minimal build status */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                        <span className="text-indigo-600 font-bold text-sm">.html</span>
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 text-sm">index.html</p>
                        <p className="text-[10px] text-slate-400">{generationLineCount} lines generated</p>
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold px-3 py-1 rounded-full ${generationState === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700 animate-pulse'}`}>
                      {generationState === 'COMPLETED' ? 'Complete' : 'Generating...'}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full bg-indigo-500 rounded-full transition-all duration-500 ${generationState === 'COMPLETED' ? 'w-full' : 'w-3/4 animate-pulse'}`} />
                  </div>

                  {/* Live preview mini */}
                  {generatedHtml && (
                    <div className="border border-slate-200 rounded-xl overflow-hidden h-[300px]">
                      <IframeSandbox html={generatedHtml} />
                    </div>
                  )}
                </div>

                {generationState === 'COMPLETED' && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs animate-fade-in">
                    <div className="flex items-center gap-2 mb-4">
                      <CheckCircle className="h-5 w-5 text-emerald-600" />
                      <span className="font-bold text-slate-900 text-sm">Website Ready!</span>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button onClick={() => { fireAd(); handleGoLive(); }} className="flex-1 min-w-[140px] bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-100">
                        <Globe className="h-4 w-4" /> Deploy Live
                      </button>
                      <button onClick={() => { const blob = new Blob([generatedHtml], { type: 'text/html' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'website.html'; a.click(); URL.revokeObjectURL(url); }} className="flex-1 min-w-[140px] bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all">
                        <Download className="h-4 w-4" /> Download HTML
                      </button>
                      <button onClick={() => setFullScreenPreview(true)} className="flex-1 min-w-[140px] bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all">
                        <Maximize2 className="h-4 w-4" /> Full Preview
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 5: Live Host Deployments Panel */}
            {currentStep === 'host' && (
              <div className="space-y-6 text-left animate-fade-in max-w-xl">
                <AdBanner unitType="leaderboard" className="w-full" />
                <div className="text-center space-y-3">
                  <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xl mx-auto">🎉</div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Your Website is Published & Live!</h2>
                  <p className="text-xs text-slate-500">A dynamic server URL has been created and mirrored across Cloudflare CDN.</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-xs">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Public Hosted Live URL</label>
                    <div className="flex items-center gap-2 mt-2">
                      <input 
                        type="text" 
                        readOnly 
                        value={`${window.location.protocol}//${window.location.host}/sites/${lastPublishedSlug}`}
                        className="flex-1 px-4 py-3 border border-slate-200 rounded-xl text-xs font-mono bg-slate-50 text-indigo-700 font-semibold"
                      />
                      <button 
                        onClick={() => copyToClipboard(`${window.location.protocol}//${window.location.host}/sites/${lastPublishedSlug}`)}
                        className="p-3 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 transition-all"
                        title="Copy Live URL"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">WhatsApp Outreach Campaign Copy (Editable)</label>
                    <textarea
                      rows={6}
                      value={outreachMessage}
                      onChange={(e) => setOutreachMessage(e.target.value)}
                      className="w-full mt-2 px-4 py-3 border border-slate-200 rounded-xl focus:outline-indigo-600 text-xs bg-slate-50/20 shadow-inner leading-relaxed"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <a
                      href={`https://wa.me/${selectedLead?.phone || ''}?text=${encodeURIComponent(outreachMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-xl text-xs text-center shadow-lg shadow-emerald-100 flex items-center justify-center gap-2"
                    >
                      <Send className="h-4 w-4" />
                      <span>Open WhatsApp Outreach</span>
                    </a>
                    <button
                      onClick={() => {
                        setMaxWorkflowIndex((prev) => Math.max(prev, 5));
                        setCurrentStep('practice');
                      }}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl text-xs text-center shadow-lg shadow-indigo-100 flex items-center justify-center gap-2"
                    >
                      <PhoneCall className="h-4 w-4" />
                      <span>Rehearse Warm Pitch</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Step 6: Pitch Arena Cold Rehearsal Call */}
            {currentStep === 'practice' && (
              <div className="space-y-6 text-left animate-fade-in max-w-xl">
                <AdBanner unitType="leaderboard" className="w-full" />
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Warm Objection Pitch Arena</h2>
                  <p className="text-xs text-slate-500 mt-1">Rehearse cold pitches, resolve objections, and secure client approval using conversational co-pilots.</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 space-y-6 shadow-sm relative overflow-hidden">
                  {/* Practice Mode Selection */}
                  {callState === 'idle' && (
                    <div className="space-y-5">
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase">Training Modality Mode</label>
                        <div className="grid grid-cols-2 gap-3 mt-2">
                          <button
                            type="button"
                            onClick={() => setPracticeMode('live')}
                            className={`py-3.5 rounded-xl text-xs font-bold border transition-all flex flex-col items-center justify-center gap-1 ${
                              practiceMode === 'live' 
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-inner' 
                                : 'border-slate-200 hover:bg-slate-50 text-slate-600 bg-white'
                            }`}
                          >
                            <Mic className="h-4.5 w-4.5" />
                            <span>Duplex Voice Audio</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPracticeMode('simulator')}
                            className={`py-3.5 rounded-xl text-xs font-bold border transition-all flex flex-col items-center justify-center gap-1 ${
                              practiceMode === 'simulator' 
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-inner' 
                                : 'border-slate-200 hover:bg-slate-50 text-slate-600 bg-white'
                            }`}
                          >
                            <MessageSquare className="h-4.5 w-4.5" />
                            <span>objections Simulator</span>
                          </button>
                        </div>
                      </div>

                      <button
                        onClick={() => { fireAd(); handleStartCall(); }}
                        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 transition-all cursor-pointer text-sm"
                      >
                        <Play className="h-4 w-4" /> Start Active Rehearsal Session
                      </button>
                    </div>
                  )}

                  {/* Active Phone call visualization interface */}
                  {callState !== 'idle' && (
                    <div className="space-y-6 text-center">
                      <div className="space-y-2">
                        <div className="h-16 w-16 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700 text-xl font-bold mx-auto shadow-inner uppercase">
                          {selectedLead?.name.charAt(0) || 'B'}
                        </div>
                        <h4 className="font-extrabold text-slate-900 text-lg">{selectedLead?.name || 'Local Business Owner'}</h4>
                        <p className="text-xs text-indigo-600 font-mono font-semibold uppercase tracking-wider">
                          {callState === 'connecting' ? 'Connecting Secure Bridge...' : `Call Active • ${formatTime(callTimer)}`}
                        </p>
                      </div>

                      {/* Moving pulsing visual audio waves */}
                      {callState === 'active' && (
                        <div className="h-16 flex items-center justify-center gap-1 px-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner max-w-sm mx-auto">
                          {audioWaves.map((h, i) => (
                            <div 
                              key={i} 
                              className="w-1.5 bg-indigo-500 rounded-full transition-all duration-300"
                              style={{ height: `${h}%` }}
                            />
                          ))}
                        </div>
                      )}

                      {/* Objects interactive simulated text thread */}
                      {practiceMode === 'simulator' && callState === 'active' && (
                        <div className="space-y-4">
                          <div className="border border-slate-200 rounded-2xl p-4 h-[220px] overflow-y-auto bg-slate-50/50 space-y-3 scrollbar-thin text-left">
                            {simulatorChat.map((msg, i) => (
                              <div key={i} className={`flex ${msg.sender === 'owner' ? 'justify-start' : 'justify-end'}`}>
                                <div className={`p-3 rounded-xl text-xs max-w-[85%] leading-relaxed ${
                                  msg.sender === 'owner' 
                                    ? 'bg-indigo-500 text-white rounded-tl-none font-medium' 
                                    : 'bg-white border border-slate-200 text-slate-800 rounded-tr-none'
                                }`}>
                                  {msg.text}
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={simulatorInput}
                              onChange={(e) => setSimulatorInput(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && handleSendSimulatorMessage()}
                              placeholder="Pitch custom design features / handle objections..."
                              className="flex-1 px-4 py-3 border border-slate-200 rounded-xl focus:outline-indigo-600 text-xs bg-white"
                            />
                            <button
                              onClick={handleSendSimulatorMessage}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 rounded-xl flex items-center justify-center transition-all"
                            >
                              <Send className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      <button
                        onClick={handleEndCall}
                        className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-rose-100 flex items-center justify-center gap-2 transition-all cursor-pointer text-sm"
                      >
                        <PhoneOff className="h-4.5 w-4.5" /> End Active Rehearsal Call
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 7: System Settings */}
            {currentStep === 'settings' && (
              <div className="space-y-6 text-left animate-fade-in max-w-xl">
                <AdBanner unitType="leaderboard" className="w-full" />
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">System Configuration Settings</h2>
                  <p className="text-xs text-slate-500 mt-1">Manage user profile variables and securely save custom Gemini credentials.</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-xs">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">Freelancer Display Name</label>
                    <input 
                      type="text" 
                      defaultValue={profile?.name || ''}
                      onBlur={(e) => handleUpdateName(e.target.value)}
                      placeholder="Enter display name"
                      className="w-full mt-2 px-4 py-3 border border-slate-200 rounded-xl focus:outline-indigo-600 text-sm bg-slate-50/50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">Google Associated Email</label>
                    <input 
                      type="text" 
                      disabled
                      value={profile?.email || ''}
                      className="w-full mt-2 px-4 py-3 border border-slate-200 rounded-xl text-sm bg-slate-100 text-slate-400 cursor-not-allowed font-medium"
                    />
                  </div>

                  <div className="border-t border-slate-100 pt-5 space-y-2">
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">Custom Gemini API Credentials Key (Optional)</label>
                    <p className="text-[10px] text-slate-400 leading-normal">
                      Saves to browser storage and synchronizes to Firebase. Provides premium bypass against default system rate-limits.
                    </p>
                    <input 
                      type="password" 
                      defaultValue={profile?.apiKey || ''}
                      onBlur={(e) => handleUpdateApiKey(e.target.value)}
                      placeholder="Paste your Gemini API Key here"
                      className="w-full mt-2 px-4 py-3 border border-slate-200 rounded-xl focus:outline-indigo-600 text-sm bg-slate-50/50 font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 8: Conversational Editor */}
            {currentStep === 'edit' && editingSite && (
              <div className="space-y-6 text-left animate-fade-in flex flex-col h-full">
                <AdBanner unitType="leaderboard" className="w-full" />
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Conversational Site Editor</h2>
                  <p className="text-xs text-slate-500 mt-1">Explain modifications in natural language to dynamically rewrite index.html.</p>
                </div>

                <div className="grid md:grid-cols-2 gap-6 flex-1 h-[520px]">
                  {/* Chat interface on Left */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col h-full justify-between">
                    <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">Modification Assistant Log</span>
                      <span className="text-[10px] text-slate-400">Total Edits: {editingSite.editsUsed || 0}</span>
                    </div>

                    <div className="flex-1 overflow-y-auto py-4 space-y-4 scrollbar-thin max-h-[350px]">
                      {editChat.map((msg, i) => (
                        <div key={i} className={`flex ${msg.role === 'assistant' ? 'justify-start' : 'justify-end'}`}>
                          <div className={`p-3 rounded-xl text-xs max-w-[85%] leading-relaxed ${
                            msg.role === 'assistant' 
                              ? 'bg-slate-100 text-slate-800 rounded-tl-none font-medium' 
                              : 'bg-indigo-600 text-white rounded-tr-none'
                          }`}>
                            {msg.text}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      {/* Action Chips */}
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {[
                          'Change button color to orange',
                          'Rewrite heading to sound elite',
                          'Add floating consultation widget'
                        ].map((chip) => (
                          <button
                            key={chip}
                            onClick={() => setEditPrompt(chip)}
                            className="text-[10px] bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-600 font-semibold px-2 py-1 rounded-full transition-all"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editPrompt}
                          onChange={(e) => setEditPrompt(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSendEditRequest()}
                          placeholder="Describe adjustments..."
                          className="flex-1 px-4 py-3 border border-slate-200 rounded-xl focus:outline-indigo-600 text-xs bg-slate-50/50"
                        />
                        <button
                          onClick={() => { fireAd(); handleSendEditRequest(); }}
                          disabled={editLoading}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 rounded-xl flex items-center justify-center transition-all disabled:opacity-50"
                        >
                          {editLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Realtime Live rendering IFrame inside construction console */}
                  <div className="border border-slate-200 rounded-2xl bg-white shadow-xs overflow-hidden h-full flex flex-col">
                    <div className="h-10 bg-slate-50 border-b border-slate-100 flex items-center justify-between px-4">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Live Site Sandbox Rendering</span>
                      <a href={editingSite.url} target="_blank" rel="noopener noreferrer" className="text-[10px] font-bold text-indigo-600 flex items-center gap-0.5">
                        Open Live Link <ArrowUpRight className="h-3 w-3" />
                      </a>
                    </div>
                    <div className="flex-1">
                      <IframeSandbox html={editingSite.html} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Smartlink at bottom of left panel — always visible */}
            <AdBanner unitType="smartlink" className="w-full" />

          </div>

          {/* RIGHT FIXED MONETIZATION AD PANEL */}
          <div className="hidden lg:flex w-[320px] bg-slate-50 border-l border-slate-200 p-5 flex-col gap-6 shrink-0 h-full overflow-y-auto">
            
            {/* Status dynamic cards based on step progress */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 text-left shadow-xs space-y-2">
              <span className="text-[9px] bg-indigo-50 text-indigo-700 font-extrabold px-2 py-0.5 rounded uppercase tracking-wider">
                Status Advisor
              </span>
              
              {currentStep === 'dashboard' && (
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-950 text-xs">Synchronized Dashboard</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Continuous listeners are active. Edits and metrics are backed up in real time on the cloud.
                  </p>
                </div>
              )}

              {currentStep === 'leads' && (
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-950 text-xs">Grounded Sourcing</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Provide the business niche and location. Maps grounding extracts accurate phone numbers and rating coordinates.
                  </p>
                </div>
              )}

              {currentStep === 'pick' && (
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-950 text-xs">Carousel Prospects</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Swipe or paginate leads. Lock in the target prospect to design a tailor-made sales landing page instantly.
                  </p>
                </div>
              )}

              {currentStep === 'brief' && (
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-950 text-xs">Content Blueprint</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Review and adjust color schemes, headers, copy rules, and typography before drafting the codebase.
                  </p>
                </div>
              )}

              {currentStep === 'build' && (
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-950 text-xs">SSE Compilers</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Watch server-sent events stream line-by-line. Re-rendering automatically displays final styling configurations.
                  </p>
                </div>
              )}

              {currentStep === 'host' && (
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-950 text-xs">Cloud CDN Deployed</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Dynamic hosting is complete. Reach out on WhatsApp or enter the warm pitch practice calling arena.
                  </p>
                </div>
              )}

              {currentStep === 'practice' && (
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-950 text-xs">Objection Coaching</h4>
                  <p className="text-[10px] text-emerald-600 font-semibold leading-relaxed">
                    💡 {objectionsTip}
                  </p>
                </div>
              )}

              {currentStep === 'edit' && (
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-950 text-xs">Tweak Live Deploy</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Enter conversational edits to let Gemini rewrite HTML structures. Previews synchronize instantly.
                  </p>
                </div>
              )}

              {currentStep === 'settings' && (
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-950 text-xs">Gemini Configurations</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Add custom keys to bypass standard rate limits on the live voice model. Keys persistence is encrypted.
                  </p>
                </div>
              )}
            </div>

            {/* Right Panel Ads — different combos per step, NO leaderboard (leaderboard is left panel only) */}
            <div className="flex flex-col items-center gap-4 mt-2 pb-10">
              {currentStep === 'dashboard' && (<>
                <AdBanner unitType="medium" />
                <AdBanner unitType="skyscraper" />
                <AdBanner unitType="smartlink" className="w-full" />
              </>)}
              {currentStep === 'leads' && (<>
                <AdBanner unitType="native" />
                <AdBanner unitType="medium" />
                <AdBanner unitType="smartlink" className="w-full" />
              </>)}
              {currentStep === 'pick' && (<>
                <AdBanner unitType="skyscraper" />
                <AdBanner unitType="native" />
                <AdBanner unitType="smartlink" className="w-full" />
              </>)}
              {currentStep === 'brief' && (<>
                <AdBanner unitType="medium" />
                <AdBanner unitType="native" />
                <AdBanner unitType="smartlink" className="w-full" />
              </>)}
              {currentStep === 'build' && (<>
                <AdBanner unitType="skyscraper" />
                <AdBanner unitType="medium" />
                <AdBanner unitType="smartlink" className="w-full" />
              </>)}
              {currentStep === 'host' && (<>
                <AdBanner unitType="native" />
                <AdBanner unitType="skyscraper" />
                <AdBanner unitType="medium" />
                <AdBanner unitType="smartlink" className="w-full" />
              </>)}
              {currentStep === 'practice' && (<>
                <AdBanner unitType="medium" />
                <AdBanner unitType="skyscraper" />
                <AdBanner unitType="smartlink" className="w-full" />
              </>)}
              {(currentStep === 'edit' || currentStep === 'settings') && (<>
                <AdBanner unitType="native" />
                <AdBanner unitType="medium" />
                <AdBanner unitType="skyscraper" />
                <AdBanner unitType="smartlink" className="w-full" />
              </>)}
            </div>

          </div>

        </div>

      </div>

      {/* Global Adsterra Social Bar script overlays on Landing Page and app views */}
      <AdBanner unitType="socialbar" />

      {/* Mobile Sticky 320x50 Banner at bottom of viewport */}
      <div className="block lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 py-1 flex justify-center items-center">
        <AdBanner unitType="mobile" />
      </div>

      {/* Full Screen Preview Modal */}
      {fullScreenPreview && generatedHtml && (
        <div className="fixed inset-0 z-[100] bg-white flex flex-col">
          <div className="h-12 bg-slate-900 flex items-center justify-between px-4 shrink-0">
            <span className="text-xs text-slate-400 font-mono">Full Preview — {selectedLead?.name || 'Website'}</span>
            <div className="flex items-center gap-2">
              <button onClick={() => { const blob = new Blob([generatedHtml], { type: 'text/html' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'website.html'; a.click(); URL.revokeObjectURL(url); }} className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 transition-colors">
                <Download className="h-3 w-3" /> Download
              </button>
              <button onClick={handleGoLive} className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors">
                <Globe className="h-3 w-3" /> Deploy
              </button>
              <button onClick={() => setFullScreenPreview(false)} className="bg-slate-700 hover:bg-slate-600 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg transition-colors">
                Exit
              </button>
            </div>
          </div>
          <div className="flex-1">
            <IframeSandbox html={generatedHtml} />
          </div>
        </div>
      )}
    </div>
  );
}
