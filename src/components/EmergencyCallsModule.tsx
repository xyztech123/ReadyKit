"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import {
  PhoneCall,
  Copy,
  Check,
  Plus,
  Trash2,
  ShieldAlert,
  Flame,
  Ambulance,
  Siren,
  LifeBuoy,
  MessageSquareText,
  QrCode,
  X,
  MapPin,
  LocateFixed,
  Send,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  ExternalLink,
} from "lucide-react";
import { useLocalStorageState } from "@/lib/use-local-storage";
import type { MedicalIdProfile } from "@/types/aapda";

interface SavedContact {
  id: string;
  label: string;
  phone: string;
}

interface CallScriptDraft {
  location: string;
  situation: string;
  injured: string;
  callerName: string;
}

const STORAGE_PERSONAL_NUMBERS_KEY = "readykit_personal_numbers_v1";
const STORAGE_SCRIPT_DRAFT_KEY = "readykit_call_script_v1";
const STORAGE_MED_ID_KEY = "aapda_medical_id_v1";

const DEFAULT_SAVED_CONTACTS: SavedContact[] = [];
const DEFAULT_SCRIPT_DRAFT: CallScriptDraft = {
  location: "",
  situation: "Medical emergency",
  injured: "1 person",
  callerName: "",
};
const EMPTY_MED_ID: MedicalIdProfile = {
  fullName: "",
  age: "",
  bloodGroup: "O+",
  allergies: "",
  emergencyContactName: "",
  emergencyPhone: "",
  location: "",
};

const NATIONAL_HELPLINES = [
  {
    number: "112",
    title: "National Emergency",
    note: "Police, fire, or ambulance",
    accent: "border-red-300 bg-red-50 text-red-600 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-400",
    btn: "bg-red-600 hover:bg-red-500 text-white",
    icon: ShieldAlert,
  },
  {
    number: "108",
    title: "Ambulance",
    note: "Medical rescue & hospital",
    accent: "border-emerald-300 bg-emerald-50 text-emerald-600 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-400",
    btn: "bg-emerald-600 hover:bg-emerald-500 text-white",
    icon: Ambulance,
  },
  {
    number: "101",
    title: "Fire & Rescue",
    note: "Fire, gas leak, or trapped",
    accent: "border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-400",
    btn: "bg-amber-500 hover:bg-amber-400 text-slate-950",
    icon: Flame,
  },
  {
    number: "100",
    title: "Police",
    note: "Safety threat or crime",
    accent: "border-sky-300 bg-sky-50 text-sky-600 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-400",
    btn: "bg-sky-600 hover:bg-sky-500 text-white",
    icon: Siren,
  },
  {
    number: "1078",
    title: "NDRF Disaster",
    note: "Flood, quake, collapse rescue",
    accent: "border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-400",
    btn: "bg-amber-500 hover:bg-amber-400 text-slate-950",
    icon: LifeBuoy,
  },
] as const;

