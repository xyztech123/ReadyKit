"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import {
  Zap,
  ThermometerSun,
  AlertOctagon,
  Droplet,
  Wind,
  HardHat,
  Volume2,
  Square,
  CheckCircle2,
  Ban,
  ArrowLeft,
  ArrowRight,
  HeartPulse,
  Bone,
  Flame,
  Activity,
  Languages,
} from "lucide-react";
import { FIRST_AID_TOPICS } from "@/lib/first-aid-data";
import { useLocalStorageState } from "@/lib/use-local-storage";
import type { FirstAidLanguage, FirstAidTopic } from "@/types/aapda";

const STORAGE_FA_TOPIC_KEY = "readykit_firstaid_topic_v1";
const STORAGE_FA_RATE_KEY = "readykit_firstaid_rate_v1";
const STORAGE_FA_VOICE_KEY = "readykit_firstaid_voice_v1";
const STORAGE_FA_LANG_KEY = "readykit_firstaid_lang_v1";

const TOPIC_ICONS: Record<string, typeof Zap> = {
  "electric-shock": Zap,
  heatstroke: ThermometerSun,
  snakebite: AlertOctagon,
  "flood-wound": Droplet,
  "floodwater-wound": Droplet,
  choking: Wind,
  "trapped-debris": HardHat,
  "unconscious-cpr": HeartPulse,
  "broken-bone": Bone,
  "gas-smoke": Flame,
  "chest-pain": Activity,
};

const SPEED_OPTIONS = [
  { label: "Slow", value: 0.78 },
  { label: "Normal", value: 1.0 },
  { label: "Fast", value: 1.32 },
] as const;

let cachedVoices: SpeechSynthesisVoice[] = [];
const EMPTY_VOICES: SpeechSynthesisVoice[] = [];

function getVoicesSnapshot(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return EMPTY_VOICES;
  }
  const current = window.speechSynthesis.getVoices();
  if (
    current.length === cachedVoices.length &&
    current.every((v, i) => v.voiceURI === cachedVoices[i]?.voiceURI)
  ) {
    return cachedVoices;
  }
  cachedVoices = current;
  return cachedVoices;
}

function getServerVoicesSnapshot(): SpeechSynthesisVoice[] {
  return EMPTY_VOICES;
}

function subscribeVoices(callback: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return () => {};
  }
  window.speechSynthesis.addEventListener("voiceschanged", callback);
  return () => {
    window.speechSynthesis.removeEventListener("voiceschanged", callback);
  };
}

function scoreVoice(v: SpeechSynthesisVoice, language: FirstAidLanguage): number {
  const name = v.name.toLowerCase();
  const lang = v.lang.toLowerCase();
  const targetPrefix = language === "hi" ? "hi" : "en";
  if (!lang.startsWith(targetPrefix)) return -100;

  let score = 0;
  // Strongly prefer neural / natural / Google voices over legacy robotic SAPI voices
  if (name.includes("natural") || name.includes("neural")) score += 120;
  else if (name.includes("google")) score += 85;
  else if (
    name.includes("enhanced") ||
    name.includes("premium") ||
    name.includes("samantha") ||
    name.includes("rishi") ||
    name.includes("veena") ||
    name.includes("kalpana") ||
    name.includes("hemant") ||
    name.includes("swara") ||
    name.includes("madhur") ||
    name.includes("daniel")
  ) {
    score += 65;
  } else if (name.includes("aria") || name.includes("jenny") || name.includes("neerja")) {
    score += 50;
  }

  if (language === "hi") {
    if (lang === "hi-in") score += 20;
  } else if (lang === "en-in") {
    score += 15;
  } else if (lang === "en-gb" || lang === "en-us") {
    score += 10;
  }

  if (name.includes("espeak")) score -= 60;
  return score;
}

