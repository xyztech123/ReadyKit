import { FIRST_AID_TOPICS } from "@/lib/first-aid-data";
import { WEBSITE_KB, type WebsiteKbEntry } from "@/lib/readykit-ai-kb";
import {
  calculatePurificationDose,
  calculateSurvivalMetrics,
  getChecklistForScenario,
} from "@/lib/survival-math";
import type {
  DisasterScenario,
  HouseholdProfile,
  MedicalIdProfile,
  ModuleTab,
  WaterClarity,
} from "@/types/aapda";

export interface AiAction {
  label: string;
  kind: "tab" | "first-aid" | "tel";
  tab?: ModuleTab;
  firstAidTopicId?: string;
  tel?: string;
}

export interface SavedContactSnapshot {
  label: string;
  phone: string;
}

export interface LightningStrikeSnapshot {
  seconds: number;
  meters: number;
  km: number;
}

export interface AiContextSnapshot {
  household?: HouseholdProfile | null;
  medical?: MedicalIdProfile | null;
  savedContacts?: SavedContactSnapshot[] | null;
  recentStrikes?: LightningStrikeSnapshot[] | null;
}

export interface AiReply {
  text: string;
  source: "offline" | "gemini";
  detectedLang: "en" | "hi";
  actions: AiAction[];
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export const QUICK_AI_PROMPTS: { label: string; prompt: string }[] = [
  { label: "What is ReadyKit?", prompt: "What is ReadyKit and how does it work offline?" },
  { label: "Snakebite steps?", prompt: "What should I do for a snakebite right now?" },
  { label: "15L muddy water drops?", prompt: "How many chlorine drops for 15L muddy water?" },
  { label: "5 people 3 days plan?", prompt: "Calculate water and food for 5 people for 3 days" },
  { label: "Lightning 6 sec away?", prompt: "Lightning flash and thunder 6 seconds apart — how close?" },
];

const DEFAULT_HOUSEHOLD_FALLBACK: HouseholdProfile = {
  adults: 2,
  children: 1,
  elderly: 1,
  scenario: "flood",
  days: 3,
};

const SPEED_OF_SOUND_MPS = 343;

const TOPIC_KEYWORDS: Record<string, string[]> = {
  "electric-shock": [
    "electric shock",
    "electric",
    "shock",
    "electrocution",
    "live wire",
    "wiring",
    "electric current",
    "current lag",
    "bijli lag",
    "bijli ka jhatka",
    "bijli ka karant",
    "karant",
    "jhatka",
    "करंट",
    "बिजली का झटका",
    "झटका",
  ],
  heatstroke: [
    "heatstroke",
    "heat stroke",
    "sunstroke",
    "heat exhaustion",
    "heat wave",
    "heatwave",
    "loo",
    "garmi",
    "लू",
    "गर्मी",
    "हीटस्ट्रोक",
  ],
  snakebite: [
    "snakebite",
    "snake bite",
    "snake",
    "venom",
    "cobra",
    "viper",
    "krait",
    "saap",
    "saamp",
    "samp",
    "सांप",
    "साँप",
  ],
  "floodwater-wound": [
    "floodwater",
    "flood wound",
    "wound",
    "cut",
    "deep cut",
    "infection",
    "bleed",
    "bleeding",
    "blood loss",
    "injury",
    "ghav",
    "khoon",
    "chot",
    "घाव",
    "संक्रमण",
    "खून",
    "चोट",
  ],
  choking: [
    "choke",
    "choking",
    "heimlich",
    "airway",
    "swallow",
    "food stuck",
    "gala",
    "gale",
    "atak",
    "fansa",
    "अटक",
    "गला",
    "गले",
    "गले में",
    "खाना अटक",
    "खाना फंस",
    "सांस रुक",
    "दम घुट",
  ],
  "trapped-debris": [
    "trapped",
    "debris",
    "rubble",
    "collapsed",
    "crush",
    "buried",
    "malba",
    "malbe",
    "daba",
    "dabe",
    "मलबे",
    "मलबा",
    "दब",
  ],
  "unconscious-cpr": [
    "cpr",
    "unconscious",
    "not breathing",
    "no pulse",
    "fainted",
    "faint",
    "dizzy",
    "passed out",
    "cardiac arrest",
    "behosh",
    "behoshi",
    "saans nahi",
    "बेहोश",
    "सांस नहीं",
    "सीपीआर",
  ],
  "broken-bone": [
    "broken bone",
    "broken arm",
    "broken leg",
    "fracture",
    "bone",
    "splint",
    "sprain",
    "haddi",
    "toot",
    "tooti",
    "हड्डी",
    "फ्रैक्चर",
  ],
  "gas-smoke": [
    "gas leak",
    "gas",
    "lpg",
    "cylinder",
    "smoke",
    "suffocation",
    "suffocating",
    "carbon monoxide",
    "dhua",
    "dhuva",
    "dhuan",
    "गैस",
    "धुआं",
    "धुएं",
    "सिलेंडर",
  ],
  "chest-pain": [
    "chest pain",
    "heart attack",
    "cardiac",
    "angina",
    "seene me dard",
    "seena",
    "seene",
    "chhati",
    "dil ka daura",
    "dil me dard",
    "सीने",
    "दिल का दौरा",
    "हार्ट अटैक",
  ],
};

const STOP_WORDS = new Set([
  "the",
  "is",
  "are",
  "was",
  "were",
  "a",
  "an",
  "to",
  "in",
  "on",
  "at",
  "of",
  "for",
  "from",
  "by",
  "with",
  "and",
  "or",
  "how",
  "can",
  "i",
  "we",
  "you",
  "my",
  "do",
  "does",
  "did",
  "what",
  "which",
  "where",
  "when",
  "why",
  "who",
  "this",
  "that",
  "it",
  "its",
  "about",
  "tell",
  "me",
  "please",
  "explain",
  "kya",
  "hai",
  "kaise",
  "karu",
  "kare",
  "batao",
  "bata",
]);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasKeyword(lower: string, keyword: string): boolean {
  if (/[^\u0000-\u007F]/.test(keyword) || /^\W|\W$/.test(keyword)) {
    return lower.includes(keyword);
  }
  const pattern = new RegExp(`\\b${escapeRegex(keyword)}\\b`, "i");
  return pattern.test(lower);
}

function stemToken(word: string): string {
  if (/[^\u0000-\u007F]/.test(word) || /^\d/.test(word) || word.length <= 3) {
    return word;
  }
  if (word.endsWith("ies") && word.length > 4) {
    return `${word.slice(0, -3)}y`;
  }
  if (/(?:sh|ch|x|z)es$/.test(word) && word.length > 4) {
    return word.slice(0, -2);
  }
  if (
    word.endsWith("s") &&
    !word.endsWith("ss") &&
    !word.endsWith("us") &&
    !word.endsWith("is")
  ) {
    return word.slice(0, -1);
  }
  return word;
}

function detectLanguage(query: string): "en" | "hi" {
  return /[\u0900-\u097F]/.test(query) ? "hi" : "en";
}

function isHinglish(lower: string): boolean {
  return /\b(kya|kaise|kitna|kitne|kitni|karu|kare|pani|paani|ganda|boond|saap|saamp|bijli|behosh|saans|madad|bachao|haddi|gala|gale|seene|dard|chamak|badal|mera|meri|batao|bata|jal|doob|kutta|kutte|bhukamp|baadh|badh|toofan|tufan|dast|ulti)\b/.test(
    lower
  );
}

function findBestFirstAidTopicId(lower: string): string | null {
  let bestId: string | null = null;
  let bestScore = 0;

  for (const [topicId, keywords] of Object.entries(TOPIC_KEYWORDS)) {
    let score = 0;
    for (const kw of keywords) {
      if (hasKeyword(lower, kw)) {
        score += kw.includes(" ") ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = topicId;
    }
  }

  return bestScore > 0 ? bestId : null;
}

function matchesKbTerm(
  lower: string,
  tokens: string[],
  tokenStems: Set<string>,
  term: string
): boolean {
  if (tokens.includes(term) || hasKeyword(lower, term)) {
    return true;
  }
  if (!term.includes(" ") && !/[^\u0000-\u007F]/.test(term)) {
    return tokenStems.has(stemToken(term));
  }
  return false;
}

function normalizeQueryForMatching(lower: string): string {
  return lower
    .replace(/\bdoesn['’]?t\b/g, "does not")
    .replace(/\bcan['’]?t\b/g, "can not")
    .replace(/\bdon['’]?t\b/g, "do not")
    .replace(/\bwon['’]?t\b/g, "will not")
    .replace(/\bwhr\b/g, "where")
    .replace(/\bcalc\b/g, "calculate")
    .replace(/\binfo\b/g, "information")
    .replace(/\bpurifying\b/g, "purify")
    .replace(/\bbleaching\b/g, "bleach")
    .replace(/\bcharging\b/g, "power")
    .replace(/\bcontact no\b/g, "contact number")
    .replace(/\bnos\b/g, "numbers")
    .replace(/\bfirstaid\b/g, "first aid")
    .replace(/\b(?:wifi|net)\b/g, "internet");
}

function scoreWebsiteKb(rawLower: string): { entry: WebsiteKbEntry; score: number } | null {
  const lower = normalizeQueryForMatching(rawLower);
  const tokens = lower
    .replace(/[^\w\s\u0900-\u097F-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
  const tokenStems = new Set(tokens.map(stemToken));

  let bestEntry: WebsiteKbEntry | null = null;
  let bestScore = 0;

  for (const entry of WEBSITE_KB) {
    let score = 0;

    for (const phrase of entry.phrases) {
      if (lower.includes(phrase)) {
        score += 6;
      }
    }

    const matchedKeywordStems = new Set<string>();
    for (const kw of entry.keywords) {
      const key = stemToken(kw);
      if (!matchedKeywordStems.has(key) && matchesKbTerm(lower, tokens, tokenStems, kw)) {
        matchedKeywordStems.add(key);
        score += 3;
      }
    }

    if (entry.contextKeywords && entry.contextKeywords.length > 0) {
      const matchedContextStems = new Set<string>();
      for (const ck of entry.contextKeywords) {
        const key = stemToken(ck);
        if (
          !matchedKeywordStems.has(key) &&
          !matchedContextStems.has(key) &&
          matchesKbTerm(lower, tokens, tokenStems, ck)
        ) {
          matchedContextStems.add(key);
          score += 1;
        }
      }
    }

    if (entry.antiKeywords && entry.antiKeywords.length > 0) {
      const matchedAntiStems = new Set<string>();
      for (const anti of entry.antiKeywords) {
        const key = stemToken(anti);
        if (!matchedAntiStems.has(key) && matchesKbTerm(lower, tokens, tokenStems, anti)) {
          matchedAntiStems.add(key);
          score -= 6;
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  return bestEntry && bestScore >= 3 ? { entry: bestEntry, score: bestScore } : null;
}

function extractFirstNumber(text: string): number | null {
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function extractLightningSeconds(clean: string, lower: string): number | null {
  const isMetaRule =
    /\b(what is|how does|explain|rule|rules|formula|science|30-30|30\/30|30 30)\b/i.test(lower) &&
    !/\b(apart|delay|took|timed|measured|count|counted)\b/i.test(lower);
  if (isMetaRule) {
    return null;
  }

  const explicit = clean.match(
    /(\d+(?:\.\d+)?)\s*(?:(?:s|sec|secs|second|seconds)\b|सेकंड)/i
  );
  if (explicit) {
    const val = Number(explicit[1]);
    return Number.isFinite(val) && val > 0 && val <= 180 ? val : null;
  }

  const sanitized = clean
    .replace(/30\s*[-/\s]\s*30/g, " ")
    .replace(/\b343\b/g, " ")
    .replace(/\b2\s*[- ]\s*tap\b/gi, " ")
    .replace(/\b0\s*[- ]\s*15\b/g, " ")
    .replace(/\bstep\s*6\b/gi, " ");

  if (
    /\b(what is|how does|explain|rule|rules|formula|why|science|zone|zones|green|yellow|red|last|recent|history|previous|timer|tap|gauge|strike|strikes|trend|physics|tracker|module|minute|minutes|km|meter|meters)\b/i.test(
      lower
    )
  ) {
    return null;
  }

  const standalone = extractFirstNumber(sanitized);
  if (standalone !== null && standalone <= 180) {
    return standalone;
  }
  return null;
}

function formatMedicalSummary(
  med: MedicalIdProfile,
  savedContacts: SavedContactSnapshot[] | null | undefined,
  hi: boolean
): AiReply {
  const hasName = Boolean((med.fullName ?? "").trim());
  const hasPhone = Boolean((med.emergencyPhone ?? "").trim());
  if (!hasName && !hasPhone) {
    return {
      text: hi
        ? "अभी आपका Offline Medical ID कार्ड भरा नहीं गया है। Offline QR ID टैब में अपना नाम, ब्लड ग्रुप, एलर्जी और इमरजेंसी नंबर सेव करें ताकि बिना इंटरनेट भी स्कैन हो सके।"
        : "Your Offline Medical ID is not filled yet. Add your name, blood group, allergies, medications, and ICE emergency phone in Offline QR ID so rescuers can scan it even in Airplane Mode.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [{ label: hi ? "QR ID खोलें" : "Open Offline QR ID", kind: "tab", tab: "medical-id" }],
    };
  }

  const name = (med.fullName ?? "").trim() || "Not specified";
  const age = (med.age ?? "").trim();
  const gender = (med.gender ?? "").trim();
  const ageGender = [age ? `${age}${hi ? " वर्ष" : " yrs"}` : "", gender]
    .filter(Boolean)
    .join(", ");
  const blood = med.bloodGroup || "O+";
  const allergies = (med.allergies ?? "").trim() || (hi ? "कोई नहीं" : "None reported");
  const meds = (med.medications ?? "").trim() || (hi ? "कोई नहीं" : "None reported");
  const ice = (med.emergencyContactName ?? "").trim() || "ICE 1";
  const phone = (med.emergencyPhone ?? "").trim() || "N/A";
  const secondary = (med.secondaryContact ?? "").trim();
  const loc = (med.location ?? "").trim() || "N/A";

  const lines = hi
    ? [
        "आपका सेव किया हुआ Offline Medical ID:",
        `• नाम: ${name}${ageGender ? ` (${ageGender})` : ""} · ब्लड ग्रुप: ${blood}`,
        `• एलर्जी: ${allergies}`,
        `• दवाइयां: ${meds}`,
        `• इमरजेंसी संपर्क 1: ${ice} (${phone})`,
        ...(secondary ? [`• बैकअप संपर्क 2 (ICE 2): ${secondary}`] : []),
        `• स्थान: ${loc}`,
      ]
    : [
        "Saved Offline Medical ID:",
        `• Name: ${name}${ageGender ? ` (${ageGender})` : ""} · Blood Group: ${blood}`,
        `• Allergies: ${allergies}`,
        `• Medications: ${meds}`,
        `• Primary ICE: ${ice} (${phone})`,
        ...(secondary ? [`• Secondary ICE: ${secondary}`] : []),
        `• Location: ${loc}`,
      ];

  if (savedContacts && savedContacts.length > 0) {
    const contactStr = savedContacts.map((c) => `${c.label} (${c.phone})`).join(", ");
    lines.push(hi ? `• सेव व्यक्तिगत नंबर: ${contactStr}` : `• Personal Numbers: ${contactStr}`);
  }

  return {
    text: lines.join("\n"),
    source: "offline",
    detectedLang: hi ? "hi" : "en",
    actions: [{ label: hi ? "QR ID देखें" : "Open Offline QR ID", kind: "tab", tab: "medical-id" }],
  };
}

function tryLiveStateQuery(
  lower: string,
  hi: boolean,
  context?: AiContextSnapshot
): AiReply | null {
  // 1. Recent lightning strikes history
  if (
    (/(?:last|recent|previous|latest|saved)\b.*\b(?:strike|strikes|lightning)\b|\b(?:storm history|lightning history)\b/.test(
      lower
    ) ||
      /(आखिरी|पिछला|ताजा).*(बिजली|स्ट्राइक)/.test(lower)) &&
    !/\b(how does|what is|explain|badge|zones|red|yellow|green|trend)\b/.test(lower)
  ) {
    const strikes = context?.recentStrikes ?? [];
    if (strikes.length === 0) {
      return {
        text: hi
          ? "अभी तक कोई बिजली की दूरी रिकॉर्ड नहीं हुई है। Lightning टैब खोलकर चमक पर Start और गरज पर Stop दबाकर अपना पहला स्ट्राइक सेव करें।"
          : "No lightning strikes recorded yet on this device. Open the Lightning tab and use the 2-tap timer (flash -> thunder) to log your first storm distance.",
        source: "offline",
        detectedLang: hi ? "hi" : "en",
        actions: [{ label: "Open Lightning Tracker", kind: "tab", tab: "lightning" }],
      };
    }

    const latest = strikes[0];
    const prev = strikes[1];
    const zone =
      latest.km < 5 ? "DANGER (< 5 km)" : latest.km < 10 ? "CAUTION (5–10 km)" : "DISTANT (≥ 10 km)";
    let trendNote = "";
    if (prev) {
      const delta = latest.km - prev.km;
      trendNote =
        delta <= -0.3
          ? "\n• Trend: Getting Closer than the previous strike"
          : delta >= 0.3
          ? "\n• Trend: Moving Away from the previous strike"
          : "\n• Trend: Steady Distance compared to previous strike";
    }

    return {
      text: hi
        ? `आखिरी रिकॉर्ड की गई बिजली की दूरी:\n• समय अंतर: ${latest.seconds}s → ${Math.round(latest.meters)} m (${latest.km.toFixed(2)} km)\n• जोन: ${zone}\n• कुल सेव रिकॉर्ड: ${strikes.length}`
        : `Most Recent Recorded Lightning Strike:\n• Distance: ${latest.km.toFixed(2)} km (${Math.round(latest.meters)} m) · ${latest.seconds}s flash-to-thunder\n• Status: ${zone}${trendNote}\n• History saved: ${strikes.length} strike${strikes.length === 1 ? "" : "s"}`,
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [{ label: "Open Lightning Tracker", kind: "tab", tab: "lightning" }],
    };
  }

  // 2. Personal Medical ID (checked before saved contacts when medical/blood keywords are present)
  if (
    /\b(my blood|my allergy|my allergies|my medicine|my medicines|my medications|my medical id|my qr id|saved medical id|saved qr id|show medical id|show my qr|my name|my age|my details|my info|my location|who am i|show id|saved id|mera naam|meri jankari|blood group|blood type)\b/.test(
      lower
    ) ||
    /\b(?:my|saved)\b.*\b(?:medical id|qr id|blood group|allergies|medications|medicines)\b/.test(
      lower
    ) ||
    /(मेरा ब्लड|ब्लड ग्रुप|मेरी एलर्जी|मेरी दवाई|मेरा नाम|मेरी जानकारी)/.test(lower)
  ) {
    if (
      !/\b(photo|print|png|download|step 1|step 2|reed-solomon|ecc|how does qr|how does medical|uploaded|upload|server|stored|private|privacy|reset|clear|delete|sample|demo|wallpaper|lock screen)\b/.test(
        lower
      )
    ) {
      return formatMedicalSummary(
        context?.medical ?? {
          fullName: "",
          age: "",
          bloodGroup: "O+",
          allergies: "",
          emergencyContactName: "",
          emergencyPhone: "",
          location: "",
        },
        context?.savedContacts,
        hi
      );
    }
  }

  // 3. Saved personal contacts & secondary ICE
  if (
    (/\b(my contacts|saved contacts|my personal numbers|my saved numbers|secondary contact|ice number|ice 2|who to call in my profile)\b/.test(
      lower
    ) ||
      (/\b(personal numbers|personal number|saved numbers)\b/.test(lower) &&
        !/\b(how|add|qr|tel|scan|copy|feature|module|explain|what is)\b/.test(lower)))
  ) {
    const med = context?.medical;
    const saved = context?.savedContacts ?? [];
    const lines: string[] = [];

    if (med && ((med.emergencyContactName ?? "").trim() || (med.emergencyPhone ?? "").trim())) {
      lines.push(
        `• Primary ICE (Medical ID): ${med.emergencyContactName || "ICE 1"} — ${med.emergencyPhone || "N/A"}`
      );
    }
    if (med && (med.secondaryContact ?? "").trim()) {
      lines.push(`• Secondary ICE (Medical ID): ${med.secondaryContact}`);
    }
    for (const c of saved) {
      lines.push(`• Personal Number: ${c.label} — ${c.phone}`);
    }

    if (lines.length === 0) {
      return {
        text: hi
          ? "अभी कोई व्यक्तिगत इमरजेंसी नंबर सेव नहीं है। Emergency Calls में Personal Numbers जोड़ें या Offline QR ID में ICE संपर्क भरें।"
          : "No personal emergency contacts saved yet. Add family/doctor numbers in Emergency Calls -> Personal Numbers, or set ICE 1 & ICE 2 inside Offline QR ID.",
        source: "offline",
        detectedLang: hi ? "hi" : "en",
        actions: [
          { label: "Emergency Calls", kind: "tab", tab: "emergency-calls" },
          { label: "Offline QR ID", kind: "tab", tab: "medical-id" },
        ],
      };
    }

    return {
      text: `${hi ? "आपके सेव किए गए इमरजेंसी संपर्क:" : "Your Saved Emergency Contacts:"}\n${lines.join("\n")}`,
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        { label: "Emergency Calls", kind: "tab", tab: "emergency-calls" },
        { label: "Offline QR ID", kind: "tab", tab: "medical-id" },
      ],
    };
  }

  // 4. Saved Household Setup
  if (
    /\bmy\b.*\b(?:household|setup|family setup)\b|\b(?:current scenario|saved family|how many people in my family)\b/.test(
      lower
    ) ||
    /(मेरा परिवार|सेव परिवार)/.test(lower)
  ) {
    const h = context?.household ?? DEFAULT_HOUSEHOLD_FALLBACK;
    const m = calculateSurvivalMetrics(h);
    return {
      text: hi
        ? `आपका सेव किया हुआ परिवार प्रोफ़ाइल (${h.scenario}, ${h.days} दिन):\n• सदस्य: ${h.adults} वयस्क, ${h.children} बच्चे, ${h.elderly} बुजुर्ग (कुल ${m.totalPersons})\n• कुल पानी: ${m.drinkingWaterLiters} L पीने + ${m.hygieneWaterLiters} L स्वच्छता\n• भोजन: ${m.foodKcal.toLocaleString()} kcal · ORS: ${m.orsPackets} · पावर: ${m.backupPowerMah.toLocaleString()} mAh`
        : `Your Saved Household Setup (${h.scenario.toUpperCase()} · ${h.days} day${h.days === 1 ? "" : "s"}):\n• Members: ${h.adults} adult${h.adults === 1 ? "" : "s"}, ${h.children} child${h.children === 1 ? "" : "ren"}, ${h.elderly} elderly (${m.totalPersons} total)\n• Water Needed: ${m.drinkingWaterLiters} L drinking + ${m.hygieneWaterLiters} L hygiene\n• Food & Gear: ${m.foodKcal.toLocaleString()} kcal · ${m.orsPackets} ORS sachets · ${m.backupPowerMah.toLocaleString()} mAh`,
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [{ label: "Open Survival Calculator", kind: "tab", tab: "survival" }],
    };
  }

  return null;
}

function tryCommonEmergencyGuidance(
  lower: string,
  hi: boolean,
  hinglish: boolean
): AiReply | null {
  // ORS homemade recipe / dehydration
  if (
    (/\b(ors|dehydration|dehydrated|diarrhea|diarrhoea|loose motion|vomiting|dast|ulti|paani ki kami|pani ki kami)\b/.test(
      lower
    ) ||
      /(डिहाइड्रेशन|दस्त|उल्टी|ओआरएस)/.test(lower)) &&
    !/\b(people|person|persons|member|members|family|packet|packets|sachet|sachets|days|formula|power|mah|backup)\b/.test(
      lower
    )
  ) {
    return {
      text: hi
        ? "ORS बनाने की सही विधि (WHO मानक) व डिहाइड्रेशन उपाय:\n1. 1 लीटर साफ/उबले हुए ठंडे पानी में 6 चम्मच (level tsp) चीनी और आधा (1/2) चम्मच नमक पूरी तरह घोलें (अतिरिक्त सामग्री न मिलाएं)।\n2. हर कुछ मिनट में थोड़ा-थोड़ा पिलाएं; उल्टी हो तो 10 मिनट रुककर फिर घूंट-घूंट दें।\n3. चेतावनी: यदि मरीज बेहोश हो, आंखें धंस जाएं या पेशाब बंद हो तो तुरंत 108 पर कॉल करें।"
        : "Homemade ORS Recipe (WHO Standard) & Dehydration Care:\n1. Mix exactly 6 level teaspoons sugar + 1/2 level teaspoon salt into 1 liter of clean boiled/chlorinated water until dissolved (never exceed salt).\n2. Sip small amounts frequently; if vomiting occurs, wait 10 min then resume small sips.\n3. Call 108 immediately if confused, unable to keep fluids down, or eyes are sunken.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        { label: "Open Water Purifier", kind: "tab", tab: "survival" },
        { label: "Call 108", kind: "tel", tel: "108" },
      ],
    };
  }

  // Burns & Scalds
  if (
    /\b(burn|burns|burned|burnt|scald|scalded|hot water burn|fire burn|jal gaya|jalne|jale|aag se jal)\b/.test(
      lower
    ) ||
    /(जल गया|जलने|आग से जल|जले पर)/.test(lower)
  ) {
    return {
      text: hi
        ? "जलने (Burns) पर तुरंत प्राथमिक उपचार:\n1. जले हुए हिस्से को 15–20 मिनट तक साफ ठंडे बहते पानी के नीचे रखें।\n2. सूजन आने से पहले अंगूठी, घड़ी या ढीले कपड़े हटाएं (चिपके हुए कपड़े न खींचें)।\n3. साफ सूती कपड़ा या क्लिंग फिल्म हल्के से ढकें।\nसावधानी: बर्फ, टूथपेस्ट, घी, मक्खन, तेल या हल्दी कभी न लगाएं। चेहरा/हाथ/बड़े छाले या बिजली से जलने पर 108 कॉल करें।"
        : "Burns & Scalds — Immediate First-Aid:\n1. Cool the burn under clean running cool (not icy) water for 15–20 minutes.\n2. Gently remove rings, watches, or tight items before swelling starts (never peel stuck clothing).\n3. Cover loosely with a clean non-fluffy cloth or plastic wrap.\nWarning: NEVER apply ice, toothpaste, butter, oil, or turmeric. Call 108 for deep, large, face, chemical, or electrical burns.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        { label: "Voice First-Aid", kind: "tab", tab: "first-aid" },
        { label: "Call 108", kind: "tel", tel: "108" },
      ],
    };
  }

  // Drowning / Water Rescue
  if (
    /\b(drown|drowning|submerged|fell in water|doob|doobna|doobne|paani me doob|pani me doob)\b/.test(
      lower
    ) ||
    /(डूब|पानी में डूब)/.test(lower)
  ) {
    return {
      text: hi
        ? "डूबने (Drowning) पर तुरंत कदम:\n1. तेज बहाव में खुद न कूदें — रस्सी, डंडा या ट्यूब फेंककर बाहर खींचें।\n2. सांस व नब्ज़ जांचें; सांस न चलने पर तुरंत CPR शुरू करें और 108 कॉल करें।\n3. गीले कपड़े हटाकर कंबल से गर्म रखें; पेट दबाकर पानी निकालने की कोशिश न करें।"
        : "Drowning Emergency — Immediate Steps:\n1. Reach or throw a rope/stick/flotation aid — do NOT enter fast flood currents yourself.\n2. Check responsiveness & breathing: if not breathing, start CPR immediately (chest compressions + rescue breaths) and call 108.\n3. Remove wet clothes and keep warm; NEVER push on the stomach to drain water.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        {
          label: hi ? "CPR गाइड खोलें" : "Open Unconscious & CPR Guide",
          kind: "first-aid",
          tab: "first-aid",
          firstAidTopicId: "unconscious-cpr",
        },
        { label: "Call 108", kind: "tel", tel: "108" },
      ],
    };
  }

  // Dog / Scorpion / Insect Bite (non-snake)
  if (
    (/\b(dog bite|animal bite|rabies|scorpion|bee sting|wasp|insect bite|kutta|kutte|bichhoo|bichhu|madhumakhi|keeda)\b/.test(
      lower
    ) ||
      /(कुत्ते ने काट|बिच्छू|मधुमक्खी|कीड़े ने)/.test(lower)) &&
    !/snake|saap|saamp|सांप|साँप/.test(lower)
  ) {
    return {
      text: hi
        ? "कुत्ते/बिच्छू/कीड़े के काटने पर प्राथमिक उपचार:\n1. घाव को कम से कम 15 मिनट तक साबुन और साफ बहते पानी से अच्छी तरह धोएं।\n2. मधुमक्खी का डंक दिखे तो कार्ड के किनारे से खुरचकर निकालें (चिमटी से न दबाएं)।\n3. सावधानी: मिट्टी, मिर्च, गोबर या हल्दी न लगाएं। कुत्ते के काटने पर एंटी-रेबीज टीके और सांस फूलने पर तुरंत 108 पर जाएं।"
        : "Animal / Scorpion / Insect Bite — First-Aid:\n1. Wash the bite thoroughly with soap and running water for at least 15 minutes.\n2. For bee stings, scrape the stinger sideways with a card edge (avoid squeezing venom sac).\n3. Warning: NEVER apply chilli, turmeric, mud, or cow dung. Seek immediate anti-rabies care for dog bites or call 108 for severe swelling/breathing trouble.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        { label: "Open First-Aid Guides", kind: "tab", tab: "first-aid" },
        { label: "Call 108", kind: "tel", tel: "108" },
      ],
    };
  }

  // Live Disaster Action Protocols ("what to do during earthquake/flood/cyclone")
  if (
    (/\b(what to do|during|in a|in an|safety|survive|action|happening|kya kare|kya karu|kaise bache|bachav)\b/.test(
      lower
    ) ||
      /(क्या करें|कैसे बचें|बचाव)/.test(lower)) &&
    /\b(earthquake|quake|flood|floods|cyclone|storm|heatwave|landslide|bhukamp|baadh|badh|toofan|tufan)\b/.test(
      lower
    ) &&
    !/\b(kit|pack|go-bag|gobag|go bag|checklist|ration|water|food|scenario|scenarios|calculator|sphere|multiplier)\b/.test(
      lower
    )
  ) {
    if (/\b(earthquake|quake|bhukamp)\b/.test(lower)) {
      return {
        text: hi || hinglish
          ? "भूकंप (Earthquake) के दौरान तुरंत करें:\n1. DROP (जमीन पर झुकें), COVER (मजबूत मेज के नीचे सिर व गर्दन ढकें), HOLD ON (कंपन रुकने तक पकड़े रहें)।\n2. कांच, खिड़की, अलमारी व लिफ्ट से दूर रहें।\n3. कंपन रुकते ही गैस/बिजली बंद करें, सीढ़ियों से खुले मैदान में जाएं।"
          : "During an Earthquake — Immediate Survival Protocol:\n1. DROP to hands and knees, COVER head & neck under sturdy furniture (or against an interior wall), HOLD ON until shaking stops.\n2. Stay away from glass, shelves, elevators, and exterior walls.\n3. Once shaking stops, shut off gas/power, grab your Go-Bag, and use stairs to reach open ground.",
        source: "offline",
        detectedLang: hi ? "hi" : "en",
        actions: [{ label: "Open Earthquake Go-Bag", kind: "tab", tab: "survival" }],
      };
    }

    if (/\b(cyclone|storm|toofan|tufan)\b/.test(lower)) {
      return {
        text: hi || hinglish
          ? "चक्रवात (Cyclone) के दौरान सुरक्षा:\n1. घर के अंदर खिड़की-रहित मजबूत कमरे में रहें; मुख्य बिजली व गैस स्विच बंद रखें।\n2. तूफान की 'आंख' (अचानक शांति) में बाहर न निकलें — तेज हवा फिर लौट सकती है।\n3. Go-Bag, पावर बैंक, साफ पानी व Offline QR ID पास रखें।"
          : "During a Cyclone — Safety Protocol:\n1. Stay indoors in an interior, windowless room; unplug appliances and shut main gas.\n2. NEVER step outside during the calm 'eye' of the storm — winds return rapidly from the opposite direction.\n3. Keep Go-Bag, power bank, purified water, and Medical QR ID within reach.",
        source: "offline",
        detectedLang: hi ? "hi" : "en",
        actions: [
          { label: "Open Cyclone Go-Bag", kind: "tab", tab: "survival" },
          { label: "Call 1078 (NDRF)", kind: "tel", tel: "1078" },
        ],
      };
    }

    if (/\bheatwave\b/.test(lower)) {
      return {
        text: hi || hinglish
          ? "हीटवेव (Heatwave) के दौरान सुरक्षा:\n1. 12 से 4 बजे के बीच धूप से बचें, सिर ढकें और प्यास न होने पर भी पानी/ORS पिएं।\n2. चक्कर, तेज बुखार या पसीना रुकने पर तुरंत छाया में लेटाकर गीले कपड़े से शरीर ठंडा करें।\n3. गंभीर लक्षणों पर तुरंत 108 पर कॉल करें।"
          : "During a Heatwave — Safety Protocol:\n1. Stay indoors or in shade between 12 PM and 4 PM; drink water and ORS even before feeling thirsty.\n2. Wear light cotton clothing and cover your head with a damp cloth or hat.\n3. Cool anyone with dizziness or high body temp immediately with wet cloths and call 108.",
        source: "offline",
        detectedLang: hi ? "hi" : "en",
        actions: [
          {
            label: "Open Heatstroke Voice Guide",
            kind: "first-aid",
            tab: "first-aid",
            firstAidTopicId: "heatstroke",
          },
          { label: "Call 108", kind: "tel", tel: "108" },
        ],
      };
    }

    return {
      text: hi || hinglish
        ? "बाढ़ (Flood) के दौरान तुरंत सुरक्षा:\n1. तुरंत ऊंची व सुरक्षित जगह पर जाएं; मुख्य बिजली व गैस सप्लाई बंद करें।\n2. बहते बाढ़ के पानी में कभी न चलें और न गाड़ी चलाएं (15 cm पानी भी गिरा सकता है)।\n3. केवल उबला या क्लोरीन से शुद्ध पानी ही पिएं।"
        : "During a Flood — Immediate Safety Protocol:\n1. Move to higher ground immediately and switch off main electricity & gas before water enters.\n2. NEVER walk, swim, or drive through moving floodwater (just 15 cm can knock you off your feet).\n3. Drink only boiled or 5% NaOCl chlorinated water.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        { label: "Open Water Purifier", kind: "tab", tab: "survival" },
        { label: "Call 112", kind: "tel", tel: "112" },
      ],
    };
  }

  // Nosebleed
  if (
    /\b(nosebleed|nose bleed|bleeding nose|nak se khoon|naak se khoon)\b/.test(lower) ||
    /(नाक से खून|नकसीर)/.test(lower)
  ) {
    return {
      text: hi || hinglish
        ? "नाक से खून (Nosebleed / नकसीर) का प्राथमिक उपचार:\n1. सीधा बैठें और सिर को थोड़ा आगे (FORWARD) झुकाएं ताकि खून गले में न जाए।\n2. नाक के नरम हिस्से को 10–15 मिनट तक लगातार हल्के से दबाकर रखें और मुंह से सांस लें।\n3. सावधानी: सिर को पीछे न झुकाएं और नाक में कपड़ा/रुई न ठूंसें; 20 मिनट में न रुके तो 108 कॉल करें।"
        : "Nosebleed — Immediate First-Aid:\n1. Sit upright and lean slightly FORWARD (so blood drains forward instead of down your throat).\n2. Pinch the soft lower part of your nose firmly for 10–15 minutes while breathing through your mouth.\n3. Warning: NEVER tilt the head backward or pack tissue deep inside. Seek medical care or call 108 if bleeding continues past 20 minutes.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        { label: "Voice First-Aid", kind: "tab", tab: "first-aid" },
        { label: "Call 108", kind: "tel", tel: "108" },
      ],
    };
  }

  // Seizure / Fits
  if (
    /\b(seizure|seizures|fits|convulsion|convulsions|epilepsy|mirgi|daura)\b/.test(lower) ||
    /(मिर्गी|दौरा)/.test(lower)
  ) {
    return {
      text: hi || hinglish
        ? "मिर्गी या दौरा (Seizure / Fits) आने पर तुरंत करें:\n1. आसपास से नुकीली/कठोर वस्तुएं हटाएं और सिर के नीचे नरम कपड़ा/तकिया रखें।\n2. झटके रुकने के बाद व्यक्ति को एक करवट (recovery position) में लिटाएं ताकि सांस की नली खुली रहे।\n3. सावधानी: मुंह में चम्मच, उंगली या पानी कभी न डालें और व्यक्ति को जकड़कर न पकड़ें। 5 मिनट से ज्यादा चले तो तुरंत 108 कॉल करें।"
        : "Seizure / Fits — Immediate First-Aid:\n1. Clear sharp/hard objects nearby and cushion the person's head with something soft.\n2. Once jerking stops, gently turn them onto one side (recovery position) to keep the airway clear.\n3. Warning: NEVER restrain movements or put spoons, fingers, keys, or water into their mouth. Call 108 if a seizure lasts over 5 minutes or repeats.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        {
          label: hi ? "CPR गाइड खोलें" : "Open Unconscious & CPR Guide",
          kind: "first-aid",
          tab: "first-aid",
          firstAidTopicId: "unconscious-cpr",
        },
        { label: "Call 108", kind: "tel", tel: "108" },
      ],
    };
  }

  // Asthma Attack / Wheezing
  if (
    /\b(asthma|inhaler|wheezing|asthma attack|dama)\b/.test(lower) ||
    /(दमा|अस्थमा|इन्हेलर)/.test(lower)
  ) {
    return {
      text: hi || hinglish
        ? "अस्थमा / सांस फूलने (Asthma Attack) पर प्राथमिक उपचार:\n1. व्यक्ति को आराम से सीधा बैठाएं (लिटाएं नहीं) और ढीले कपड़े हल्के करें।\n2. उनका रिलीवर इन्हेलर (जैसे Salbutamol) शांत रहकर लेने में मदद करें।\n3. चेतावनी: धुएं/धूल से तुरंत दूर ले जाएं; यदि होंठ नीले पड़ें या इन्हेलर से आराम न मिले तो 108 पर कॉल करें।"
        : "Asthma Attack — Immediate First-Aid:\n1. Help the person sit upright calmly (never lay them flat) and loosen tight neck/chest clothing.\n2. Assist them with their prescribed reliever inhaler (e.g., salbutamol, 1 puff every 30–60 sec up to medical advice).\n3. Move away from dust/smoke triggers and call 108 urgently if lips turn bluish or breathing worsens.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        {
          label: "Open Gas/Smoke Breathing Guide",
          kind: "first-aid",
          tab: "first-aid",
          firstAidTopicId: "gas-smoke",
        },
        { label: "Call 108", kind: "tel", tel: "108" },
      ],
    };
  }

  // High Fever / Heat Exhaustion
  if (/\b(high fever|fever|bukhar|bukhaar)\b/.test(lower) || /(तेज बुखार|बुखार)/.test(lower)) {
    return {
      text: hi || hinglish
        ? "तेज बुखार (High Fever) पर प्राथमिक देखभाल:\n1. माथे, गर्दन व बगलों पर ताजे (गुनगुने/हल्के ठंडे) गीले कपड़े से स्पंज पट्टी करें।\n2. हल्के सूती कपड़े पहनाएं और थोड़ा-थोड़ा पानी या ORS पिलाते रहें।\n3. सावधानी: बर्फ के ठंडे पानी से न नहलाएं। 103 °F से ज्यादा बुखार, बेहोशी या दौरे पर तुरंत डॉक्टर/108 की मदद लें।"
        : "High Fever — Safe Care Steps:\n1. Sponge forehead, neck, armpits, and wrists with lukewarm/cool (never icy) damp cloths.\n2. Keep clothing light and hydrate frequently with clean water or ORS.\n3. Warning: Avoid ice baths or alcohol rubs; call 108 or seek urgent doctor care for >103 °F (39.4 °C), severe lethargy, rash, or confusion.",
      source: "offline",
      detectedLang: hi ? "hi" : "en",
      actions: [
        {
          label: "Open Heatstroke Voice Guide",
          kind: "first-aid",
          tab: "first-aid",
          firstAidTopicId: "heatstroke",
        },
        { label: "Call 108", kind: "tel", tel: "108" },
      ],
    };
  }

  return null;
}

function tryCustomRationCalculation(
  clean: string,
  lower: string,
  hi: boolean,
  context?: AiContextSnapshot,
  requireExplicitNumbers = false
): AiReply | null {
  const adultsMatch = clean.match(/(\d+)\s*(?:(?:adult|adults)\b|वयस्क)/i);
  const childrenMatch = clean.match(/(\d+)\s*(?:(?:child|children|kid|kids)\b|बच्चे|बच्चा)/i);
  const elderlyMatch = clean.match(/(\d+)\s*(?:(?:elder|elderly|senior|seniors)\b|बुजुर्ग)/i);
  const peopleMatch = clean.match(
    /(\d+)\s*(?:(?:people|person|persons|member|members|family members|logo|logon)\b|लोग)/i
  );
  const daysMatch = clean.match(/(\d+)\s*(?:(?:day|days|din)\b|दिन)/i);

  const hasExplicitMembers = Boolean(adultsMatch || childrenMatch || elderlyMatch || peopleMatch);
  const hasDaysWithResource = Boolean(
    daysMatch && /(water|food|kit|stock|ration|pani|khana|पा)/.test(lower)
  );
  const hasSavedFamilyAsk =
    /\b(for my family|my family plan|my rations|my family water|calculate water and rations|family stock|parivar ka rashan)\b/.test(
      lower
    );

  if (requireExplicitNumbers && !hasExplicitMembers && !hasDaysWithResource && !hasSavedFamilyAsk) {
    return null;
  }

  const hasRatioKeywords =
    /\b(family|ration|rations|stock|supplies|survival plan|how much water|how much food|drinking water|hygiene water|food energy|kcal|calories|power bank|powerbank|mah|ors packet|ors packets|parivar|kitna pani|kitna khana)\b/.test(
      lower
    ) || /(राशन|परिवार|कितना पानी|कितना खाना|कितने पैकेट)/.test(lower);

  if (!hasRatioKeywords && !hasExplicitMembers && !hasDaysWithResource) {
    return null;
  }

  const baseProfile = context?.household ?? DEFAULT_HOUSEHOLD_FALLBACK;
  const scenario: DisasterScenario = /heatwave|heat wave|heat|लू|गर्मी/.test(lower)
    ? "heatwave"
    : /cyclone|तूफान/.test(lower)
    ? "cyclone"
    : /earthquake|quake|भूकंप/.test(lower)
    ? "earthquake"
    : /flood|बाढ़/.test(lower)
    ? "flood"
    : baseProfile.scenario;

  let customProfile: HouseholdProfile;
  let whoText: string;

  if (adultsMatch || childrenMatch || elderlyMatch) {
    const adults = adultsMatch ? Math.min(20, Math.max(0, Number(adultsMatch[1]))) : 0;
    const children = childrenMatch ? Math.min(20, Math.max(0, Number(childrenMatch[1]))) : 0;
    const elderly = elderlyMatch ? Math.min(20, Math.max(0, Number(elderlyMatch[1]))) : 0;
    const total = adults + children + elderly;
    customProfile = {
      adults: total > 0 ? adults : baseProfile.adults,
      children: total > 0 ? children : baseProfile.children,
      elderly: total > 0 ? elderly : baseProfile.elderly,
      scenario,
      days: daysMatch ? Math.min(7, Math.max(1, Number(daysMatch[1]))) : baseProfile.days,
    };
    whoText = `${customProfile.adults + customProfile.children + customProfile.elderly} family members`;
  } else if (peopleMatch) {
    const count = Math.min(25, Math.max(1, Number(peopleMatch[1])));
    customProfile = {
      adults: count,
      children: 0,
      elderly: 0,
      scenario,
      days: daysMatch ? Math.min(7, Math.max(1, Number(daysMatch[1]))) : baseProfile.days,
    };
    whoText = `${count} ${count === 1 ? "person" : "people"}`;
  } else {
    customProfile = {
      ...baseProfile,
      scenario,
      days: daysMatch ? Math.min(7, Math.max(1, Number(daysMatch[1]))) : baseProfile.days,
    };
    const total = customProfile.adults + customProfile.children + customProfile.elderly;
    whoText = hi
      ? `${total} सेव परिवार सदस्य`
      : `${total} saved family member${total === 1 ? "" : "s"}`;
  }

  const m = calculateSurvivalMetrics(customProfile);
  const days = Math.min(7, Math.max(1, customProfile.days));

  return {
    text: hi
      ? `${whoText} के लिए ${days} दिन (${customProfile.scenario}) का स्टॉक:\n• पीने का पानी: ${m.drinkingWaterLiters} L (${(m.drinkingWaterLiters / days).toFixed(1)} L/दिन)\n• साफ-सफाई पानी: ${m.hygieneWaterLiters} L\n• भोजन ऊर्जा: ${m.foodKcal.toLocaleString()} kcal\n• ORS पैकेट: ${m.orsPackets} · पावर बैंक: ${m.backupPowerMah.toLocaleString()} mAh`
      : `Survival Stock for ${whoText} · ${days} day${days === 1 ? "" : "s"} (${customProfile.scenario}):\n• Drinking Water: ${m.drinkingWaterLiters} L (${(m.drinkingWaterLiters / days).toFixed(1)} L/day)\n• Hygiene Water: ${m.hygieneWaterLiters} L total\n• Food Energy: ${m.foodKcal.toLocaleString()} kcal\n• ORS: ${m.orsPackets} sachets · Power Bank: ${m.backupPowerMah.toLocaleString()} mAh`,
    source: "offline",
    detectedLang: hi ? "hi" : "en",
    actions: [
      {
        label: hi ? "Survival कैलकुलेटर खोलें" : "Open Survival Calculator",
        kind: "tab",
        tab: "survival",
      },
    ],
  };
}

export function generateOfflineAiReply(
  query: string,
  context?: AiContextSnapshot
): AiReply {
  const clean = query.trim();
  const lower = clean.toLowerCase();
  const detectedLang = detectLanguage(clean);
  const hi = detectedLang === "hi";
  const hinglish = !hi && isHinglish(lower);

  if (!clean) {
    return {
      text: "Ask me about any ReadyKit module or website feature, first-aid emergency, water chlorine drops, family rations, lightning distance, or your saved Medical ID.",
      source: "offline",
      detectedLang: "en",
      actions: [{ label: "Voice First-Aid", kind: "tab", tab: "first-aid" }],
    };
  }

  // Pre-compute numeric calculator inputs
  const isStormContext =
    (/(lightning|thunder|thunderstorm|storm|bijli chamak|garaj|कड़क|बिजली चमक|गरज|गड़गड़ाहट)/.test(
      lower
    ) ||
      /\bflash\b/.test(lower) ||
      (/\bbijli\b/.test(lower) && /\b(dur|door|sec|secs|second|seconds|km)\b/.test(lower)) ||
      (/बिजली/.test(lower) && /(दूर|सेकंड|दूरी)/.test(lower))) &&
    !/\b(electric|current|wire|jhatka|karant|torch|flashlight|beacon|morse|sos|camera|led|ms|millisecond|milliseconds)\b|करंट|झटका/.test(
      lower
    );

  const lightningSec = isStormContext ? extractLightningSeconds(clean, lower) : null;

  const hasWaterVolumeInput = /(\d+(?:\.\d+)?)\s*(?:l\b|ltr\b|liter\b|liters\b|litre\b|litres\b|लीटर)/i.test(
    clean
  );
  const hasFamilyCountInput = /(\d+)\s*(?:people\b|person\b|persons\b|member\b|members\b|adult\b|adults\b|child\b|children\b|kid\b|kids\b|elderly\b|day\b|days\b|din\b|log\b|लोग|दिन)/i.test(
    lower
  );

  // 1. Lightning distance math when concrete seconds are provided
  if (lightningSec !== null) {
    const meters = lightningSec * SPEED_OF_SOUND_MPS;
    const km = meters / 1000;
    const status =
      km < 5
        ? hi || hinglish
          ? "खतरा (DANGER) — तुरंत किसी पक्की इमारत के अंदर जाएं!"
          : "DANGER — Go indoors immediately!"
        : km < 10
        ? hi || hinglish
          ? "सावधान (CAUTION) — सुरक्षित छत के नीचे शरण लें।"
          : "CAUTION — Seek shelter indoors."
        : hi || hinglish
        ? "दूर है (DISTANT) — अभी कम खतरा, पर मौसम पर नज़र रखें।"
        : "DISTANT — Lower risk right now, keep monitoring.";

    return {
      text: hi
        ? `बिजली की दूरी (${lightningSec} सेकंड अंतर):\n• सूत्र: ${lightningSec}s × 343 m/s = ${Math.round(meters)} मीटर (${km.toFixed(2)} km)\n• स्थिति: ${status}\n• नियम: आखिरी गड़गड़ाहट के 30 मिनट बाद तक बाहर न निकलें।`
        : `Lightning Distance (${lightningSec}s flash-to-thunder):\n• Formula: ${lightningSec}s × 343 m/s = ${Math.round(meters)} m (${km.toFixed(2)} km)\n• Status: ${status}\n• Safety: Wait 30 min after the last thunder before stepping out.`,
      source: "offline",
      detectedLang,
      actions: [
        {
          label: hi ? "Lightning ट्रैकर खोलें" : "Open Lightning Tracker",
          kind: "tab",
          tab: "lightning",
        },
      ],
    };
  }

  // 2. Water purification math when volume or direct purify action is requested
  const isWaterKbMeta =
    /\b(how does|what is|why|explain|formula|chemistry|unscented|scented|gel|soap|naocl|hypochlorite|ppm|timer|contact|smell|fallback|boiling time|method|tarika|which|what if|can i use|does boiling|chemical|chemicals|pesticide|pesticides|petrol|diesel|oil|fuel|metal|metals|alternative|alternatives|without bleach|without chlorine|no bleach|how long|color safe|colour safe|harpic|detergent)\b|5%|तरीका|बिना ब्लीच|कैसे साफ|कितनी देर/.test(
      lower
    );
  if (
    !hasFamilyCountInput &&
    ((/\b(water|pani|paani)\b|पानी/.test(lower) && hasWaterVolumeInput) ||
      (/\b(purify|purification|chlorine|bleach|drops|boil|boiling|muddy|cloudy|dirty water|clean water|boond)\b/.test(
        lower
      ) &&
        !(isWaterKbMeta && !hasWaterVolumeInput)))
  ) {
    const literMatch = clean.match(
      /(\d+(?:\.\d+)?)\s*(?:l\b|ltr\b|liter\b|liters\b|litre\b|litres\b|लीटर)/i
    );
    const liters = Math.max(
      1,
      Math.min(200, Math.round(literMatch ? Number(literMatch[1]) : extractFirstNumber(clean) ?? 10))
    );
    const clarity: WaterClarity = /(muddy|dirty|cloudy|flood|murky|ganda|gande|matmaila|गंद|गंदा|गंदे|गंदी|मटमैला|मटमैले|बाढ़)/.test(
      lower
    )
      ? "cloudy"
      : "clear";
    const dose = calculatePurificationDose(liters, clarity);

    return {
      text: hi
        ? `${dose.volumeLiters} लीटर ${clarity === "cloudy" ? "गंदे/मटमैले" : "साफ"} पानी को शुद्ध करने की विधि:\n• ${dose.requiresPreFiltration ? "पहले साफ सूती कपड़े से मिट्टी छान लें।\n• " : ""}5% सादा लिक्विड ब्लीच/क्लोरीन: ${dose.totalDrops} बूंदें (${dose.bleachMl} mL) डालें।\n• अच्छे से मिलाकर 30 मिनट इंतजार करें, फिर पिएं।\n• ब्लीच न होने पर: ${dose.rollingBoilMinutes} मिनट तक उबालकर ठंडा करें।`
        : `Water Purification for ${dose.volumeLiters} L (${clarity === "cloudy" ? "Muddy / Flood" : "Clear"}):\n• ${dose.requiresPreFiltration ? "First strain mud through a clean cotton cloth.\n• " : ""}Add ${dose.totalDrops} drops (${dose.bleachMl} mL) of plain unscented 5% liquid bleach.\n• Stir well and wait 30 minutes before drinking.\n• No bleach? Rolling boil for ${dose.rollingBoilMinutes} minute${dose.rollingBoilMinutes === 1 ? "" : "s"} and cool covered.`,
      source: "offline",
      detectedLang,
      actions: [
        {
          label: hi ? "Water Purifier खोलें" : "Open Water Purifier",
          kind: "tab",
          tab: "survival",
        },
      ],
    };
  }

  // 3. Explicit custom family ration math (e.g. "5 people 3 days", "2 adults 1 child 4 days heatwave", "my family plan")
  const isDaysLimitMeta =
    !/(\d+)\s*(?:people\b|person\b|persons\b|member\b|members\b|adult\b|adults\b|child\b|children\b|kid\b|kids\b|elderly\b|log\b|लोग)/i.test(
      clean
    ) && /\b(2 weeks|two weeks|14 days|10 days|more than 7|beyond 7|why.*7 days|max 7)\b/.test(lower);
  const explicitRations = isDaysLimitMeta
    ? null
    : tryCustomRationCalculation(clean, lower, hi, context, true);
  if (explicitRations) {
    return explicitRations;
  }

  // 4. Live user state queries (recent lightning strikes, saved contacts, household setup, Medical ID)
  const liveStateReply = tryLiveStateQuery(lower, hi, context);
  if (liveStateReply) {
    return liveStateReply;
  }

  // 5. High-confidence Website / UI / Science KB match (runs before generic tab fallbacks)
  const matchedTopicEarly = findBestFirstAidTopicId(lower);
  const strongKb = scoreWebsiteKb(lower);
  if (strongKb && (strongKb.score >= 5 || (!matchedTopicEarly && strongKb.score >= 3))) {
    // Allow clear emergencies, first-aid incidents, & scenario kit asks to hit their dedicated handlers
    const isOrsRecipeAsk =
      /\b(ors|dehydration|dehydrated|diarrhea|diarrhoea|loose motion|vomiting|dast|ulti)\b/.test(
        lower
      ) && !/\b(formula|sachet|sachets|packet|packets|power|mah|backup)\b/.test(lower);
    const isDisasterSafetyAsk =
      /\b(what to do|during|in a|in an|safety|survive|kya kare|kaise bache)\b/.test(lower) &&
      /\b(earthquake|quake|flood|floods|cyclone|storm|heatwave|bhukamp|baadh|toofan)\b/.test(
        lower
      ) &&
      !/\b(scenario|scenarios|calculator|sphere|multiplier|zones|30-30)\b/.test(lower);
    const isScenarioKitAsk =
      /\b(kit|pack|essentials)\b/.test(lower) &&
      /\b(flood|cyclone|earthquake|heatwave)\b/.test(lower) &&
      !/\b(go-bag|gobag|go bag|checklist|scenario|scenarios|calculator|sphere)\b/.test(lower);
    const isFirstAidIncident =
      Boolean(matchedTopicEarly) &&
      strongKb.entry.id !== "india-helplines" &&
      strongKb.entry.id !== "first-aid-snakebite-myths" &&
      strongKb.entry.id !== "first-aid-cpr-technique" &&
      strongKb.entry.id !== "first-aid-donts-safety" &&
      !/\b(topic|topics|voice|audio|speak|aloud|speech|speed|selector|how does|what is|features|tab|module)\b/.test(
        lower
      ) &&
      (strongKb.score < 6 || strongKb.entry.id === "rations-per-person");
    const isClearEmergency =
      /\b(burn|burns|burned|burnt|scald|drown|drowning|doob|dog bite|scorpion|bee sting|kutta|bichhoo|jal gaya|jalne|nosebleed|nose bleed|seizure|seizures|fits|mirgi|asthma|inhaler|wheezing|high fever|fever|bukhar)\b/.test(
        lower
      ) ||
      /(मिर्गी|दौरा|नाक से खून|नकसीर|दमा|अस्थमा|बुखार)/.test(lower) ||
      isOrsRecipeAsk ||
      isDisasterSafetyAsk ||
      isScenarioKitAsk ||
      isFirstAidIncident;

    if (!isClearEmergency || (strongKb.score >= 6 && !isFirstAidIncident)) {
      return {
        text: hi ? strongKb.entry.hi : strongKb.entry.en,
        source: "offline",
        detectedLang,
        actions: strongKb.entry.actions,
      };
    }
  }

  // 6. Common Everyday Emergencies (ORS recipe, Burns, Drowning, Animal/Insect Bites, Live Disaster Safety)
  const commonGuidance = tryCommonEmergencyGuidance(lower, hi, hinglish);
  if (commonGuidance) {
    return commonGuidance;
  }

  // 7. First-Aid triage & protocols (all 10 Voice First-Aid topics)
  if (matchedTopicEarly) {
    const topic = FIRST_AID_TOPICS.find((t) => t.id === matchedTopicEarly) ?? FIRST_AID_TOPICS[0];
    const localized = hi && topic.hi ? topic.hi : topic;
    const topDos = localized.doSteps.slice(0, 3).map((s, i) => `${i + 1}. ${s}`);
    const topDont = localized.dontSteps[0] ?? "";

    const header = hi
      ? `${localized.title} — तुरंत क्या करें:`
      : hinglish
      ? `${localized.title} (Immediate First-Aid):`
      : `${localized.title} — Immediate Steps:`;

    const text = [header, ...topDos, `${hi ? "सावधानी" : "Warning"}: ${topDont}`].join("\n");

    return {
      text,
      source: "offline",
      detectedLang,
      actions: [
        {
          label: hi ? `${localized.title} वॉइस गाइड` : `Open ${topic.title} Voice Guide`,
          kind: "first-aid",
          tab: "first-aid",
          firstAidTopicId: topic.id,
        },
        { label: "Call 108", kind: "tel", tel: "108" },
      ],
    };
  }

  // 8. General Family Rations (without explicit numbers)
  const generalRations = tryCustomRationCalculation(clean, lower, hi, context, false);
  if (generalRations) {
    return generalRations;
  }

  // 9. Disaster Go-Bag / Preparedness Checklist
  if (
    /\b(go-bag|gobag|go bag|kit|pack|checklist|prepare|preparedness|essentials|flood|cyclone|earthquake|heatwave)\b/.test(
      lower
    ) ||
    /(बाढ़|भूकंप|तैयारी|सामान|किट)/.test(lower)
  ) {
    const scenario: DisasterScenario = /cyclone|तूफान/.test(lower)
      ? "cyclone"
      : /earthquake|quake|भूकंप/.test(lower)
      ? "earthquake"
      : /heatwave|heat|लू/.test(lower)
      ? "heatwave"
      : context?.household?.scenario ?? "flood";
    const allItems = getChecklistForScenario(scenario);
    const scenarioSpecific = allItems.filter((it) => it.category === "Scenario").slice(0, 3);
    const coreItems = allItems.filter((it) => it.category !== "Scenario").slice(0, 2);
    const items = [...scenarioSpecific, ...coreItems];
    return {
      text: hi
        ? `${scenario.toUpperCase()} Go-Bag के मुख्य सामान:\n${items.map((it) => `• ${it.label}`).join("\n")}`
        : `Essential Go-Bag items for ${scenario.toUpperCase()}:\n${items.map((it) => `• ${it.label}`).join("\n")}`,
      source: "offline",
      detectedLang,
      actions: [{ label: "Open Go-Bag Checklist", kind: "tab", tab: "survival" }],
    };
  }

  // 10. Helplines, GPS SMS, SOS Signal
  if (
    /\b(help|helpline|helplines|emergency|sos|sms|gps|location|call|number|numbers|police|ambulance|fire|ndrf|whistle|torch|flashlight|beacon|112|108|101|100|1078)\b/.test(
      lower
    ) ||
    /(बचाओ|मदद|कॉल|नंबर|आपातकाल)/.test(lower)
  ) {
    return {
      text: hi
        ? "आपातकालीन नंबर व बचाव टूल:\n• 112: राष्ट्रीय आपातकाल | 108: एम्बुलेंस\n• 101: फायर | 100: पुलिस | 1078: NDRF\n• बिना इंटरनेट GPS स्थान + मेडिकल ID भेजने के लिए Emergency Calls में SOS SMS या अंधेरे में SOS Signal का उपयोग करें।"
        : "India Helplines (no data needed):\n• 112: National Emergency · 108: Ambulance\n• 101: Fire · 100: Police · 1078: NDRF\nUse Emergency Calls for Offline GPS + SOS SMS, or SOS Signal for loud whistle & flashing beacon.",
      source: "offline",
      detectedLang,
      actions: [
        { label: "Call 112", kind: "tel", tel: "112" },
        { label: "GPS & Emergency Calls", kind: "tab", tab: "emergency-calls" },
        { label: "SOS Signal", kind: "tab", tab: "sos-signal" },
      ],
    };
  }

  // 11. Token-weighted Website Knowledge Base catch-all before fallback
  if (strongKb) {
    return {
      text: hi ? strongKb.entry.hi : strongKb.entry.en,
      source: "offline",
      detectedLang,
      actions: strongKb.entry.actions,
    };
  }

  // 12. Friendly Greeting / Thanks
  if (
    /^(hi|hello|hey|namaste|hii+|good morning|good afternoon|good evening|thanks|thank you|thx|ok|okay)\b[!.\s]*$/i.test(
      clean
    ) ||
    /(नमस्ते|धन्यवाद|शुक्रिया)/.test(lower)
  ) {
    return {
      text: hi
        ? "नमस्ते! मैं ReadyKit AI हूँ (100% ऑफलाइन चलता है)। आप पूछ सकते हैं:\n• वेबसाइट व विज्ञान: 'ReadyKit क्या है?', 'यह ऑफलाइन कैसे चलता है?', '30-30 नियम क्या है?'\n• प्राथमिक उपचार: सांप काटना, जलना, करंट, CPR, ORS, भूकंप बचाव\n• गणना: '15L गंदा पानी', '5 लोग 3 दिन का राशन', 'lightning 6 sec'"
        : "Hi! I'm ReadyKit AI (100% offline-capable). Ask me anything like:\n• App & Science: 'What is ReadyKit?', 'How does QR ID work?', 'Explain the 30-30 rule'\n• First-Aid: snakebite, burns, choking, CPR, ORS recipe, earthquake safety\n• Live Calculations: '15L muddy water', '5 people 3 days', or 'lightning 6 sec'",
      source: "offline",
      detectedLang,
      actions: [
        { label: "Voice First-Aid", kind: "tab", tab: "first-aid" },
        { label: "Survival & Water", kind: "tab", tab: "survival" },
        { label: "Offline QR ID", kind: "tab", tab: "medical-id" },
      ],
    };
  }

  // 13. Smart Fallback
  return {
    text: hi
      ? "मैं ReadyKit की सभी सुविधाओं, विज्ञान व आपातकालीन उपायों पर ऑफलाइन मदद कर सकता हूँ। कृपया इनमें से पूछें:\n• वेबसाइट: 'ReadyKit क्या है?', 'डार्क मोड कैसे लगाएं?', '10 फर्स्ट-एड विषय'\n• फर्स्ट-एड: सांप काटना, करंट, जलना, दम घुटना, CPR, ORS\n• गणना व प्रोफ़ाइल: '10L गंदा पानी', '4 लोग 3 दिन', 'मेरा Medical ID', 'आखिरी बिजली स्ट्राइक'"
      : "I can answer detailed ReadyKit website/science questions, check your saved Medical ID & contacts, or run offline calculations. Try:\n• Website & UI: 'What is ReadyKit?', 'How do I switch to dark mode?', 'What is the emergency call script?'\n• First-Aid: snakebite, burns, CPR, choking, ORS recipe, earthquake safety\n• Live Tools: '10L muddy water', '2 adults 2 children 3 days', 'my saved contacts', or 'last lightning strike'",
    source: "offline",
    detectedLang,
    actions: [
      { label: "Voice First-Aid", kind: "tab", tab: "first-aid" },
      { label: "Survival & Water", kind: "tab", tab: "survival" },
      { label: "GPS & Calls", kind: "tab", tab: "emergency-calls" },
    ],
  };
}

function formatContextForGemini(context?: AiContextSnapshot): string {
  const parts: string[] = [];
  if (context?.household) {
    const h = context.household;
    parts.push(
      `Household: ${h.adults} adults, ${h.children} children, ${h.elderly} elderly, ${h.days} days, scenario=${h.scenario}.`
    );
  }
  if (context?.medical && (context.medical.fullName || context.medical.bloodGroup)) {
    const m = context.medical;
    parts.push(
      `Medical ID: Name=${m.fullName || "N/A"}, Age=${m.age || "N/A"}, Gender=${m.gender || "N/A"}, Blood=${m.bloodGroup}, Allergies=${m.allergies || "None"}, Meds=${m.medications || "None"}, ICE1=${m.emergencyContactName || "N/A"} ${m.emergencyPhone || ""}, ICE2=${m.secondaryContact || "None"}, Location=${m.location || "N/A"}.`
    );
  }
  if (context?.savedContacts && context.savedContacts.length > 0) {
    parts.push(
      `Saved Contacts: ${context.savedContacts.map((c) => `${c.label}:${c.phone}`).join("; ")}.`
    );
  }
  if (context?.recentStrikes && context.recentStrikes.length > 0) {
    const latest = context.recentStrikes[0];
    parts.push(
      `Latest Lightning Strike: ${latest.km.toFixed(2)} km (${Math.round(latest.meters)} m, ${latest.seconds}s), total logged=${context.recentStrikes.length}.`
    );
  }
  return parts.join(" ");
}

export async function askReadyKitAi({
  query,
  history = [],
  apiKey,
  context,
}: {
  query: string;
  history?: ChatTurn[];
  apiKey?: string;
  context?: AiContextSnapshot;
}): Promise<AiReply> {
  const offline = generateOfflineAiReply(query, context);
  const trimmedKey = apiKey?.trim() ?? "";

  if (!trimmedKey || typeof navigator === "undefined" || !navigator.onLine) {
    return offline;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12000);

  try {
    const contextSummary = formatContextForGemini(context);
    const systemPrompt = [
      "You are ReadyKit AI, an accurate disaster-survival, emergency first-aid, and ReadyKit platform assistant for India.",
      "ReadyKit calculates strictly from embedded official constants (WHO & NDMA Sphere standards, WHO/CDC 5% NaOCl water chlorination, WHO/NDMA/Red Cross first-aid, d=t*343 m/s storm physics, ISO/IEC 18004 QR ECC Level M) combined with browser localStorage user state (zero user accounts/cloud DB).",
      "ReadyKit features: Light/Dark Sun-Moon theme toggle & Install PWA button in header; 6 tabs: (1) Survival & Water (Flood/Cyclone/Earthquake/Heatwave 1-7 days, Sphere standards 3L adult/2L child/3.5L elderly, x1.25 heatwave, 12L hygiene, 2100/1500/1850 kcal, Go-Bag checklist, 5% NaOCl water purifier 2/4 drops per L), (2) Voice First-Aid (10 EN/HI audio guides: Electric Shock, Heatstroke, Snakebite, Floodwater Wound, Choking, Trapped Under Debris, Unconscious & CPR, Broken Bone, Gas/Smoke Leak, Chest Pain), (3) Offline QR ID (RK-ID-2026 card with optional square 256x256 photo upload/camera stored locally while QR keeps plain UTF-8 text, Download PNG, Print Card, Reed-Solomon ECC Level M), (4) Emergency Calls (112/108/101/100/1078 Call/Copy/Tel QR toll-free without balance/data, Personal Numbers, 4-line Call Script, Offline GPS SOS SMS), (5) SOS Signal (Morse ... --- ... fullscreen+wake-lock screen/rear camera torch strobe, steady torch, Web Audio 1850/2750/2920 Hz whistle), (6) Lightning Tracker (2-tap timer d=t*343 m/s, Danger <5km, Caution 5-10km, Distant >=10km, 30-30 rule, 6-strike history & trend).",
      "Reply in the exact same language as the user (English, Hindi, or Hinglish) in concise plain bullet points under 125 words.",
      "Do not use markdown bold asterisks (**). Follow WHO/NDMA rules: for snakebites keep victim still & never cut/suck/use a tourniquet; for life-threatening emergencies advise calling 112 or 108.",
      contextSummary ? `User ReadyKit Profile: ${contextSummary}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const recentTurns = history.slice(-6).map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.text }],
    }));

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        trimmedKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [...recentTurns, { role: "user", parts: [{ text: query }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 320,
          },
        }),
      }
    );

    if (!res.ok) return offline;

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("")
        .trim() ?? "";

    if (!rawText) return offline;

    const cleanedText = rawText.replace(/\*\*/g, "").trim();
    const detectedLang = detectLanguage(cleanedText) === "hi" ? "hi" : offline.detectedLang;

    return {
      text: cleanedText,
      source: "gemini",
      detectedLang,
      actions: offline.actions,
    };
  } catch {
    return offline;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