export function EmergencyCallsModule() {
  const [contacts, setContacts] = useLocalStorageState<SavedContact[]>(
    STORAGE_PERSONAL_NUMBERS_KEY,
    DEFAULT_SAVED_CONTACTS
  );
  const [scriptDraft, setScriptDraft] = useLocalStorageState<CallScriptDraft>(
    STORAGE_SCRIPT_DRAFT_KEY,
    DEFAULT_SCRIPT_DRAFT
  );
  const [medProfile] = useLocalStorageState<MedicalIdProfile>(
    STORAGE_MED_ID_KEY,
    EMPTY_MED_ID
  );

  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [qrTarget, setQrTarget] = useState<
    | { kind: "tel"; title: string; number: string }
    | { kind: "sms"; title: string; number: string; payload: string; href: string }
    | null
  >(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
    timestamp: number;
  } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "locating" | "ready" | "error">("idle");
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [smsRecipientOverride, setSmsRecipientOverride] = useState<string | null>(null);
  const [smsLocationOverride, setSmsLocationOverride] = useState<string | null>(null);
  const [showSmsPreview, setShowSmsPreview] = useState(false);
  const [showDesktopSosModal, setShowDesktopSosModal] = useState(false);
  const [desktopSmsQr, setDesktopSmsQr] = useState<string>("");

  useEffect(() => {
    if (!qrTarget) return;
    let active = true;
    const qrContent =
      qrTarget.kind === "sms"
        ? qrTarget.payload
        : `tel:${qrTarget.number.replace(/\s+/g, "")}`;
    QRCode.toDataURL(qrContent, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 240,
      color: { dark: "#09090B", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [qrTarget]);

  useEffect(() => {
    if (!qrTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setQrTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [qrTarget]);

  const resolvedLocation =
    scriptDraft.location.trim() || (medProfile.location ?? "").trim() || "Enter your area / landmark";
  const resolvedName =
    scriptDraft.callerName.trim() || (medProfile.fullName ?? "").trim() || "Your name";

  const fullScript = [
    `1. Where I am: ${resolvedLocation}`,
    `2. Emergency: ${scriptDraft.situation.trim() || "Urgent help needed"}`,
    `3. People hurt: ${scriptDraft.injured.trim() || "1 person"}`,
    `4. My name: ${resolvedName}`,
  ].join("\n");

  const handleCopy = (key: string, value: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleGetGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsStatus("error");
      setGpsError("GPS geolocation is not supported on this browser.");
      return;
    }

    setGpsStatus("locating");
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy),
          timestamp: position.timestamp,
        });
        setSmsLocationOverride(null);
        setGpsStatus("ready");
        setGpsError(null);
      },
      (err) => {
        setGpsStatus("error");
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError("Location permission denied. Allow Location access and try again.");
        } else if (err.code === err.TIMEOUT) {
          setGpsError("GPS timed out. Move near an open sky or window and retry.");
        } else {
          setGpsError("Unable to read GPS signal right now. Using your saved Medical ID area.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 30000,
      }
    );
  };

  const savedIcePhone = (medProfile.emergencyPhone ?? "").trim();
  const smsRecipient = smsRecipientOverride !== null ? smsRecipientOverride : savedIcePhone;
  const cleanSmsRecipient = smsRecipient.replace(/[^\d+]/g, "");

  const smsName = (medProfile.fullName ?? "").trim() || resolvedName;
  const smsBlood = medProfile.bloodGroup || "Unknown";
  const smsAllergies = (medProfile.allergies ?? "").trim();
  const gpsCoordText = gpsCoords
    ? `${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)}`
    : null;
  const savedQrLocation = (medProfile.location ?? "").trim();
  const smsLocationValue =
    smsLocationOverride !== null ? smsLocationOverride : gpsCoordText ?? savedQrLocation;
  const resolvedSmsLocation = smsLocationValue.trim() || resolvedLocation;

  const smsLines = [
    `SOS EMERGENCY! Need immediate help.`,
    `Name: ${smsName} | Blood: ${smsBlood}`,
    ...(smsAllergies ? [`Allergies: ${smsAllergies}`] : []),
    `Situation: ${scriptDraft.situation.trim() || "Emergency help needed"}`,
    gpsCoords
      ? `GPS: ${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)} (±${gpsCoords.accuracy}m)`
      : `Location: ${resolvedSmsLocation}`,
    ...(gpsCoords
      ? [`Map: https://maps.google.com/?q=${gpsCoords.lat.toFixed(5)},${gpsCoords.lng.toFixed(5)}`]
      : []),
  ];
  const smsBody = smsLines.join("\n");
  const smsHref = cleanSmsRecipient
    ? `sms:${cleanSmsRecipient}?body=${encodeURIComponent(smsBody)}`
    : `sms:?body=${encodeURIComponent(smsBody)}`;
  const waDigits = cleanSmsRecipient.replace(/^\+/, "");
  const whatsappHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(smsBody)}`
    : `https://wa.me/?text=${encodeURIComponent(smsBody)}`;

  useEffect(() => {
    if (!showDesktopSosModal) return;
    let active = true;
    QRCode.toDataURL(`SMSTO:${cleanSmsRecipient}:${smsBody}`, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 220,
      color: { dark: "#09090B", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setDesktopSmsQr(url);
      })
      .catch(() => {
        if (active) setDesktopSmsQr("");
      });
    return () => {
      active = false;
    };
  }, [showDesktopSosModal, cleanSmsRecipient, smsBody]);

  useEffect(() => {
    if (!showDesktopSosModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowDesktopSosModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showDesktopSosModal]);

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    const phone = newPhone.trim();
    if (!label || !phone) return;

    setContacts((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, label, phone },
    ]);
    setNewLabel("");
    setNewPhone("");
    setShowAddForm(false);
  };

  const handleRemoveContact = (id: string) => {
    setContacts((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-8">
      {/* Offline GPS & 1-Tap SOS SMS */}
      <section className="rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-primary sm:text-xl">
              Offline GPS &amp; SOS SMS
            </h2>
            <p className="mt-0.5 text-xs text-muted sm:text-sm">
              Share your GPS location &amp; Medical ID via SMS without internet.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGetGps}
            disabled={gpsStatus === "locating"}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99] disabled:opacity-60"
          >
            <LocateFixed className={`h-4 w-4 ${gpsStatus === "locating" ? "animate-spin" : ""}`} />
            <span>
              {gpsStatus === "locating"
                ? "Locating..."
                : gpsCoords
                ? "Refresh GPS"
                : "Get GPS"}
            </span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-hairline bg-surface-subtle px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="sos-sms-location"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted"
              >
                <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Location</span>
              </label>
              <div className="flex items-center gap-2">
                {gpsCoords ? (
                  <span className="whitespace-nowrap rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-800 dark:border-transparent dark:bg-emerald-500/15 dark:text-emerald-300">
                    GPS ±{gpsCoords.accuracy}m
                  </span>
                ) : (
                  savedQrLocation &&
                  smsLocationOverride === null && (
                    <span className="whitespace-nowrap rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-800 dark:border-transparent dark:bg-emerald-500/15 dark:text-emerald-300">
                      From QR ID
                    </span>
                  )
                )}
                {gpsCoordText && (
                  <button
                    type="button"
                    onClick={() => handleCopy("gps-coords", gpsCoordText)}
                    className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-muted hover:text-primary"
                  >
                    {copiedKey === "gps-coords" ? (
                      <>
                        <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 shrink-0" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
            <input
              id="sos-sms-location"
              type="text"
              maxLength={100}
              value={smsLocationValue}
              onChange={(e) => {
                setSmsLocationOverride(e.target.value);
                if (gpsCoords) setGpsCoords(null);
              }}
              placeholder="Type location, landmark, or tap Get GPS"
              className="mt-1.5 w-full bg-transparent text-base font-semibold text-primary placeholder:text-faint focus:outline-none sm:text-sm"
            />
            {gpsError && <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-400">{gpsError}</p>}
          </div>

          <div className="rounded-xl border border-hairline bg-surface-subtle px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sos-sms-phone" className="text-xs font-medium text-muted">
                Send To
              </label>
              {savedIcePhone && smsRecipientOverride === null && (
                <span className="whitespace-nowrap rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-800 dark:border-transparent dark:bg-emerald-500/15 dark:text-emerald-300">
                  From QR ID
                </span>
              )}
            </div>
            <input
              id="sos-sms-phone"
              type="tel"
              value={smsRecipient}
              onChange={(e) => setSmsRecipientOverride(e.target.value)}
              placeholder="Emergency phone number"
              className="mt-1.5 w-full bg-transparent font-mono text-base font-semibold text-primary placeholder:text-faint focus:outline-none sm:text-sm"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
          <a
            href={smsHref}
            onClick={(e) => {
              const isMobile =
                typeof navigator !== "undefined" &&
                /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
              if (!isMobile) {
                e.preventDefault();
                setDesktopSmsQr("");
                setShowDesktopSosModal(true);
              }
            }}
            className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 active:scale-[0.99] sm:flex-1"
          >
            <Send className="h-4 w-4 shrink-0" />
            <span>{cleanSmsRecipient ? "Send SOS SMS" : "Open SMS App"}</span>
          </a>
          <button
            type="button"
            onClick={() => {
              setQrDataUrl("");
              setQrTarget({
                kind: "sms",
                title: "SOS Emergency SMS",
                number: cleanSmsRecipient || "Choose Contact in SMS App",
                payload: `SMSTO:${cleanSmsRecipient}:${smsBody}`,
                href: smsHref,
              });
            }}
            aria-label="Show QR code to send SOS SMS on phone"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-hairline bg-surface-subtle px-4 py-2.5 text-sm font-medium text-primary hover:border-amber-500/50 hover:text-amber-700 dark:hover:text-amber-400"
          >
            <QrCode className="h-4 w-4 shrink-0" />
            <span>Scan QR</span>
          </button>
          <button
            type="button"
            onClick={() => handleCopy("sos-sms", smsBody)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-hairline bg-surface-subtle px-4 py-2.5 text-sm font-medium text-primary hover:border-amber-500/50"
          >
            {copiedKey === "sos-sms" ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" />
                <span>Copy SMS</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowSmsPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-primary"
          >
            {showSmsPreview ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span>{showSmsPreview ? "Hide" : "Preview"} SOS message</span>
          </button>

          {showSmsPreview && (
            <pre className="mt-2.5 whitespace-pre-wrap rounded-xl border border-hairline bg-surface-subtle p-3.5 font-mono text-xs leading-relaxed text-secondary">
              {smsBody}
            </pre>
          )}
        </div>
      </section>

      {/* National Helplines */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-primary">India Emergency Numbers</h2>
          <p className="mt-1 text-sm text-muted">
            Works without mobile data. Tap to dial or copy.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {NATIONAL_HELPLINES.map((item) => {
            const Icon = item.icon;
            const isCopied = copiedKey === item.number;
            return (
              <div
                key={item.number}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-hairline bg-surface p-5 shadow-xs dark:shadow-none"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-3xl font-bold tracking-tight text-primary tabular-nums">
                      {item.number}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-primary">{item.title}</div>
                    <p className="mt-0.5 text-xs text-muted">{item.note}</p>
                  </div>
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${item.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${item.number}`}
                    onClick={() => handleCopy(item.number, item.number)}
                    className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors active:scale-[0.99] ${item.btn}`}
                  >
                    <PhoneCall className="h-4 w-4 shrink-0" />
                    <span>Call {item.number}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setQrDataUrl("");
                      setQrTarget({ kind: "tel", title: item.title, number: item.number });
                    }}
                    aria-label={`Show QR to dial ${item.number}`}
                    title="Scan on phone to dial"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-hairline bg-surface-subtle text-muted hover:border-amber-500/50 hover:text-amber-600 dark:hover:text-amber-400"
                  >
                    <QrCode className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.number, item.number)}
                    aria-label={`Copy ${item.number}`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-hairline bg-surface-subtle text-muted hover:text-primary"
                  >
                    {isCopied ? <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Personal Saved Numbers */}
      <section className="rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-primary">My Saved Numbers</h2>
            <p className="mt-0.5 text-xs text-muted">
              Family, doctor, neighbour, or local police — saved offline.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{showAddForm ? "Close" : "Add Number"}</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddContact}
            className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-hairline bg-surface-subtle p-4 sm:grid-cols-12"
          >
            <input
              type="text"
              maxLength={40}
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Name or role (e.g. Family Doctor)"
              className="min-h-[44px] rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:col-span-5 sm:text-sm"
            />
            <input
              type="tel"
              maxLength={20}
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Phone number"
              className="min-h-[44px] rounded-lg border border-hairline bg-surface px-3.5 py-2.5 font-mono text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:col-span-5 sm:text-sm"
            />
            <button
              type="submit"
              disabled={!newLabel.trim() || !newPhone.trim()}
              className="min-h-[44px] whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40 sm:col-span-2"
            >
              Save
            </button>
          </form>
        )}

        {contacts.length === 0 ? (
          <p className="mt-5 text-sm text-muted">
            No personal numbers added yet.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-surface-subtle p-4"
              >
                <div className="min-w-[140px] flex-1">
                  <div className="truncate text-sm font-semibold text-primary">{c.label}</div>
                  <div className="mt-0.5 truncate font-mono text-sm text-amber-700 tabular-nums dark:text-amber-400">
                    {c.phone}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a
                    href={`tel:${c.phone.replace(/\s+/g, "")}`}
                    onClick={() => handleCopy(c.id, c.phone)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                    <span>Call</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setQrDataUrl("");
                      setQrTarget({ kind: "tel", title: c.label, number: c.phone });
                    }}
                    aria-label={`Show QR to dial ${c.label}`}
                    title="Scan on phone to dial"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-muted hover:border-amber-500/50 hover:text-amber-600 dark:bg-transparent dark:hover:text-amber-400"
                  >
                    <QrCode className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveContact(c.id)}
                    aria-label={`Remove ${c.label}`}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-muted hover:border-red-500/40 hover:text-red-600 dark:bg-transparent dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Simple What-To-Say Call Script */}
      <section className="rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MessageSquareText className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h2 className="text-lg font-semibold text-primary">What To Say When You Call</h2>
              <p className="text-xs text-muted">
                Stay calm and read these 4 short lines clearly.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleCopy("script", fullScript)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-hairline bg-surface-subtle px-4 py-2 text-xs font-semibold text-primary hover:border-amber-500/50"
          >
            {copiedKey === "script" ? (
              <>
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span>Copy Script</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="call-area" className="mb-1 block text-xs text-muted">
              1. Area / Landmark
            </label>
            <input
              id="call-area"
              type="text"
              maxLength={80}
              value={scriptDraft.location}
              onChange={(e) => setScriptDraft((p) => ({ ...p, location: e.target.value }))}
              placeholder={(medProfile.location ?? "").trim() || "e.g. Near City Hospital Gate 2"}
              className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
            />
          </div>
          <div>
            <label htmlFor="call-situation" className="mb-1 block text-xs text-muted">
              2. What Happened
            </label>
            <input
              id="call-situation"
              type="text"
              maxLength={60}
              value={scriptDraft.situation}
              onChange={(e) => setScriptDraft((p) => ({ ...p, situation: e.target.value }))}
              placeholder="e.g. Fire / Flood / Injury"
              className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
            />
          </div>
          <div>
            <label htmlFor="call-injured" className="mb-1 block text-xs text-muted">
              3. People Hurt
            </label>
            <input
              id="call-injured"
              type="text"
              maxLength={40}
              value={scriptDraft.injured}
              onChange={(e) => setScriptDraft((p) => ({ ...p, injured: e.target.value }))}
              placeholder="e.g. 1 person unconscious"
              className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
            />
          </div>
          <div>
            <label htmlFor="call-name" className="mb-1 block text-xs text-muted">
              4. Your Name
            </label>
            <input
              id="call-name"
              type="text"
              maxLength={50}
              value={scriptDraft.callerName}
              onChange={(e) => setScriptDraft((p) => ({ ...p, callerName: e.target.value }))}
              placeholder={(medProfile.fullName ?? "").trim() || "e.g. Aarav Sharma"}
              className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
            />
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50/50 p-4 font-mono text-sm leading-7 text-primary whitespace-pre-line dark:border-amber-500/30 dark:bg-[#0C0E12]">
          {fullScript}
        </div>
      </section>

      {/* Scan-to-Dial / Scan-to-SMS QR Modal */}
      {qrTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={qrTarget.kind === "sms" ? "Scan to send SOS SMS" : `Dial ${qrTarget.title}`}
          onClick={() => setQrTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs dark:bg-black/75"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl border border-hairline bg-surface p-6 text-center shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                {qrTarget.kind === "sms" ? "Scan to Send SOS SMS" : "Scan to Dial"}
              </span>
              <button
                type="button"
                onClick={() => setQrTarget(null)}
                aria-label="Close QR dialog"
                className="shrink-0 rounded-lg p-1 text-muted hover:bg-surface-elevated hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-2 text-lg font-semibold text-primary">{qrTarget.title}</h3>
            <div className="mt-0.5 font-mono text-lg font-bold text-amber-700 tabular-nums dark:text-amber-400 sm:text-xl">
              {qrTarget.number}
            </div>

            <div className="mx-auto mt-4 inline-flex rounded-xl border border-hairline bg-white p-3 shadow-xs dark:border-transparent dark:shadow-none">
              {qrDataUrl ? (
                <Image
                  src={qrDataUrl}
                  alt={
                    qrTarget.kind === "sms"
                      ? "QR code to open SOS SMS in phone Messages app"
                      : `QR code to dial ${qrTarget.number}`
                  }
                  width={192}
                  height={192}
                  unoptimized
                  className="h-48 w-48"
                />
              ) : (
                <div className="flex h-48 w-48 items-center justify-center text-xs text-zinc-600">
                  Generating...
                </div>
              )}
            </div>

            <p className="mt-3 text-xs text-muted">
              {qrTarget.kind === "sms"
                ? "Point any phone camera here to open the Messages app pre-filled with this SOS SMS."
                : "Point any phone camera here to open the dialer instantly."}
            </p>

            <a
              href={
                qrTarget.kind === "sms"
                  ? qrTarget.href
                  : `tel:${qrTarget.number.replace(/\s+/g, "")}`
              }
              className={`mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-white ${
                qrTarget.kind === "sms"
                  ? "bg-red-600 hover:bg-red-500"
                  : "bg-emerald-600 hover:bg-emerald-500"
              }`}
            >
              {qrTarget.kind === "sms" ? (
                <>
                  <Send className="h-4 w-4 shrink-0" />
                  <span>Open SMS on This Device</span>
                </>
              ) : (
                <>
                  <PhoneCall className="h-4 w-4 shrink-0" />
                  <span>Dial on This Device</span>
                </>
              )}
            </a>
          </div>
        </div>
      )}

      {/* Desktop "Send SOS Message" Modal */}
      {showDesktopSosModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="desktop-sos-modal-title"
          onClick={() => setShowDesktopSosModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs dark:bg-black/75"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-300 bg-red-50 text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
                  <Send className="h-4 w-4" />
                </span>
                <h3 id="desktop-sos-modal-title" className="text-lg font-semibold text-primary">
                  Send SOS Message
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDesktopSosModal(false)}
                aria-label="Close Send SOS Message dialog"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Compact 3-step visual "How it works" strip */}
            <div className="mt-4 rounded-xl border border-hairline bg-surface-subtle px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-medium text-secondary">
                <span className="inline-flex items-center whitespace-nowrap rounded-full border border-hairline bg-surface px-2.5 py-1">
                  <span className="mr-1 font-mono text-amber-600 dark:text-amber-400">1.</span>
                  <span>Get GPS</span>
                </span>
                <span aria-hidden="true" className="text-faint">
                  →
                </span>
                <span className="inline-flex items-center whitespace-nowrap rounded-full border border-hairline bg-surface px-2.5 py-1">
                  <span className="mr-1 font-mono text-amber-600 dark:text-amber-400">2.</span>
                  <span>Scan QR or Pick App</span>
                </span>
                <span aria-hidden="true" className="text-faint">
                  →
                </span>
                <span className="inline-flex items-center whitespace-nowrap rounded-full border border-hairline bg-surface px-2.5 py-1">
                  <span className="mr-1 font-mono text-amber-600 dark:text-amber-400">3.</span>
                  <span>Hit Send</span>
                </span>
              </div>
            </div>

            {/* Scannable Offline Phone SMS QR */}
            <div className="mt-5 flex flex-col items-center text-center">
              <div className="inline-flex rounded-xl border border-hairline bg-white p-3 shadow-xs dark:border-transparent dark:shadow-none">
                {desktopSmsQr ? (
                  <Image
                    src={desktopSmsQr}
                    alt="QR code to open SOS SMS offline on your phone"
                    width={176}
                    height={176}
                    unoptimized
                    className="h-44 w-44"
                  />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center text-xs text-zinc-600">
                    Generating...
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-xs text-muted">
                Scan with any phone camera to open SMS offline
              </p>
            </div>

            {/* Online desktop options */}
            <div className="mt-5 border-t border-hairline pt-4">
              <p className="mb-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-faint">
                Or send online from this computer
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-600/15 dark:text-emerald-300 dark:hover:border-emerald-400/60 dark:hover:bg-emerald-600/25 dark:hover:text-emerald-200 sm:text-[13px]"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>WhatsApp Web</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    handleCopy("gmessages", smsBody);
                    window.open("https://messages.google.com/web", "_blank", "noopener,noreferrer");
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-hairline bg-surface-subtle px-2.5 py-2.5 text-xs font-semibold text-primary transition-colors hover:border-amber-500/50 hover:text-amber-700 dark:hover:text-amber-300"
                >
                  {copiedKey === "gmessages" ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-emerald-700 dark:text-emerald-400">Copied · Paste in Messages</span>
                    </>
                  ) : (
                    <>
                      <MessageSquareText className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                      <span>Google Messages Web</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