function getLocalizedTopicContent(topic: FirstAidTopic, language: FirstAidLanguage) {
  if (language === "hi" && topic.hi) {
    return topic.hi;
  }
  return topic;
}

function formatVoiceLabel(v: SpeechSynthesisVoice): string {
  const cleanName = v.name
    .replace(/^Microsoft\s+/i, "")
    .replace(/\s*-\s*English.*$/i, "")
    .replace(/\s*\(Natural\)/i, "")
    .trim();
  const tag =
    v.name.toLowerCase().includes("natural") ||
    v.name.toLowerCase().includes("neural") ||
    v.name.toLowerCase().includes("google")
      ? "Natural"
      : v.localService
      ? "Offline"
      : "Standard";
  return `${cleanName} (${v.lang} · ${tag})`;
}

function formatForNaturalSpeech(text: string): string {
  return text
    .replace(/\s*—\s*/g, ", ")
    .replace(/>\s*40\s*°C/g, "above 40 degrees Celsius")
    .replace(/(\d+)\s*°C/g, "$1 degrees Celsius")
    .replace(/(\d+)\s*°F/g, "$1 degrees Fahrenheit")
    .replace(/\b112\b/g, "1 1 2")
    .replace(/\bCPR\b/g, "C P R")
    .replace(/\bORS\b/g, "O R S")
    .replace(/\bIV\b/g, "I V")
    .replace(/\bNEVER\b/g, "Never")
    .replace(/\bBEFORE\b/g, "before")
    .replace(/\bDRY\b/g, "dry")
    .replace(/\bNOT\b/g, "not");
}

interface SpeechItem {
  key: string;
  text: string;
}

interface FirstAidVoiceModuleProps {
  stopVoiceRef?: RefObject<(() => void) | null>;
}

