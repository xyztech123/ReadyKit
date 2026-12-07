"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Printer,
  Download,
  PhoneCall,
  HeartPulse,
  MapPin,
  RotateCcw,
  ShieldAlert,
  WifiOff,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ArrowLeft,
  Pill,
  HelpCircle,
  Cpu,
  Camera,
  Upload,
  User,
  X,
} from "lucide-react";
import { useLocalStorageState } from "@/lib/use-local-storage";
import type { BloodGroup, MedicalIdProfile } from "@/types/aapda";

const STORAGE_MED_ID_KEY = "aapda_medical_id_v1";
const STORAGE_MED_STEP_KEY = "readykit_medid_step_v1";
const STORAGE_MED_HOWTO_KEY = "readykit_medid_howto_v1";
const STORAGE_MED_RAW_KEY = "readykit_medid_raw_v1";
const CARD_ID = "RK-ID-2026";

const BLOOD_GROUPS: BloodGroup[] = [
  "O+",
  "O-",
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
];

const GENDER_OPTIONS = ["Male", "Female", "Other"] as const;

const DEFAULT_PROFILE: MedicalIdProfile = {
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

const EMPTY_PROFILE: MedicalIdProfile = {
  fullName: "",
  age: "",
  gender: "",
  bloodGroup: "O+",
  allergies: "",
  medications: "",
  emergencyContactName: "",
  emergencyPhone: "",
  secondaryContact: "",
  location: "",
  photoDataUrl: "",
};

function cropToSquareDataUrl(
  source: HTMLImageElement | HTMLVideoElement,
  size = 256
): string {
  const sw =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source.naturalWidth || source.width;
  const sh =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source.naturalHeight || source.height;
  const side = Math.min(sw, sh);
  if (side <= 0) return "";

  const sx = (sw - side) / 2;
  const sy = (sh - side) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.drawImage(source, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.82);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = src;
  });
}

function buildOfflineQrPayload(p: MedicalIdProfile): string {
  const name = (p.fullName ?? "").trim() || "NOT SPECIFIED";
  const age = (p.age ?? "").trim() ? `${(p.age ?? "").trim()} yrs` : "N/A";
  const gender = (p.gender ?? "").trim();
  const blood = p.bloodGroup || "O+";
  const allergies = (p.allergies ?? "").trim() || "None reported";
  const meds = (p.medications ?? "").trim() || "None reported";
  const iceName = (p.emergencyContactName ?? "").trim() || "ICE Contact";
  const icePhone = (p.emergencyPhone ?? "").trim() || "N/A";
  const backup = (p.secondaryContact ?? "").trim();
  const loc = (p.location ?? "").trim() || "N/A";

  const lines = [
    "EMERGENCY MEDICAL ID",
    `NAME: ${name} (${age}${gender ? `, ${gender}` : ""})`,
    `BLOOD GROUP: ${blood}`,
    `ALLERGIES: ${allergies}`,
    `MEDICINES: ${meds}`,
    `ICE 1: ${iceName} | ${icePhone}`,
  ];

  if (backup) lines.push(`ICE 2: ${backup}`);
  lines.push(`LOCATION: ${loc}`);

  return lines.join("\n");
}

function clipCanvasLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (ctx.measureText(`${clipped}...`).width > maxWidth && clipped.length > 0) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  if (maxLines <= 1) {
    ctx.fillText(clipCanvasLine(ctx, text, maxWidth), x, y);
    return y + lineHeight;
  }

  const words = text.split(/\s+/);
  let line = "";
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineCount * lineHeight);
      line = words[i];
      lineCount++;
      if (lineCount >= maxLines - 1) {
        const remaining = [line, ...words.slice(i + 1)].join(" ");
        ctx.fillText(clipCanvasLine(ctx, remaining, maxWidth), x, y + lineCount * lineHeight);
        return y + (lineCount + 1) * lineHeight;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(clipCanvasLine(ctx, line, maxWidth), x, y + lineCount * lineHeight);
    lineCount++;
  }
  return y + lineCount * lineHeight;
}

