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
      className="inline-flex items-center gap-1 rounded-xl border border-[#242933] bg-[#13161C] p-1 text-xs"
    >
      <span className="hidden items-center px-2 text-[#94A3B8] sm:inline-flex">
        <Languages className="h-3.5 w-3.5" />
      </span>
      <button
        type="button"
        onClick={() => handleLanguageChange("en")}
        className={`min-h-[34px] rounded-lg px-3 py-1 font-medium transition-colors ${
          language === "en"
            ? "bg-amber-500 font-semibold text-[#0C0E12]"
            : "text-[#94A3B8] hover:text-[#F4F4F5]"
        }`}
      >
        English
      </button>
      <button
        type="button"
        onClick={() => handleLanguageChange("hi")}
        className={`min-h-[34px] rounded-lg px-3 py-1 font-medium transition-colors ${
          language === "hi"
            ? "bg-amber-500 font-semibold text-[#0C0E12]"
            : "text-[#94A3B8] hover:text-[#F4F4F5]"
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
          <div className="font-mono text-xs uppercase tracking-wider text-amber-400">
            {language === "hi"
              ? "चरण 1 / 2 · ऑफलाइन प्राथमिक उपचार"
              : "Step 1 of 2 · Offline First-Aid"}
          </div>
          <h2 className="text-2xl font-bold text-[#F4F4F5]">
            {language === "hi" ? "आपातकालीन स्थिति चुनें" : "What is the emergency?"}
          </h2>
          <p className="text-sm text-[#94A3B8]">
            {language === "hi"
              ? "आवाज़ में निर्देश और क्या करें / क्या न करें देखने के लिए एक स्थिति चुनें।"
              : "Select one situation to see clear DO & DON'T steps with offline voice guidance."}
          </p>
          <div className="flex justify-center pt-1">{renderLanguageToggle()}</div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FIRST_AID_TOPICS.map((topic, index) => {
            const Icon = TOPIC_ICONS[topic.id] ?? AlertOctagon;
            const localized = getLocalizedTopicContent(topic, language);
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => handleOpenTopic(topic.id)}
                className="group flex items-center justify-between rounded-2xl border border-[#242933] bg-[#13161C] p-5 text-left transition-colors hover:border-amber-500/60 hover:bg-[#181C24]"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#242933] bg-[#0C0E12] text-amber-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-mono text-xs text-[#94A3B8]">
                      {String(index + 1).padStart(2, "0")}
                    </div>
                    <div className="text-base font-semibold text-[#F4F4F5]">
                      {localized.title}
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#94A3B8] group-hover:text-amber-400" />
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
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-start">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#242933] bg-[#13161C] px-4 py-2.5 text-sm font-medium text-[#F4F4F5] hover:border-[#334155]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{language === "hi" ? "सभी आपातकाल" : "All Emergencies"}</span>
          </button>
          {renderLanguageToggle()}
        </div>

        {speechSupported && (
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            {rankedVoices.length > 0 && (
              <select
                aria-label="Select voice"
                value={activeVoice?.voiceURI ?? ""}
                onChange={(e) => handleVoiceChange(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#242933] bg-[#13161C] px-3 py-2 text-base text-[#F4F4F5] focus:border-amber-500 focus:outline-none sm:w-auto sm:max-w-[230px] sm:rounded-lg sm:px-2.5 sm:text-xs"
              >
                {rankedVoices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {formatVoiceLabel(voice)}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#242933] bg-[#13161C] p-1 text-xs text-[#94A3B8] sm:flex sm:rounded-lg">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleRateChange(opt.value)}
                  className={`min-h-[38px] rounded-lg px-2.5 py-1.5 transition-colors sm:min-h-0 sm:rounded-md sm:py-1 ${
                    speechRate === opt.value
                      ? "bg-amber-500/20 font-semibold text-amber-300"
                      : "hover:text-[#F4F4F5]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={speakInstructions}
              className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3 text-sm font-semibold transition-colors active:scale-[0.99] sm:min-h-[44px] sm:w-auto sm:py-2.5 ${
                isSpeaking
                  ? "bg-red-500 text-white hover:bg-red-400"
                  : "bg-amber-500 text-[#0C0E12] hover:bg-amber-400"
              }`}
            >
              {isSpeaking ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span>{language === "hi" ? "आवाज़ रोकें" : "Stop Voice"}</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" />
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
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          हिंदी निर्देश स्क्रीन पर दिख रहे हैं। यदि इस डिवाइस में हिंदी वॉइस पैक इंस्टॉल नहीं है, तो आवाज़ डिफ़ॉल्ट सिस्टम वॉइस से चलेगी।
        </div>
      )}

      <section className="rounded-2xl border border-[#242933] bg-[#13161C] p-4 sm:p-7">
        <div className="font-mono text-xs uppercase tracking-wider text-amber-400">
          {language === "hi"
            ? "चरण 2 / 2 · कार्य निर्देश"
            : "Step 2 of 2 · Action Protocol"}
        </div>
        <h2 className="mt-1 text-xl font-bold text-[#F4F4F5] sm:text-2xl">
          {localizedTopic.title}
        </h2>
        <p className="mt-1 text-sm text-[#94A3B8]">{localizedTopic.summary}</p>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
        <section className="rounded-2xl border border-emerald-500/35 bg-[#13161C] p-4 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <h3 className="text-base font-bold uppercase tracking-wide text-emerald-400">
              {language === "hi" ? "क्या करें (DO)" : "What TO DO"}
            </h3>
          </div>
          <ol className="space-y-3">
            {localizedTopic.doSteps.map((step, idx) => {
              const isReading = activeSpeechSegment === `do-${idx}`;
              return (
                <li
                  key={idx}
                  className={`flex items-start justify-between gap-2.5 rounded-xl p-3.5 text-sm leading-relaxed transition-colors sm:gap-3 sm:p-4 ${
                    isReading
                      ? "border border-emerald-400 bg-emerald-500/15 text-[#F4F4F5]"
                      : "bg-[#0C0E12] text-[#F4F4F5]"
                  }`}
                >
                  <div className="flex gap-2.5 sm:gap-3">
                    <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span>{step}</span>
                  </div>
                  {speechSupported && (
                    <button
                      type="button"
                      aria-label={`Read step ${idx + 1} aloud`}
                      onClick={() => handleSpeakSegment(`do-${idx}`)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#242933] bg-[#13161C] text-[#94A3B8] hover:border-emerald-500/40 hover:text-emerald-300"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <section className="rounded-2xl border border-red-500/35 bg-[#13161C] p-4 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <Ban className="h-5 w-5 text-red-400" />
            <h3 className="text-base font-bold uppercase tracking-wide text-red-400">
              {language === "hi" ? "क्या न करें (DON'T)" : "What NOT To Do"}
            </h3>
          </div>
          <ol className="space-y-3">
            {localizedTopic.dontSteps.map((step, idx) => {
              const isReading = activeSpeechSegment === `dont-${idx}`;
              return (
                <li
                  key={idx}
                  className={`flex items-start justify-between gap-2.5 rounded-xl p-3.5 text-sm leading-relaxed transition-colors sm:gap-3 sm:p-4 ${
                    isReading
                      ? "border border-red-400 bg-red-500/15 text-[#F4F4F5]"
                      : "bg-[#0C0E12] text-[#F4F4F5]"
                  }`}
                >
                  <div className="flex gap-2.5 sm:gap-3">
                    <span className="font-mono text-sm font-bold text-red-400 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span>{step}</span>
                  </div>
                  {speechSupported && (
                    <button
                      type="button"
                      aria-label={`Read warning ${idx + 1} aloud`}
                      onClick={() => handleSpeakSegment(`dont-${idx}`)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#242933] bg-[#13161C] text-[#94A3B8] hover:border-red-500/40 hover:text-red-300"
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