export function FirstAidVoiceModule({ stopVoiceRef }: FirstAidVoiceModuleProps) {
  const [selectedId, setSelectedId] = useLocalStorageState<string | null>(
    STORAGE_FA_TOPIC_KEY,
    null
  );
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [activeSpeechSegment, setActiveSpeechSegment] = useState<string | null>(null);
  const [speechRate, setSpeechRate] = useLocalStorageState<number>(
    STORAGE_FA_RATE_KEY,
    1.0
  );
  const [selectedVoiceURI, setSelectedVoiceURI] = useLocalStorageState<string>(
    STORAGE_FA_VOICE_KEY,
    ""
  );
  const [language, setLanguage] = useLocalStorageState<FirstAidLanguage>(
    STORAGE_FA_LANG_KEY,
    "en"
  );

  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => true
  );

  const allVoices = useSyncExternalStore(
    subscribeVoices,
    getVoicesSnapshot,
    getServerVoicesSnapshot
  );

  const hasHindiVoice = useMemo(
    () => allVoices.some((v) => v.lang.toLowerCase().startsWith("hi")),
    [allVoices]
  );

  const rankedVoices = useMemo(() => {
    const prefix = language === "hi" ? "hi" : "en";
    const matched = allVoices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    const fallback =
      matched.length > 0
        ? matched
        : language === "hi"
        ? allVoices.filter((v) => v.lang.toLowerCase().startsWith("en"))
        : allVoices;
    const pool = fallback.length > 0 ? fallback : allVoices;
    return [...pool].sort((a, b) => scoreVoice(b, language) - scoreVoice(a, language));
  }, [allVoices, language]);

  const activeVoice = useMemo(() => {
    if (rankedVoices.length === 0) return null;
    if (selectedVoiceURI) {
      const match = rankedVoices.find((v) => v.voiceURI === selectedVoiceURI);
      if (match) return match;
    }
    return rankedVoices[0];
  }, [rankedVoices, selectedVoiceURI]);

  const sessionIdRef = useRef<number>(0);
  const restartTimerRef = useRef<number | null>(null);
  const queueRef = useRef<SpeechItem[]>([]);
  const currentIndexRef = useRef<number>(0);
  const speechRateRef = useRef<number>(speechRate);
  const activeVoiceRef = useRef<SpeechSynthesisVoice | null>(activeVoice);
  const languageRef = useRef<FirstAidLanguage>(language);

  useEffect(() => {
    speechRateRef.current = speechRate;
  }, [speechRate]);

  useEffect(() => {
    activeVoiceRef.current = activeVoice;
  }, [activeVoice]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const selectedTopic = useMemo(
    () => FIRST_AID_TOPICS.find((t) => t.id === selectedId) ?? null,
    [selectedId]
  );

  const stopSpeech = useCallback(() => {
    sessionIdRef.current += 1;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setActiveSpeechSegment(null);
  }, []);

  useEffect(() => {
    if (stopVoiceRef) {
      stopVoiceRef.current = stopSpeech;
    }
    const handleVisibility = () => {
      if (document.hidden) {
        stopSpeech();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      if (stopVoiceRef) {
        stopVoiceRef.current = null;
      }
      document.removeEventListener("visibilitychange", handleVisibility);
      sessionIdRef.current += 1;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopSpeech, stopVoiceRef]);

  const speakFromIndex = useCallback(
    (startIndex: number, sessionId: number, initialFallback = false) => {
      function runSegment(index: number, forceLocalFallback: boolean) {
        if (sessionId !== sessionIdRef.current) return;
        const queue = queueRef.current;
        if (index >= queue.length) {
          setIsSpeaking(false);
          setActiveSpeechSegment(null);
          return;
        }

        const synth = window.speechSynthesis;
        const item = queue[index];
        currentIndexRef.current = index;
        setActiveSpeechSegment(item.key);

        const currentLang = languageRef.current;
        const spokenText =
          currentLang === "hi" ? item.text : formatForNaturalSpeech(item.text);
        const utterance = new SpeechSynthesisUtterance(spokenText);
        const chosenVoice = forceLocalFallback
          ? rankedVoices.find((v) => v.localService) ?? null
          : activeVoiceRef.current;

        if (chosenVoice && (currentLang === "en" || chosenVoice.lang.toLowerCase().startsWith("hi"))) {
          utterance.voice = chosenVoice;
          utterance.lang = chosenVoice.lang;
        } else {
          utterance.lang = currentLang === "hi" ? "hi-IN" : "en-IN";
        }

        utterance.rate = speechRateRef.current;
        utterance.pitch = 1.0;

        utterance.onend = () => {
          if (sessionId === sessionIdRef.current) {
            runSegment(index + 1, forceLocalFallback);
          }
        };

        utterance.onerror = () => {
          if (sessionId !== sessionIdRef.current) return;
          // If a remote Natural voice fails offline, automatically fall back to a local voice
          if (!forceLocalFallback && chosenVoice && !chosenVoice.localService) {
            runSegment(index, true);
            return;
          }
          setIsSpeaking(false);
          setActiveSpeechSegment(null);
        };

        synth.speak(utterance);
      }

      runSegment(startIndex, initialFallback);
    },
    [rankedVoices]
  );

  const buildTopicQueue = useCallback(
    (topic: NonNullable<typeof selectedTopic>, lang: FirstAidLanguage): SpeechItem[] => {
      const content = getLocalizedTopicContent(topic, lang);
      if (lang === "hi") {
        return [
          {
            key: "header",
            text: `आपातकालीन गाइड: ${content.title}। ${content.summary}`,
          },
          ...content.doSteps.map((step, idx) => ({
            key: `do-${idx}`,
            text: `कदम ${idx + 1}. ${step}`,
          })),
          ...content.dontSteps.map((step, idx) => ({
            key: `dont-${idx}`,
            text: `ज़रूरी चेतावनी ${idx + 1}. ${step}`,
          })),
        ];
      }
      return [
        {
          key: "header",
          text: `Emergency guide for ${content.title}. ${content.summary}`,
        },
        ...content.doSteps.map((step, idx) => ({
          key: `do-${idx}`,
          text: `Step ${idx + 1}. ${step}`,
        })),
        ...content.dontSteps.map((step, idx) => ({
          key: `dont-${idx}`,
          text: `Important warning ${idx + 1}. ${step}`,
        })),
      ];
    },
    []
  );

  const restartCurrentAt = useCallback(
    (index: number) => {
      if (!speechSupported || !selectedTopic) return;
      sessionIdRef.current += 1;
      const nextSession = sessionIdRef.current;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }
      window.speechSynthesis.cancel();
      setIsSpeaking(true);

      restartTimerRef.current = window.setTimeout(() => {
        restartTimerRef.current = null;
        speakFromIndex(index, nextSession);
      }, 45);
    },
    [selectedTopic, speakFromIndex, speechSupported]
  );

  const handleOpenTopic = (id: string) => {
    stopSpeech();
    setSelectedId(id);
  };

  const handleBack = () => {
    stopSpeech();
    setSelectedId(null);
  };

  const speakInstructions = () => {
    if (!speechSupported || !selectedTopic) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }

    queueRef.current = buildTopicQueue(selectedTopic, language);
    currentIndexRef.current = 0;
    restartCurrentAt(0);
  };

  const handleLanguageChange = (nextLang: FirstAidLanguage) => {
    if (nextLang === language) return;
    stopSpeech();
    setSelectedVoiceURI("");
    languageRef.current = nextLang;
    setLanguage(nextLang);
  };

  const handleRateChange = (nextRate: number) => {
    setSpeechRate(nextRate);
    speechRateRef.current = nextRate;
    if (isSpeaking && selectedTopic) {
      if (queueRef.current.length === 0) {
        queueRef.current = buildTopicQueue(selectedTopic, language);
      }
      restartCurrentAt(currentIndexRef.current);
    }
  };

  const handleVoiceChange = (voiceURI: string) => {
    setSelectedVoiceURI(voiceURI);
    const matched = rankedVoices.find((v) => v.voiceURI === voiceURI) ?? null;
    activeVoiceRef.current = matched;
    if (isSpeaking && selectedTopic) {
      if (queueRef.current.length === 0) {
        queueRef.current = buildTopicQueue(selectedTopic, language);
      }
      restartCurrentAt(currentIndexRef.current);
    }
  };

  const handleSpeakSegment = (key: string) => {
    if (!speechSupported || !selectedTopic) return;
    const queue = buildTopicQueue(selectedTopic, language);
    queueRef.current = queue;
    const targetIndex = Math.max(
      0,
      queue.findIndex((item) => item.key === key)
    );
    restartCurrentAt(targetIndex);
  };

  const renderLanguageToggle = () => (
    <div
      role="group"
      aria-label="Voice and text language"
      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-hairline bg-surface p-1 text-xs shadow-xs dark:shadow-none"
    >
      <span className="hidden items-center px-2 text-muted sm:inline-flex">
        <Languages className="h-3.5 w-3.5" />
      </span>
      <button
        type="button"
        aria-pressed={language === "en"}
        onClick={() => handleLanguageChange("en")}
        className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1 font-medium transition-colors ${
          language === "en"
            ? "bg-amber-500 font-semibold text-slate-950 shadow-xs"
            : "text-muted hover:text-primary"
        }`}
      >
        English
      </button>
      <button
        type="button"
        aria-pressed={language === "hi"}
        onClick={() => handleLanguageChange("hi")}
        className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1 font-medium transition-colors ${
          language === "hi"
            ? "bg-amber-500 font-semibold text-slate-950 shadow-xs"
            : "text-muted hover:text-primary"
        }`}
      >
        हिंदी
      </button>
    </div>
  );

  // STEP 1: CHOOSE ONE EMERGENCY
  if (!selectedTopic) {
    return (
      <section className="mx-auto max-w-3xl space-y-6 py-2">
        <div className="space-y-3 text-center">
          <div className="font-mono text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400">
            {language === "hi"
              ? "चरण 1 / 2 · ऑफलाइन प्राथमिक उपचार"
              : "Step 1 of 2 · Offline First-Aid"}
          </div>
          <h2 className="text-2xl font-bold leading-snug text-primary">
            {language === "hi" ? "आपातकालीन स्थिति चुनें" : "What is the emergency?"}
          </h2>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-muted">
            {language === "hi"
              ? "आवाज़ में निर्देश और क्या करें / क्या न करें देखने के लिए एक स्थिति चुनें।"
              : "Select one situation to see clear DO & DON'T steps with offline voice guidance."}
          </p>
          <div className="flex justify-center pt-1">{renderLanguageToggle()}</div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
          {FIRST_AID_TOPICS.map((topic, index) => {
            const Icon = TOPIC_ICONS[topic.id] ?? AlertOctagon;
            const localized = getLocalizedTopicContent(topic, language);
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => handleOpenTopic(topic.id)}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-hairline bg-surface p-4 text-left shadow-xs transition-all hover:border-amber-500/60 hover:bg-surface-elevated dark:shadow-none sm:p-5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600 dark:border-[#242933] dark:bg-[#0C0E12] dark:text-amber-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-xs text-muted">
                      {String(index + 1).padStart(2, "0")}
                    </div>
                    <div className="text-base font-semibold leading-snug text-primary">
                      {localized.title}
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted group-hover:text-amber-600 dark:group-hover:text-amber-400" />
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  const localizedTopic = getLocalizedTopicContent(selectedTopic, language);

  // STEP 2: FOCUSED ACTION STEPS + VOICE
  return (
    <div className="mx-auto max-w-4xl space-y-5 py-1 sm:space-y-6 sm:py-2">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-hairline bg-surface px-4 py-2.5 text-sm font-medium text-primary shadow-xs transition-colors hover:border-border-strong dark:shadow-none"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>{language === "hi" ? "सभी आपातकाल" : "All Emergencies"}</span>
          </button>
          {renderLanguageToggle()}
        </div>

        {speechSupported && (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-hairline bg-surface p-3 shadow-xs dark:bg-[#13161C]/80 dark:shadow-none md:flex-row md:items-center md:justify-between md:gap-3 md:p-3.5">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3 md:min-w-0 md:flex-1">
              {rankedVoices.length > 0 && (
                <select
                  aria-label="Select voice"
                  value={activeVoice?.voiceURI ?? ""}
                  onChange={(e) => handleVoiceChange(e.target.value)}
                  className="min-h-[44px] w-full truncate rounded-xl border border-hairline bg-surface-subtle px-3 py-2 text-base text-primary focus:border-amber-500 focus:outline-none sm:min-w-0 sm:flex-1 sm:text-xs"
                >
                  {rankedVoices.map((voice) => (
                    <option key={voice.voiceURI} value={voice.voiceURI}>
                      {formatVoiceLabel(voice)}
                    </option>
                  ))}
                </select>
              )}

              <div
                role="group"
                aria-label="Speech speed"
                className="grid shrink-0 grid-cols-3 gap-1 rounded-xl border border-hairline bg-surface-subtle p-1 text-xs text-muted sm:inline-flex"
              >
                {SPEED_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={speechRate === opt.value}
                    onClick={() => handleRateChange(opt.value)}
                    className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1.5 transition-colors ${
                      speechRate === opt.value
                        ? "bg-amber-100 font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-300"
                        : "hover:text-primary"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={speakInstructions}
              className={`inline-flex min-h-[46px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors active:scale-[0.99] md:min-h-[44px] md:w-auto ${
                isSpeaking
                  ? "bg-red-600 text-white hover:bg-red-500"
                  : "bg-amber-500 text-slate-950 hover:bg-amber-400"
              }`}
            >
              {isSpeaking ? (
                <>
                  <Square className="h-4 w-4 shrink-0 fill-current" />
                  <span>{language === "hi" ? "आवाज़ रोकें" : "Stop Voice"}</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 shrink-0" />
                  <span>
                    {language === "hi" ? "आवाज़ में सुनें" : "Speak Instructions Aloud"}
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {language === "hi" && !hasHindiVoice && speechSupported && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          हिंदी निर्देश स्क्रीन पर दिख रहे हैं। यदि इस डिवाइस में हिंदी वॉइस पैक इंस्टॉल नहीं है, तो आवाज़ डिफ़ॉल्ट सिस्टम वॉइस से चलेगी।
        </div>
      )}

      <section className="rounded-2xl border border-hairline bg-surface p-5 shadow-xs dark:shadow-none sm:p-7">
        <div className="font-mono text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400">
          {language === "hi"
            ? "चरण 2 / 2 · कार्य निर्देश"
            : "Step 2 of 2 · Action Protocol"}
        </div>
        <h2 className="mt-1.5 text-xl font-bold leading-snug text-primary sm:text-2xl">
          {localizedTopic.title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{localizedTopic.summary}</p>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 md:gap-6">
        <section className="rounded-2xl border border-emerald-200 bg-surface p-4 shadow-xs dark:border-emerald-500/35 dark:shadow-none sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              {language === "hi" ? "क्या करें (DO)" : "What TO DO"}
            </h3>
          </div>
          <ol className="space-y-3">
            {localizedTopic.doSteps.map((step, idx) => {
              const isReading = activeSpeechSegment === `do-${idx}`;
              return (
                <li
                  key={idx}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-sm leading-relaxed transition-colors sm:p-4 ${
                    isReading
                      ? "border-emerald-500 bg-emerald-50 text-primary dark:border-emerald-400 dark:bg-emerald-500/15"
                      : "border-hairline bg-surface-subtle text-primary dark:border-transparent"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 gap-2.5 sm:gap-3">
                    <span className="shrink-0 font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {idx + 1}.
                    </span>
                    <span className="min-w-0 break-words leading-relaxed">{step}</span>
                  </div>
                  {speechSupported && (
                    <button
                      type="button"
                      aria-label={`Read step ${idx + 1} aloud`}
                      onClick={() => handleSpeakSegment(`do-${idx}`)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-muted transition-colors hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <section className="rounded-2xl border border-red-200 bg-surface p-4 shadow-xs dark:border-red-500/35 dark:shadow-none sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <Ban className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
            <h3 className="text-base font-bold uppercase tracking-wide text-red-700 dark:text-red-400">
              {language === "hi" ? "क्या न करें (DON'T)" : "What NOT To Do"}
            </h3>
          </div>
          <ol className="space-y-3">
            {localizedTopic.dontSteps.map((step, idx) => {
              const isReading = activeSpeechSegment === `dont-${idx}`;
              return (
                <li
                  key={idx}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-sm leading-relaxed transition-colors sm:p-4 ${
                    isReading
                      ? "border-red-500 bg-red-50 text-primary dark:border-red-400 dark:bg-red-500/15"
                      : "border-hairline bg-surface-subtle text-primary dark:border-transparent"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 gap-2.5 sm:gap-3">
                    <span className="shrink-0 font-mono text-sm font-bold text-red-700 tabular-nums dark:text-red-400">
                      {idx + 1}.
                    </span>
                    <span className="min-w-0 break-words leading-relaxed">{step}</span>
                  </div>
                  {speechSupported && (
                    <button
                      type="button"
                      aria-label={`Read warning ${idx + 1} aloud`}
                      onClick={() => handleSpeakSegment(`dont-${idx}`)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-muted transition-colors hover:border-red-500/50 hover:text-red-700 dark:hover:text-red-300"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
