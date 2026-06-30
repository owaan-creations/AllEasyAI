import { useState, useEffect, useRef } from "react";
import { Phone, PhoneOff, Mic, MicOff, Volume2, VolumeX, RefreshCw, AlertCircle, Sparkles, MessageCircle, Play } from "lucide-react";
import { generateWithFallback } from "../lib/gemini-client";
import { Lead, CallMessage } from "../types";

interface ColdCallPracticeProps {
  apiKey: string;
  selectedLead: Lead | null;
  onSetNotifier: (notifier: (info: any) => void) => void;
}

// Support standard SpeechRecognition across multiple browsers
const SpeechRecognition =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

export default function ColdCallPractice({ apiKey, selectedLead, onSetNotifier }: ColdCallPracticeProps) {
  const [callActive, setCallActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [callStatus, setCallStatus] = useState<"idle" | "dialing" | "connected" | "ended">("idle");
  const [callTime, setCallTime] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [transcript, setTranscript] = useState<CallMessage[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [isAiResponding, setIsAiResponding] = useState(false);
  const [engineTracker, setEngineTracker] = useState("");

  // Text-input fallback state (for when SpeechRecognition is blocked/unsupported)
  const [textInput, setTextInput] = useState("");
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);

  // Audio effects
  const dialRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<any>(null);
  const isAiSpeakingRef = useRef(false);

  useEffect(() => {
    if (SpeechRecognition) {
      setRecognitionSupported(true);
    }
  }, []);

  // Timer effect
  useEffect(() => {
    if (callStatus === "connected") {
      timerRef.current = setInterval(() => {
        setCallTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      setCallTime(0);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [callStatus]);

  // Handle Speech Recognition startup
  const startListening = () => {
    if (!recognitionSupported || isMuted || isAiResponding || isAiSpeakingRef.current) return;

    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }

      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        if (text && text.trim()) {
          handleUserUtterance(text);
        }
      };

      rec.onerror = (e: any) => {
        console.warn("Speech recognition error:", e);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
        // If call is still active and AI is not speaking/responding, auto-restart listen
        if (callStatus === "connected" && !isAiResponding && !isAiSpeakingRef.current && !isMuted) {
          // Add a tiny delay to prevent looping on click
          setTimeout(() => {
            if (callStatus === "connected" && !isAiResponding && !isAiSpeakingRef.current && !isMuted) {
              rec.start();
            }
          }, 600);
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (e) {
      console.error("Failed to start speech recognition:", e);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  };

  const playTTS = (text: string, onEndCallback?: () => void) => {
    if (!isSpeakerOn) {
      if (onEndCallback) onEndCallback();
      return;
    }

    // Cancel active synthesis
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    
    // Attempt to pick a natural-sounding local voice matching a business owner
    const voices = window.speechSynthesis.getVoices();
    // Prefer male voices for roleplay, or fall back to any english voice
    const chosenVoice = voices.find(v => v.lang.startsWith("en") && v.name.toLowerCase().includes("male")) || 
                        voices.find(v => v.lang.startsWith("en") && v.name.toLowerCase().includes("google")) ||
                        voices.find(v => v.lang.startsWith("en"));
    
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }
    
    utterance.rate = 1.0;
    utterance.pitch = 0.9; // slightly lower pitch for realism

    utterance.onstart = () => {
      isAiSpeakingRef.current = true;
      stopListening();
    };

    utterance.onend = () => {
      isAiSpeakingRef.current = false;
      if (onEndCallback) onEndCallback();
      // Resume listening
      if (callStatus === "connected" && !isMuted) {
        startListening();
      }
    };

    utterance.onerror = (e) => {
      console.error("TTS error:", e);
      isAiSpeakingRef.current = false;
      if (onEndCallback) onEndCallback();
      if (callStatus === "connected" && !isMuted) {
        startListening();
      }
    };

    window.speechSynthesis.speak(utterance);
  };

  const handleStartCall = async () => {
    if (!selectedLead) return;
    if (!apiKey) {
      setErrorMsg("Please enter and save your Gemini API Key first.");
      return;
    }

    setErrorMsg("");
    setTranscript([]);
    setCallStatus("dialing");
    setIsConnecting(true);

    // Initial greeting simulation
    setTimeout(async () => {
      setCallStatus("connected");
      setIsConnecting(false);

      const introGreeting = `Hello, this is Alex at ${selectedLead.name}. Who's calling?`;
      const welcomeMsg: CallMessage = {
        sender: "lead",
        text: introGreeting,
        timestamp: new Date().toLocaleTimeString()
      };
      setTranscript([welcomeMsg]);

      // Speak greeting
      playTTS(introGreeting, () => {
        // Start listening hands-free
        startListening();
      });
    }, 2500); // 2.5s dialing simulator
  };

  const handleEndCall = () => {
    stopListening();
    window.speechSynthesis.cancel();
    setCallStatus("ended");
    setCallTime(0);
    setIsListening(false);
  };

  const handleUserUtterance = async (userText: string) => {
    if (!selectedLead || isAiResponding) return;

    // Add user message to transcript
    const userMsg: CallMessage = {
      sender: "user",
      text: userText,
      timestamp: new Date().toLocaleTimeString()
    };
    setTranscript((prev) => [...prev, userMsg]);

    setIsAiResponding(true);
    setEngineTracker("");

    const notifyCallback = (info: any) => {
      if (info.status === "success") {
        setEngineTracker(info.activeModel);
      }
    };
    onSetNotifier(notifyCallback);

    try {
      // Build the full context for roleplay
      const chatHistory = transcript
        .map((m) => `${m.sender === "user" ? "Developer" : "Lead (You)"}: ${m.text}`)
        .join("\n");

      const roleplayPrompt = `
      You are roleplaying as Alex, the busy, practical, slightly skeptical owner of "${selectedLead.name}" in "${selectedLead.location}".
      Your business has a rating of ${selectedLead.rating || "N/A"}.
      
      CONTEXT:
      You have received an unexpected cold call from a freelance web developer. You do not currently have a professional website. 
      You are busy with jobs, so you have zero patience for sales pitches that waste your time. However, if they actually built a live, ready-to-go, beautifully responsive website for you and can explain how it gets you customers, you will be curious.
      
      ROLEPLAY GUIDELINES:
      1. Stay strictly in character as Alex. Speak briefly (1-3 sentences maximum).
      2. Speak naturally, conversationally, and slightly informally (e.g. "Yeah", "What's this about?", "Listen, I'm kind of busy here").
      3. Do NOT speak as an AI assistant.
      4. If the developer explains they already built a custom page and can send a WhatsApp link for you to look at, ask realistic follow-ups like "What's it look like?", "How much is this gonna cost me?", or "How'd you get my number?".

      CHAT HISTORY:
      ${chatHistory}
      Developer's latest call input: "${userText}"

      Reply directly in character as Alex:
      `;

      const response = await generateWithFallback(
        apiKey,
        roleplayPrompt,
        {
          systemInstruction: `You are Alex, the busy roofing/local business owner. You speak in a natural, authentic voice, with brief, realistic sentence structures. Avoid bullet points, lists, or overly formal phrases.`
        },
        notifyCallback
      );

      if (response.error) {
        throw new Error(response.error);
      }

      const aiReply = response.text || "Sorry, didn't catch that. What was it?";

      const leadMsg: CallMessage = {
        sender: "lead",
        text: aiReply,
        timestamp: new Date().toLocaleTimeString()
      };
      setTranscript((prev) => [...prev, leadMsg]);

      setIsAiResponding(false);
      playTTS(aiReply);

    } catch (err: any) {
      setErrorMsg("Call connection lost: " + (err?.message || String(err)));
      setIsAiResponding(false);
    }
  };

  const handleSendTextPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isAiResponding) return;

    const val = textInput.trim();
    setTextInput("");
    handleUserUtterance(val);
  };

  const toggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
      startListening();
    } else {
      setIsMuted(true);
      stopListening();
    }
  };

  const toggleSpeaker = () => {
    if (isSpeakerOn) {
      setIsSpeakerOn(false);
      window.speechSynthesis.cancel();
    } else {
      setIsSpeakerOn(true);
    }
  };

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  if (!selectedLead) {
    return (
      <div id="cold-call-empty" className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-8 text-center text-slate-500">
        <Phone size={40} className="mx-auto text-slate-600 mb-3" />
        <p className="text-sm font-medium">Step 5: Practice Cold Call</p>
        <p className="text-xs mt-1 text-slate-600">Please select a lead in Step 1 to unlock the Cold Call simulator.</p>
      </div>
    );
  }

  return (
    <div id="cold-call-panel" className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
        <Phone size={80} className="text-emerald-400" />
      </div>

      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <div>
          <h2 id="cold-call-title" className="text-xl font-semibold text-white flex items-center gap-2">
            <Phone className="text-emerald-400 animate-pulse" size={20} />
            Step 5: Realtime Cold Call Simulator (0 Config)
          </h2>
          <p className="text-slate-400 text-xs mt-0.5">
            Roleplay your pitch. Gemini plays the role of the busy business owner, responding dynamically to your voice in real time.
          </p>
        </div>
        {engineTracker && (
          <span className="text-[10px] font-mono bg-slate-800 border border-slate-700 text-slate-300 px-2 py-1 rounded">
            Engine: {engineTracker}
          </span>
        )}
      </div>

      {errorMsg && (
        <div id="cold-call-error" className="mb-6 flex items-start gap-2.5 bg-rose-950/30 border border-rose-900/50 text-rose-300 p-4 rounded-xl text-xs">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block mb-0.5">Connection Error:</span>
            {errorMsg}
          </div>
        </div>
      )}

      {/* Call UI Screen */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Immersive Telephone Viewport */}
        <div id="telephone-viewport" className="lg:col-span-5 bg-slate-950 border border-slate-850 rounded-2xl p-6 flex flex-col justify-between items-center text-center relative overflow-hidden min-h-[420px] shadow-2xl">
          
          {/* Subtle Ambient Wave Background when speaking */}
          {isListening && (
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-emerald-500/10 to-transparent pointer-events-none flex justify-center gap-1.5 items-end pb-4">
              <span className="w-1 bg-emerald-500 h-8 rounded animate-bounce"></span>
              <span className="w-1 bg-emerald-500 h-14 rounded animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-1 bg-emerald-500 h-10 rounded animate-bounce [animation-delay:0.4s]"></span>
              <span className="w-1 bg-emerald-500 h-16 rounded animate-bounce [animation-delay:0.1s]"></span>
              <span className="w-1 bg-emerald-500 h-6 rounded animate-bounce [animation-delay:0.3s]"></span>
            </div>
          )}

          {callStatus === "idle" || callStatus === "ended" ? (
            <div className="flex-1 flex flex-col items-center justify-center space-y-5">
              <div className="w-20 h-20 bg-slate-900 border border-slate-800 rounded-full flex items-center justify-center text-slate-400 shadow-xl relative">
                <Phone size={32} />
              </div>

              <div>
                <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-widest block mb-1">Interactive Call Room</span>
                <h3 className="text-lg font-bold text-slate-200">Call {selectedLead.name}</h3>
                <p className="text-xs text-slate-400 max-w-xs mt-1.5 leading-relaxed">
                  Practice pitching the custom website you built. Toggle microphone, answer skepticism, and secure the client's interest!
                </p>
              </div>

              <button
                id="dial-phone-btn"
                onClick={handleStartCall}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm rounded-xl flex items-center gap-2 transition-all shadow-md shadow-emerald-950/20"
              >
                <Phone size={15} />
                Call Alex ({selectedLead.category})
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between items-center w-full">
              {/* Call Top Block */}
              <div className="pt-4">
                <span className="text-[10px] font-bold text-rose-500 uppercase tracking-widest animate-pulse">
                  {callStatus === "dialing" ? "Dialing..." : "Live Connection"}
                </span>
                <h3 className="text-xl font-extrabold text-white mt-1">{selectedLead.name}</h3>
                <p className="text-xs text-slate-400 mt-1">Owner: Alex • {selectedLead.location}</p>
                
                {callStatus === "connected" && (
                  <p id="call-time-counter" className="text-xs font-mono text-emerald-400 mt-3 bg-emerald-950/40 border border-emerald-900/50 px-3 py-1 rounded-full inline-block">
                    {formatTime(callTime)}
                  </p>
                )}
              </div>

              {/* Call Center Block (Animation sphere) */}
              <div className="my-8 relative">
                {callStatus === "dialing" ? (
                  <div className="w-24 h-24 rounded-full border-4 border-dashed border-emerald-500/40 animate-spin flex items-center justify-center">
                    <Phone size={28} className="text-emerald-400 animate-pulse" />
                  </div>
                ) : (
                  <div className={`w-28 h-28 rounded-full border border-slate-800 bg-slate-900 flex flex-col items-center justify-center shadow-xl relative transition-all duration-300 ${isAiSpeakingRef.current ? "scale-105 border-emerald-500/40 shadow-emerald-900/10" : ""}`}>
                    {isAiResponding ? (
                      <RefreshCw className="animate-spin text-emerald-400" size={26} />
                    ) : isAiSpeakingRef.current ? (
                      <Volume2 className="text-emerald-400 animate-pulse" size={28} />
                    ) : isListening ? (
                      <div className="relative">
                        <span className="absolute -inset-1.5 bg-emerald-400/20 rounded-full animate-ping"></span>
                        <Mic className="text-emerald-400 relative" size={24} />
                      </div>
                    ) : (
                      <MicOff className="text-slate-500" size={24} />
                    )}
                    
                    <span className="text-[9px] text-slate-400 font-semibold uppercase mt-2.5">
                      {isAiResponding ? "Alex thinking..." : isAiSpeakingRef.current ? "Alex speaking" : isMuted ? "Muted" : "Listening"}
                    </span>
                  </div>
                )}
              </div>

              {/* Call Actions Controls */}
              <div className="w-full space-y-6">
                <div className="flex justify-center gap-4">
                  {/* Mute Button */}
                  <button
                    id="mute-btn"
                    onClick={toggleMute}
                    className={`p-3.5 rounded-xl border transition-colors ${isMuted ? "bg-rose-950/30 border-rose-900/60 text-rose-400" : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"}`}
                    title={isMuted ? "Unmute Mic" : "Mute Mic"}
                  >
                    {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
                  </button>

                  {/* Hangup button */}
                  <button
                    id="hangup-btn"
                    onClick={handleEndCall}
                    className="p-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/20"
                    title="Decline Call"
                  >
                    <PhoneOff size={18} />
                  </button>

                  {/* Speaker Button */}
                  <button
                    id="speaker-btn"
                    onClick={toggleSpeaker}
                    className={`p-3.5 rounded-xl border transition-colors ${isSpeakerOn ? "bg-emerald-950/30 border-emerald-900/60 text-emerald-400" : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"}`}
                    title={isSpeakerOn ? "Mute Speaker (Audio)" : "Enable Speaker"}
                  >
                    {isSpeakerOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
                  </button>
                </div>

                {!recognitionSupported && callStatus === "connected" && (
                  <div className="bg-slate-900/60 border border-slate-800 p-2.5 rounded-xl text-[10px] text-slate-500">
                    Voice input unsupported in this browser. Please type your responses in the right chat log instead.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Real-time Call Transcription & Chat Backup */}
        <div id="call-transcription-view" className="lg:col-span-7 flex flex-col justify-between bg-slate-950 border border-slate-850 rounded-2xl p-5 min-h-[420px] shadow-xl">
          <div className="border-b border-slate-850 pb-3 mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <MessageCircle size={14} className="text-emerald-400" />
              Real-time Call Transcript
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              Roleplay Session
            </span>
          </div>

          {/* Transcript Message Scroller */}
          <div className="flex-1 overflow-y-auto max-h-[290px] space-y-3.5 p-1 scrollbar-thin">
            {transcript.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-600 py-12">
                <MessageCircle size={28} className="text-slate-700 mb-2 animate-pulse" />
                <p className="text-xs font-medium">No active call session</p>
                <p className="text-[10px] text-slate-700 mt-0.5">Dial the lead above to initiate the conversation logs.</p>
              </div>
            ) : (
              transcript.map((msg, i) => (
                <div
                  key={i}
                  className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 text-[10px] font-mono text-slate-500">
                    <span className="font-semibold">{msg.sender === "user" ? "You" : "Alex (Lead)"}</span>
                    <span>•</span>
                    <span>{msg.timestamp}</span>
                  </div>
                  <div className={`max-w-[85%] text-xs px-3.5 py-2.5 rounded-2xl leading-relaxed font-medium ${msg.sender === "user" ? "bg-emerald-600 text-white rounded-tr-none" : "bg-slate-900 text-slate-200 border border-slate-800 rounded-tl-none"}`}>
                    {msg.text}
                  </div>
                </div>
              ))
            )}
            {isAiResponding && (
              <div className="flex flex-col items-start">
                <div className="flex items-center gap-1.5 mb-1 text-[10px] font-mono text-slate-500">
                  <span className="font-semibold">Alex (Lead)</span>
                  <span>•</span>
                  <span>Typing...</span>
                </div>
                <div className="bg-slate-900 text-slate-500 border border-slate-850 px-4 py-2.5 rounded-2xl text-xs rounded-tl-none flex items-center gap-1.5">
                  <RefreshCw size={12} className="animate-spin text-emerald-400" />
                  <span>Alex is replying...</span>
                </div>
              </div>
            )}
          </div>

          {/* Text Backup Input Form */}
          {callStatus === "connected" && (
            <form onSubmit={handleSendTextPrompt} className="mt-4 pt-3 border-t border-slate-850 flex gap-2">
              <input
                id="call-text-input"
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={isListening ? "Listening to your voice... or type here..." : "Type your response to Alex..."}
                className="flex-1 bg-slate-900 text-slate-200 text-xs px-3 py-2.5 rounded-xl border border-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
              />
              <button
                id="send-call-text-btn"
                type="submit"
                disabled={!textInput.trim() || isAiResponding}
                className="px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl border border-slate-850 hover:border-slate-800 transition-colors disabled:opacity-50 flex items-center gap-1.5"
              >
                <Play size={10} className="fill-current" />
                Speak
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
