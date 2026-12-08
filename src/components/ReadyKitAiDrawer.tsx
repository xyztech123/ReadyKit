"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Sparkles,
  X,
  Send,
  Volume2,
  Square,
  Mic,
  MicOff,
  Settings,
  RotateCcw,
  ArrowRight,
  PhoneCall,
} from "lucide-react";
import { AiCompanionRobot3DViewer } from "@/components/AiCompanionRobot3DViewer";
import {
  askReadyKitAi,
  QUICK_AI_PROMPTS,
  type AiAction,
  type ChatTurn,
  type LightningStrikeSnapshot,
  type SavedContactSnapshot,
} from "@/lib/readykit-ai";
import { useLocalStorageState } from "@/lib/use-local-storage";
import type { HouseholdProfile, MedicalIdProfile, ModuleTab } from "@/types/aapda";

interface ReadyKitAiDrawerProps {
  onNavigateTab: (tab: ModuleTab) => void;
}

interface UiMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "offline" | "gemini";
  detectedLang?: "en" | "hi";
  actions?: AiAction[];
}

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionResultEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

const STORAGE_HOUSEHOLD_KEY = "aapda_survival_profile_v1";
const STORAGE_MED_ID_KEY = "aapda_medical_id_v1";
const STORAGE_PERSONAL_NUMBERS_KEY = "readykit_personal_numbers_v1";
const STORAGE_STRIKES_KEY = "readykit_lightning_strikes_v1";
const STORAGE_FIRST_AID_TOPIC_KEY = "readykit_firstaid_topic_v1";
const STORAGE_GEMINI_KEY = "readykit_gemini_key_v1";

let nextMsgSeq = 0;
function createMsgId(prefix: "u" | "a"): string {
  nextMsgSeq += 1;
  return `${prefix}-${nextMsgSeq}`;
}

const DEFAULT_HOUSEHOLD: HouseholdProfile = {
  adults: 2,
  children: 1,
  elderly: 1,
  scenario: "flood",
  days: 3,
};

const DEFAULT_MED_ID: MedicalIdProfile = {
  fullName: "Aarav Sharma",
  age: "16",
  gender: "Male",
  bloodGroup: "O+",
  allergies: "Penicillin allergy, Peanut sensitivity",
  medications: "Salbutamol inhaler (for mild asthma)",
  emergencyContactName: "Rajesh Sharma (Father)",
  emergencyPhone: "+91 98110 42710",
  secondaryContact: "Meera Sharma (Mother) | +91 98110 42711",
  location: "Varanasi, Uttar Pradesh",
};

const EMPTY_SAVED_CONTACTS: SavedContactSnapshot[] = [];
const EMPTY_LIGHTNING_STRIKES: LightningStrikeSnapshot[] = [];