export function MedicalIdModule() {
  const [step, setStep] = useLocalStorageState<1 | 2>(STORAGE_MED_STEP_KEY, 1);
  const [profile, setProfile] = useLocalStorageState<MedicalIdProfile>(
    STORAGE_MED_ID_KEY,
    DEFAULT_PROFILE
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrError, setQrError] = useState<string | null>(null);
  const [showHowToUse, setShowHowToUse] = useLocalStorageState<boolean>(
    STORAGE_MED_HOWTO_KEY,
    false
  );
  const [showRawPayload, setShowRawPayload] = useLocalStorageState<boolean>(
    STORAGE_MED_RAW_KEY,
    false
  );
  const [isGeneratingCard, setIsGeneratingCard] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const genTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraOpen]);

  useEffect(() => {
    return () => {
      if (genTimerRef.current !== null) {
        window.clearTimeout(genTimerRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleGenerateCard = useCallback(() => {
    stopCamera();
    if (genTimerRef.current !== null) {
      window.clearTimeout(genTimerRef.current);
    }
    setStep(2);
    setIsGeneratingCard(true);
    genTimerRef.current = window.setTimeout(() => {
      setIsGeneratingCard(false);
      genTimerRef.current = null;
    }, 850);
  }, [setStep, stopCamera]);

  const qrPayload = useMemo(() => buildOfflineQrPayload(profile), [profile]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 280,
      color: {
        dark: "#09090B",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setQrError(null);
        }
      })
      .catch(() => {
        if (active) {
          setQrError("Shorten text slightly to generate QR.");
        }
      });

    return () => {
      active = false;
    };
  }, [qrPayload]);

  const updateField = <K extends keyof MedicalIdProfile>(key: K, value: MedicalIdProfile[K]) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError(null);
    stopCamera();

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = typeof reader.result === "string" ? reader.result : "";
        if (!result) {
          setPhotoError("Could not read selected image.");
          return;
        }
        const img = await loadImage(result);
        const cropped = cropToSquareDataUrl(img, 256);
        if (!cropped) {
          setPhotoError("Could not process selected image.");
          return;
        }
        updateField("photoDataUrl", cropped);
      } catch {
        setPhotoError("Please select a valid photo file (JPG/PNG/WebP).");
      }
    };
    reader.onerror = () => {
      setPhotoError("Could not read selected image.");
    };
    reader.readAsDataURL(file);
  };

  const handleOpenCamera = async () => {
    setPhotoError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setPhotoError("Camera preview is not supported in this browser. Please upload a photo instead.");
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      setPhotoError("Camera permission blocked or unavailable. Use Upload Photo instead.");
    }
  };

  const handleCaptureCamera = () => {
    if (!videoRef.current) return;
    const cropped = cropToSquareDataUrl(videoRef.current, 256);
    if (!cropped) {
      setPhotoError("Camera is still loading. Try Capture again in a moment.");
      return;
    }
    updateField("photoDataUrl", cropped);
    setPhotoError(null);
    stopCamera();
  };

  const handleDownloadPng = async () => {
    if (!qrDataUrl) return;

    const canvas = document.createElement("canvas");
    const width = 960;
    const height = 640;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let photoImg: HTMLImageElement | null = null;
    if (profile.photoDataUrl) {
      try {
        photoImg = await loadImage(profile.photoDataUrl);
      } catch {
        photoImg = null;
      }
    }

    let qrImg: HTMLImageElement;
    try {
      qrImg = await loadImage(qrDataUrl);
    } catch {
      return;
    }

    ctx.fillStyle = "#0F1218";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, width - 24, height - 24);

    ctx.fillStyle = "#DC2626";
    ctx.fillRect(14, 14, width - 28, 72);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 25px sans-serif";
    ctx.fillText("EMERGENCY MEDICAL ID  ·  OFFLINE ICE CARD", 40, 58);

    ctx.font = "bold 16px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`READYKIT · ${CARD_ID}`, width - 40, 57);
    ctx.textAlign = "left";

    // Optional Photo + Blood Group Box + Name/Details
    if (photoImg) {
      ctx.drawImage(photoImg, 40, 106, 136, 136);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 106, 136, 136);
    }

    const bloodX = photoImg ? 192 : 40;
    const bloodY = 106;
    const bloodW = photoImg ? 116 : 148;
    const bloodH = photoImg ? 136 : 122;
    ctx.fillStyle = "#181C24";
    ctx.fillRect(bloodX, bloodY, bloodW, bloodH);
    ctx.strokeStyle = "#EF4444";
    ctx.lineWidth = 2;
    ctx.strokeRect(bloodX, bloodY, bloodW, bloodH);

    ctx.textAlign = "center";
    ctx.fillStyle = "#94A3B8";
    ctx.font = "bold 13px monospace";
    ctx.fillText(photoImg ? "BLOOD" : "BLOOD GROUP", bloodX + bloodW / 2, bloodY + 34);
    ctx.fillStyle = "#EF4444";
    ctx.font = "bold 42px monospace";
    ctx.fillText(profile.bloodGroup || "N/A", bloodX + bloodW / 2, bloodY + (photoImg ? 96 : 88));
    ctx.textAlign = "left";

    const detailsX = photoImg ? 326 : 208;
    const detailsMaxW = 610 - detailsX;
    ctx.fillStyle = "#94A3B8";
    ctx.font = "bold 13px monospace";
    ctx.fillText("FULL NAME & DETAILS", detailsX, 126);
    ctx.fillStyle = "#F4F4F5";
    ctx.font = "bold 25px sans-serif";
    const displayName = (profile.fullName ?? "").trim() || "NOT SPECIFIED";
    const afterNameY = wrapCanvasText(ctx, displayName, detailsX, 158, detailsMaxW, 29, 2);

    const ageStr = (profile.age ?? "").trim() ? `${(profile.age ?? "").trim()} yrs` : "Age N/A";
    const genderStr = (profile.gender ?? "").trim() ? ` · ${(profile.gender ?? "").trim()}` : "";
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "16px monospace";
    const ageY = afterNameY + 4;
    ctx.fillText(clipCanvasLine(ctx, `${ageStr}${genderStr}`, detailsMaxW), detailsX, ageY);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "16px sans-serif";
    wrapCanvasText(
      ctx,
      `LOC: ${(profile.location ?? "").trim() || "Not specified"}`,
      detailsX,
      ageY + 26,
      detailsMaxW,
      20,
      1
    );

    // Allergies
    const allergiesLabelY = 272;
    ctx.fillStyle = "#F59E0B";
    ctx.font = "bold 13px monospace";
    ctx.fillText("ALLERGIES / SENSITIVITIES", 40, allergiesLabelY);
    ctx.fillStyle = "#F4F4F5";
    ctx.font = "19px sans-serif";
    wrapCanvasText(
      ctx,
      (profile.allergies ?? "").trim() || "None reported",
      40,
      allergiesLabelY + 26,
      570,
      25,
      2
    );

    // Daily Medicines
    const medsLabelY = 368;
    ctx.fillStyle = "#38BDF8";
    ctx.font = "bold 13px monospace";
    ctx.fillText("DAILY MEDICINES & CONDITIONS", 40, medsLabelY);
    ctx.fillStyle = "#F4F4F5";
    ctx.font = "19px sans-serif";
    wrapCanvasText(
      ctx,
      (profile.medications ?? "").trim() || "None reported",
      40,
      medsLabelY + 26,
      570,
      25,
      2
    );

    // ICE Contacts Box
    const iceBoxY = 464;
    ctx.fillStyle = "#181C24";
    ctx.fillRect(40, iceBoxY, 570, 108);
    ctx.strokeStyle = "#10B981";
    ctx.lineWidth = 2;
    ctx.strokeRect(40, iceBoxY, 570, 108);

    ctx.fillStyle = "#10B981";
    ctx.font = "bold 13px monospace";
    ctx.fillText("IN CASE OF EMERGENCY (ICE)", 58, iceBoxY + 26);
    ctx.fillStyle = "#F4F4F5";
    ctx.font = "bold 19px sans-serif";
    wrapCanvasText(
      ctx,
      `${(profile.emergencyContactName ?? "").trim() || "Emergency Contact"}  ·  ${
        (profile.emergencyPhone ?? "").trim() || "Phone not set"
      }`,
      58,
      iceBoxY + 56,
      534,
      24,
      1
    );
    ctx.fillStyle = "#94A3B8";
    ctx.font = "16px sans-serif";
    wrapCanvasText(
      ctx,
      `Backup: ${(profile.secondaryContact ?? "").trim() || "Not specified"}`,
      58,
      iceBoxY + 86,
      534,
      22,
      1
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(644, 106, 276, 276);
    ctx.drawImage(qrImg, 654, 116, 256, 256);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "center";
    ctx.fillText("SCAN OFFLINE (PLAIN TEXT)", 782, 414);
    ctx.fillText("NO INTERNET REQUIRED", 782, 438);
    ctx.fillStyle = "#64748B";
    ctx.font = "12px monospace";
    ctx.fillText("ECC LEVEL M · READYKIT", 782, 598);
    ctx.textAlign = "left";

    const safeFileSlug = ((profile.fullName ?? "").trim() || "card")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const link = document.createElement("a");
    link.download = `readykit-medical-id-${safeFileSlug || "card"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  // STEP 1: CLEAN FOCUSED FORM
  if (step === 1) {
    return (
      <section key="med-step-1" className="anim-panel-enter mx-auto max-w-xl rounded-2xl border border-hairline bg-surface p-5 shadow-xs dark:shadow-none sm:p-8 no-print">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="font-mono text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Step 1 of 2 · Offline QR Card
            </div>
            <h2 className="mt-1 text-xl font-bold text-primary sm:text-2xl">
              Enter Medical Details
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Stored directly inside a plain-text QR code—readable in Airplane Mode.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setProfile(DEFAULT_PROFILE)}
              className="min-h-[40px] whitespace-nowrap rounded-lg border border-hairline bg-surface-subtle px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-border-strong hover:text-primary"
            >
              Sample
            </button>
            <button
              type="button"
              aria-label="Clear form"
              onClick={() => setProfile(EMPTY_PROFILE)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface-subtle text-muted transition-colors hover:border-border-strong hover:text-primary"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-5">
          {/* ID Face Photo (Optional) */}
          <div className="rounded-xl border border-hairline bg-surface-subtle p-4 sm:p-5">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:gap-5 sm:text-left">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-border-strong bg-surface">
                {profile.photoDataUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={profile.photoDataUrl}
                    alt="Person portrait preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-10 w-10 text-faint" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-primary">
                  Face Photo on ID Card (Optional)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Shown on your ID card, PNG download &amp; print copy for quick visual identification.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-primary transition-colors hover:border-amber-500/60"
                  >
                    <Upload className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>Upload Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCamera}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-primary transition-colors hover:border-amber-500/60"
                  >
                    <Camera className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>Take Photo</span>
                  </button>
                  {profile.photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        updateField("photoDataUrl", "");
                        setPhotoError(null);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20"
                    >
                      <X className="h-3.5 w-3.5 shrink-0" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {cameraOpen && (
              <div className="mt-4 space-y-3 border-t border-hairline pt-4">
                <div className="text-center font-mono text-[11px] uppercase tracking-wider text-muted">
                  Live Camera Preview · Center Your Face
                </div>
                <div className="mx-auto w-full max-w-[240px] overflow-hidden rounded-xl border border-border-strong bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="aspect-square w-full object-cover"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCaptureCamera}
                    className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400"
                  >
                    <Camera className="h-4 w-4 shrink-0" />
                    <span>Capture Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline bg-surface px-4 py-2 text-xs font-medium text-muted transition-colors hover:text-primary"
                  >
                    <span>Cancel</span>
                  </button>
                </div>
              </div>
            )}

            {photoError && (
              <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                {photoError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <div className="col-span-2">
              <label htmlFor="med-name" className="mb-1.5 block text-xs font-medium text-muted">
                Full Name
              </label>
              <input
                id="med-name"
                type="text"
                maxLength={60}
                value={profile.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2.5 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="med-age" className="mb-1.5 block text-xs font-medium text-muted">
                Age
              </label>
              <input
                id="med-age"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={profile.age}
                onChange={(e) => updateField("age", e.target.value)}
                placeholder="16"
                className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2.5 font-mono text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="med-gender" className="mb-1.5 block text-xs font-medium text-muted">
                Gender
              </label>
              <select
                id="med-gender"
                value={profile.gender ?? ""}
                onChange={(e) => updateField("gender", e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3 py-2.5 text-base text-primary focus:border-amber-500 focus:outline-none sm:text-sm"
              >
                <option value="">Select</option>
                {GENDER_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-muted">
              Blood Group
            </span>
            <div className="grid grid-cols-4 gap-2">
              {BLOOD_GROUPS.map((bg) => {
                const active = profile.bloodGroup === bg;
                return (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => updateField("bloodGroup", bg)}
                    className={`min-h-[44px] rounded-lg border py-2.5 font-mono text-sm font-semibold transition-colors active:scale-95 ${
                      active
                        ? "border-red-500/70 bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                        : "border-hairline bg-surface-subtle text-muted hover:border-border-strong hover:text-primary"
                    }`}
                  >
                    {bg}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="med-allergies" className="mb-1.5 block text-xs font-medium text-muted">
              Allergies (Medicine / Food)
            </label>
            <textarea
              id="med-allergies"
              rows={2}
              maxLength={120}
              value={profile.allergies}
              onChange={(e) => updateField("allergies", e.target.value)}
              placeholder="e.g. Penicillin allergy, Peanut sensitivity"
              className="w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2.5 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="med-medications" className="mb-1.5 block text-xs font-medium text-muted">
              Daily Medicines &amp; Medical Conditions
            </label>
            <textarea
              id="med-medications"
              rows={2}
              maxLength={140}
              value={profile.medications ?? ""}
              onChange={(e) => updateField("medications", e.target.value)}
              placeholder="e.g. Salbutamol inhaler (Asthma), Insulin, BP medicine"
              className="w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2.5 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="med-ice-name" className="mb-1.5 block text-xs font-medium text-muted">
                Primary Emergency Contact
              </label>
              <input
                id="med-ice-name"
                type="text"
                maxLength={50}
                value={profile.emergencyContactName}
                onChange={(e) => updateField("emergencyContactName", e.target.value)}
                placeholder="Rajesh Sharma (Father)"
                className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2.5 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="med-ice-phone" className="mb-1.5 block text-xs font-medium text-muted">
                Primary Emergency Phone
              </label>
              <input
                id="med-ice-phone"
                type="tel"
                maxLength={24}
                value={profile.emergencyPhone}
                onChange={(e) => updateField("emergencyPhone", e.target.value)}
                placeholder="+91 98110 42710"
                className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2.5 font-mono text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="med-ice-secondary" className="mb-1.5 block text-xs font-medium text-muted">
                Backup Contact (Name &amp; Phone)
              </label>
              <input
                id="med-ice-secondary"
                type="text"
                maxLength={70}
                value={profile.secondaryContact ?? ""}
                onChange={(e) => updateField("secondaryContact", e.target.value)}
                placeholder="Meera Sharma | +91 98110 42711"
                className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2.5 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="med-location" className="mb-1.5 block text-xs font-medium text-muted">
                Home City / Village
              </label>
              <input
                id="med-location"
                type="text"
                maxLength={60}
                value={profile.location}
                onChange={(e) => updateField("location", e.target.value)}
                placeholder="e.g. Varanasi, Uttar Pradesh"
                className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface-subtle px-3.5 py-2.5 text-base text-primary placeholder:text-faint focus:border-amber-500 focus:outline-none sm:text-sm"
              />
            </div>
          </div>
        </div>

        <div className="mt-7">
          <button
            type="button"
            onClick={handleGenerateCard}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99]"
          >
            <span>Generate Offline QR Card</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    );
  }

  // STEP 2: SCANNABLE CARD & EXPORT
  if (isGeneratingCard) {
    return (
      <section className="anim-panel-enter mx-auto max-w-3xl py-2 no-print">
        <div className="relative overflow-hidden rounded-2xl border border-hairline bg-surface p-6 shadow-xs dark:shadow-none sm:p-8">
          <div className="pointer-events-none absolute top-0 left-0 h-0.5 w-1/3 bg-amber-500 anim-ai-scan dark:bg-amber-400" />
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-400">
              <Cpu className="h-5 w-5 animate-spin" />
            </div>
            <div>
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Preparing Offline Card
              </div>
              <h2 className="mt-0.5 text-lg font-bold text-primary sm:text-xl">
                Building scannable QR code...
              </h2>
            </div>
          </div>
          <p className="mt-4 font-mono text-xs text-muted">
            Packing {qrPayload.length} bytes of plain text for offline camera scans.
          </p>
        </div>
      </section>
    );
  }

  return (
    <div key="med-step-2" className="anim-panel-enter mx-auto max-w-3xl space-y-5 py-1 sm:py-2">
      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 no-print">
        <button
          type="button"
          onClick={() => setStep(1)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-hairline bg-surface px-4 py-2.5 text-sm font-medium text-primary shadow-xs transition-colors hover:border-border-strong dark:shadow-none"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>Edit Details</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-hairline bg-surface px-4 py-2.5 text-sm font-medium text-primary shadow-xs transition-colors hover:border-amber-500/50 dark:shadow-none sm:ml-auto"
        >
          <Printer className="h-4 w-4 shrink-0" />
          <span>Print Card</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={!qrDataUrl}
          className="col-span-2 inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99] disabled:opacity-50 sm:col-span-1 sm:min-h-[44px]"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>Download PNG</span>
        </button>
      </div>

      {/* Printable ID Card */}
      <div className="print-only-card-wrapper">
        <article className="print-card overflow-hidden rounded-2xl border border-hairline bg-surface shadow-lg dark:shadow-xl">
          <div className="print-badge-red flex items-center justify-between gap-2 bg-red-600 px-4 py-3 text-white sm:px-6 sm:py-3.5">
            <div className="flex min-w-0 items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span className="truncate text-xs font-bold uppercase tracking-wider sm:text-sm">
                Emergency Medical ID
              </span>
            </div>
            <span className="shrink-0 whitespace-nowrap font-mono text-xs font-semibold">{CARD_ID}</span>
          </div>

          <div className="grid grid-cols-1 gap-4 p-4 sm:gap-5 sm:p-6 md:grid-cols-12">
            <div className="space-y-3.5 md:col-span-7">
              <div className="flex items-start gap-3.5 sm:items-center sm:gap-4">
                {profile.photoDataUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={profile.photoDataUrl}
                    alt={`${(profile.fullName ?? "").trim() || "Person"} portrait`}
                    className="h-24 w-24 shrink-0 rounded-xl border-2 border-border-strong object-cover sm:h-28 sm:w-28"
                  />
                ) : (
                  <div className="flex h-16 w-20 shrink-0 flex-col items-center justify-center rounded-xl border border-red-300 bg-red-50 text-center dark:border-red-500/50 dark:bg-[#0C0E12]">
                    <span className="font-mono text-[10px] uppercase text-muted">Blood</span>
                    <span className="font-mono text-2xl font-bold text-red-600 dark:text-red-400">
                      {profile.bloodGroup}
                    </span>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold leading-snug break-words text-primary sm:text-xl">
                    {(profile.fullName ?? "").trim() || "NOT SPECIFIED"}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="whitespace-nowrap font-mono">
                      Age: {(profile.age ?? "").trim() || "N/A"}
                      {(profile.gender ?? "").trim() ? ` · ${(profile.gender ?? "").trim()}` : ""}
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="break-words">
                        {(profile.location ?? "").trim() || "Location N/A"}
                      </span>
                    </span>
                  </div>
                  {profile.photoDataUrl && (
                    <div className="mt-2.5 inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-red-300 bg-red-50 px-3 py-1 dark:border-red-500/50 dark:bg-[#0C0E12]">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                        Blood Group
                      </span>
                      <span className="font-mono text-lg font-bold text-red-600 dark:text-red-400">
                        {profile.bloodGroup}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-hairline bg-surface-subtle p-3.5 sm:p-4 dark:border-transparent">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  <HeartPulse className="h-4 w-4 shrink-0" />
                  <span>Allergies</span>
                </div>
                <p className="mt-1.5 break-words text-sm leading-relaxed text-primary">
                  {(profile.allergies ?? "").trim() || "None reported"}
                </p>
              </div>

              <div className="rounded-xl border border-hairline bg-surface-subtle p-3.5 sm:p-4 dark:border-transparent">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                  <Pill className="h-4 w-4 shrink-0" />
                  <span>Daily Medicines &amp; Conditions</span>
                </div>
                <p className="mt-1.5 break-words text-sm leading-relaxed text-primary">
                  {(profile.medications ?? "").trim() || "None reported"}
                </p>
              </div>

              <div className="rounded-xl border border-hairline bg-surface-subtle p-3.5 sm:p-4 dark:border-transparent">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  <PhoneCall className="h-4 w-4 shrink-0" />
                  <span>Emergency Contacts</span>
                </div>
                <div className="mt-1.5 break-words text-sm font-semibold text-primary">
                  {(profile.emergencyContactName ?? "").trim() || "Not specified"}
                </div>
                <div className="mt-0.5 break-all font-mono text-base font-bold text-amber-700 tabular-nums dark:text-amber-400">
                  {(profile.emergencyPhone ?? "").trim() || "Phone not set"}
                </div>
                {(profile.secondaryContact ?? "").trim() && (
                  <div className="mt-2 border-t border-hairline pt-2 break-words text-xs leading-relaxed text-muted">
                    <span className="font-semibold text-primary">Backup:</span>{" "}
                    {(profile.secondaryContact ?? "").trim()}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-xl border border-hairline bg-surface-subtle p-5 sm:p-6 md:col-span-5 dark:border-transparent">
              {qrError ? (
                <div className="text-center text-xs text-red-600 dark:text-red-400">{qrError}</div>
              ) : qrDataUrl ? (
                <div className="rounded-lg border border-hairline bg-white p-3 shadow-xs dark:border-transparent dark:shadow-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt="Scannable offline emergency medical QR code"
                    className="h-48 w-48"
                  />
                </div>
              ) : (
                <div className="flex h-48 w-48 items-center justify-center text-xs text-muted">
                  Generating QR...
                </div>
              )}
              <div className="mt-3.5 flex items-center gap-1.5 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                <span>Scan in Airplane Mode</span>
              </div>
              <p className="mt-1.5 max-w-[220px] text-center text-[11px] leading-relaxed text-muted">
                Contains blood group, allergies, daily medicines &amp; emergency contacts
              </p>
            </div>
          </div>
        </article>
      </div>

      <div className="no-print space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setShowHowToUse((v) => !v)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-700 transition-colors hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-300"
          >
            <HelpCircle className="h-4 w-4" />
            <span>How to use</span>
            {showHowToUse ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRawPayload((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-primary"
          >
            {showRawPayload ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span>
              {showRawPayload ? "Hide" : "Inspect"} encoded offline QR text ({qrPayload.length} bytes)
            </span>
          </button>
        </div>

        {showHowToUse && (
          <div className="rounded-xl border border-hairline bg-surface p-5 text-sm text-primary shadow-xs dark:shadow-none">
            <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-400">
              How to Use Your ReadyKit Offline QR Card &amp; App
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-secondary">
              <li>
                <span className="font-semibold text-primary">1. Set as Phone Lock Screen Wallpaper:</span>{" "}
                Click <span className="font-semibold text-primary">Download PNG</span> and set the saved image as your phone&apos;s lock screen wallpaper. First responders can read your details and scan your QR without unlocking your phone.
              </li>
              <li>
                <span className="font-semibold text-primary">2. Print &amp; Carry in Wallet or Bag:</span>{" "}
                Click <span className="font-semibold text-primary">Print Card</span>, cut it out, and keep a copy inside your wallet, school bag, or emergency go-bag in case your phone battery runs out.
              </li>
              <li>
                <span className="font-semibold text-primary">3. Works 100% Offline (No Internet Needed):</span>{" "}
                All medical info is saved inside the QR pattern as plain text. Any normal smartphone camera can scan and read it even in Airplane Mode or zero-network zones.
              </li>
              <li>
                <span className="font-semibold text-primary">4. Use the Full ReadyKit Toolkit:</span>{" "}
                Plan drinking water, chlorine drops, food, and your go-bag checklist in{" "}
                <span className="font-semibold text-primary">Survival &amp; Water</span>, use{" "}
                <span className="font-semibold text-primary">Voice First-Aid</span> for hands-free spoken emergency steps, and generate a QR card here for every family member.
              </li>
            </ul>
          </div>
        )}

        {showRawPayload && (
          <pre className="overflow-x-auto rounded-xl border border-hairline bg-surface p-4 font-mono text-xs leading-relaxed text-primary shadow-xs dark:shadow-none">
            {qrPayload}
          </pre>
        )}
      </div>
    </div>
  );
}