const INITIAL_MESSAGES: UiMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    text: "Hi! Ask me in English, Hindi, or Hinglish about first-aid emergencies, water chlorine drops, family rations, lightning distance, or your saved Medical ID.",
    source: "offline",
    detectedLang: "en",
  },
];

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function subscribeOnline(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function ReadyKitAiDrawer({ onNavigateTab }: ReadyKitAiDrawerProps) {
  const [open, setOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [fabHovered, setFabHovered] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);

  const [household] = useLocalStorageState<HouseholdProfile>(
    STORAGE_HOUSEHOLD_KEY,
    DEFAULT_HOUSEHOLD
  );
  const [medical] = useLocalStorageState<MedicalIdProfile>(
    STORAGE_MED_ID_KEY,
    DEFAULT_MED_ID
  );
  const [savedContacts] = useLocalStorageState<SavedContactSnapshot[]>(
    STORAGE_PERSONAL_NUMBERS_KEY,
    EMPTY_SAVED_CONTACTS
  );
  const [recentStrikes] = useLocalStorageState<LightningStrikeSnapshot[]>(
    STORAGE_STRIKES_KEY,
    EMPTY_LIGHTNING_STRIKES
  );
  const [, setFirstAidTopic] = useLocalStorageState<string | null>(
    STORAGE_FIRST_AID_TOPIC_KEY,
    null
  );
  const [geminiKey, setGeminiKey] = useLocalStorageState<string>(
    STORAGE_GEMINI_KEY,
    ""
  );
  const [keyDraft, setKeyDraft] = useState<string | null>(null);

  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => false
  );
  const micSupported = useSyncExternalStore(
    () => () => {},
    () => getSpeechRecognitionCtor() !== null,
    () => false
  );
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator !== "undefined" ? navigator.onLine : true),
    () => true
  );

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const messagesRef = useRef<UiMessage[]>(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const stopMic = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore abort errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const handleClose = useCallback(() => {
    stopSpeech();
    stopMic();
    if (!open || isClosing) return;
    setIsClosing(true);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      setIsClosing(false);
      closeTimerRef.current = null;
    }, 160);
  }, [isClosing, open, stopMic, stopSpeech]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, handleClose]);

  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading, open]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const hasUserMessages = useMemo(
    () => messages.some((m) => m.role === "user"),
    [messages]
  );

  const handleSendPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    stopSpeech();
    stopMic();
    setInput("");

    const userMsg: UiMessage = {
      id: createMsgId("u"),
      role: "user",
      text: trimmed,
    };

    const history: ChatTurn[] = messagesRef.current
      .filter((m) => m.id !== "welcome")
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const reply = await askReadyKitAi({
        query: trimmed,
        history,
        apiKey: geminiKey,
        context: { household, medical, savedContacts, recentStrikes },
      });

      const assistantMsg: UiMessage = {
        id: createMsgId("a"),
        role: "assistant",
        text: reply.text,
        source: reply.source,
        detectedLang: reply.detectedLang,
        actions: reply.actions,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleSpeak = (msg: UiMessage) => {
    if (!speechSupported) return;
    if (speakingId === msg.id) {
      stopSpeech();
      return;
    }

    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(msg.text.replace(/\n+/g, ". "));
    utterance.lang = msg.detectedLang === "hi" ? "hi-IN" : "en-IN";
    utterance.rate = 1.0;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleToggleMic = () => {
    if (isListening) {
      stopMic();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.lang = "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
        if (transcript) {
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };
      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
    }
  };

  const handleActionClick = (action: AiAction) => {
    if (action.kind === "first-aid") {
      if (action.firstAidTopicId) {
        setFirstAidTopic(action.firstAidTopicId);
      }
      onNavigateTab("first-aid");
      handleClose();
      return;
    }
    if (action.kind === "tab" && action.tab) {
      onNavigateTab(action.tab);
      handleClose();
    }
  };

  const handleResetChat = () => {
    stopSpeech();
    setMessages(INITIAL_MESSAGES);
  };

  const activeKeyDraft = keyDraft !== null ? keyDraft : geminiKey;
  const hasGeminiConfigured = Boolean(geminiKey.trim());

  const openDrawer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsClosing(false);
    setFabHovered(false);
    setHasOpenedOnce(true);
    setOpen(true);
  };

  return (
    <>
      {/* Floating AI Companion Robot + Ask AI Trigger Button */}
      {!open && (
        <div
          data-quake-surface="true"
          onMouseEnter={() => setFabHovered(true)}
          onMouseLeave={() => setFabHovered(false)}
          className="no-print pointer-events-none fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-end sm:right-6 sm:bottom-6"
        >
          <button
            type="button"
            onClick={openDrawer}
            aria-label="Open ReadyKit AI Assistant"
            className="pointer-events-auto -mr-2.5 -mb-1.5 h-[66px] w-[66px] shrink-0 cursor-pointer bg-transparent p-0 transition-transform active:scale-95 focus:outline-none sm:-mr-3.5 sm:-mb-2.5 sm:h-[104px] sm:w-[104px]"
          >
            <AiCompanionRobot3DViewer
              isHovered={fabHovered}
              className="h-full w-full"
            />
          </button>

          <button
            type="button"
            onClick={openDrawer}
            aria-label="Open ReadyKit AI Assistant"
            className="pointer-events-auto group relative inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 shadow-lg ring-1 ring-amber-400/50 transition-transform hover:bg-amber-400 active:scale-[0.97] sm:min-h-[48px] sm:gap-2 sm:px-4 sm:py-3 sm:text-sm"
          >
            {!hasOpenedOnce ? (
              ["0s", "0.7s", "1.4s"].map((delay) => (
                <span
                  key={delay}
                  aria-hidden="true"
                  style={{ animationDelay: delay }}
                  className="anim-fab-breathe-rapid pointer-events-none absolute inset-0 rounded-full opacity-0 ring-2 ring-amber-500/50 group-hover:[animation-play-state:paused] dark:ring-amber-400/40"
                />
              ))
            ) : (
              <span
                aria-hidden="true"
                className="anim-fab-breathe pointer-events-none absolute inset-0 rounded-full ring-2 ring-amber-500/45 group-hover:[animation-play-state:paused] dark:ring-amber-400/35"
              />
            )}
            <Sparkles className="relative h-4 w-4 shrink-0" />
            <span className="relative">Ask AI</span>
          </button>
        </div>
      )}

      {/* Slide-up / Right-anchored AI Drawer */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="readykit-ai-title"
          onClick={handleClose}
          className={`no-print fixed inset-0 z-50 flex items-end justify-end bg-slate-950/45 p-0 backdrop-blur-xs dark:bg-black/70 sm:p-5 ${
            isClosing ? "anim-drawer-backdrop-out" : "anim-drawer-backdrop"
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-hairline bg-surface text-primary shadow-2xl sm:h-[620px] sm:max-h-[88vh] sm:max-w-md sm:rounded-2xl ${
              isClosing ? "anim-drawer-panel-out" : "anim-drawer-panel"
            }`}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-2 border-b border-hairline bg-surface px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-400">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 id="readykit-ai-title" className="text-sm font-bold text-primary">
                      ReadyKit AI
                    </h2>
                    {hasGeminiConfigured && isOnline && (
                      <span className="whitespace-nowrap rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                        Hybrid · Gemini + Offline
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setKeyDraft(geminiKey);
                    setShowSettings((v) => !v);
                  }}
                  aria-label="AI Settings"
                  title="Optional Gemini API Key"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    showSettings
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                      : "text-muted hover:bg-surface-elevated hover:text-primary"
                  }`}
                >
                  <Settings className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetChat}
                  aria-label="Clear chat"
                  title="New chat"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-primary"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close ReadyKit AI"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Optional Gemini API Key Bar */}
            {showSettings && (
              <div className="border-b border-hairline bg-surface-subtle px-4 py-3 text-xs">
                <label
                  htmlFor="readykit-gemini-key"
                  className="block font-medium text-primary"
                >
                  Optional Google Gemini API Key (for Live Cloud AI)
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    id="readykit-gemini-key"
                    type="password"
                    value={activeKeyDraft}
                    onChange={(e) => setKeyDraft(e.target.value)}
                    placeholder="Paste AIza... key (optional)"
                    className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-hairline bg-surface px-3 py-1.5 font-mono text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setGeminiKey(activeKeyDraft.trim());
                      setKeyDraft(null);
                      setShowSettings(false);
                    }}
                    className="min-h-[38px] shrink-0 whitespace-nowrap rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-400"
                  >
                    Save
                  </button>
                  {geminiKey && (
                    <button
                      type="button"
                      onClick={() => {
                        setGeminiKey("");
                        setKeyDraft("");
                      }}
                      className="min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border border-hairline bg-surface px-2.5 py-1.5 text-muted hover:text-primary"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] text-muted">
                  Saved only in this browser. Works 100% offline even without a key.
                </p>
              </div>
            )}

            {/* Chat Messages */}
            <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                const isMsgSpeaking = speakingId === msg.id;

                if (isUser) {
                  return (
                    <div key={msg.id} className="anim-msg-enter flex justify-end">
                      <div className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-sm bg-amber-500 px-3.5 py-2.5 text-sm font-medium text-slate-950 shadow-xs">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="anim-msg-enter flex justify-start">
                    <div className="max-w-[92%] space-y-2.5 rounded-2xl rounded-bl-sm border border-hairline bg-surface-subtle px-4 py-3 text-sm text-primary">
                      <div className="whitespace-pre-line leading-relaxed">{msg.text}</div>

                      {msg.actions && msg.actions.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          {msg.actions.map((action, idx) =>
                            action.kind === "tel" ? (
                              <a
                                key={`${msg.id}-act-${idx}`}
                                href={`tel:${action.tel}`}
                                className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-500"
                              >
                                <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                                <span>{action.label}</span>
                              </a>
                            ) : (
                              <button
                                key={`${msg.id}-act-${idx}`}
                                type="button"
                                onClick={() => handleActionClick(action)}
                                className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                              >
                                <span>{action.label}</span>
                                <ArrowRight className="h-3 w-3 shrink-0" />
                              </button>
                            )
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 border-t border-hairline pt-2 text-[11px] text-muted">
                        <span className="font-mono">
                          {msg.source === "gemini" ? "Live Gemini AI" : "Offline AI"}
                        </span>
                        {speechSupported && (
                          <button
                            type="button"
                            onClick={() => handleToggleSpeak(msg)}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition-colors ${
                              isMsgSpeaking
                                ? "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                                : "hover:bg-surface-elevated hover:text-primary"
                            }`}
                          >
                            {isMsgSpeaking ? (
                              <>
                                <Square className="h-3 w-3 fill-current" />
                                <span>Stop</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>Speak</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Starter Quick Chips */}
              {!hasUserMessages && !isLoading && (
                <div className="space-y-2 pt-1">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Try asking:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_AI_PROMPTS.map((chip, idx) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => void handleSendPrompt(chip.prompt)}
                        style={{ animationDelay: `${idx * 30}ms` }}
                        className="anim-chip-enter rounded-full border border-hairline bg-surface-subtle px-3 py-1.5 text-xs font-medium text-secondary transition-colors hover:border-amber-500/60 hover:bg-amber-50 hover:text-amber-900 dark:hover:bg-amber-500/15 dark:hover:text-amber-300"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isLoading && (
                <div className="anim-msg-enter flex justify-start">
                  <div
                    role="status"
                    aria-label="ReadyKit AI is thinking"
                    className="inline-flex h-9 items-center gap-1.5 rounded-2xl rounded-bl-sm border border-hairline bg-surface-subtle px-4"
                  >
                    <span
                      className="anim-typing-dot h-1.5 w-1.5 rounded-full bg-amber-600 dark:bg-amber-400"
                      style={{ animationDelay: "0ms" }}
                    />
                    <span
                      className="anim-typing-dot h-1.5 w-1.5 rounded-full bg-amber-600 dark:bg-amber-400"
                      style={{ animationDelay: "140ms" }}
                    />
                    <span
                      className="anim-typing-dot h-1.5 w-1.5 rounded-full bg-amber-600 dark:bg-amber-400"
                      style={{ animationDelay: "280ms" }}
                    />
                    <span className="sr-only">ReadyKit AI is thinking</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendPrompt(input);
              }}
              className="flex items-center gap-2 border-t border-hairline bg-surface px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask snakebite, 15L water, rations..."
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-hairline bg-surface-subtle px-3.5 py-2 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
              />

              {micSupported && (
                <button
                  type="button"
                  onClick={handleToggleMic}
                  aria-label={isListening ? "Stop voice input" : "Voice input"}
                  title={isListening ? "Listening... tap to stop" : "Speak your question"}
                  className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    isListening
                      ? "animate-pulse border-red-500 bg-red-600 text-white"
                      : "border-hairline bg-surface-subtle text-muted hover:border-amber-500/50 hover:text-primary"
                  }`}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}

              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                aria-label="Send message"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
