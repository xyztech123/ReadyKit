"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Volume2, Square, Sun, Siren, X, Radio } from "lucide-react";
import { SosBeacon3DViewer } from "@/components/SosBeacon3DViewer";

interface SosSignalModuleProps {
  stopSignalRef?: RefObject<(() => void) | null>;
}

// International SOS timing sequence: 3 short (S), 3 long (O), 3 short (S)
const SOS_PATTERN: { symbol: "." | "-"; durationMs: number; gapAfterMs: number }[] = [
  // S (3 short)
  { symbol: ".", durationMs: 180, gapAfterMs: 160 },
  { symbol: ".", durationMs: 180, gapAfterMs: 160 },
  { symbol: ".", durationMs: 180, gapAfterMs: 420 },
  // O (3 long)
  { symbol: "-", durationMs: 520, gapAfterMs: 160 },
  { symbol: "-", durationMs: 520, gapAfterMs: 160 },
  { symbol: "-", durationMs: 520, gapAfterMs: 420 },
  // S (3 short)
  { symbol: ".", durationMs: 180, gapAfterMs: 160 },
  { symbol: ".", durationMs: 180, gapAfterMs: 160 },
  { symbol: ".", durationMs: 180, gapAfterMs: 1100 },
];

export function SosSignalModule({ stopSignalRef }: SosSignalModuleProps) {
  const [whistleOn, setWhistleOn] = useState(false);
  const [whistleBeatIndex, setWhistleBeatIndex] = useState<number>(-1);
  const [silentStrobeOn, setSilentStrobeOn] = useState(false);
  const [silentStrobeBeatIndex, setSilentStrobeBeatIndex] = useState<number>(-1);
  const [torchOpen, setTorchOpen] = useState(false);
  const [beaconOpen, setBeaconOpen] = useState(false);
  const [beaconLit, setBeaconLit] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const whistleTimerRef = useRef<number | null>(null);
  const whistleSessionRef = useRef<number>(0);

  const silentStrobeTimerRef = useRef<number | null>(null);
  const silentStrobeSessionRef = useRef<number>(0);

  const beaconTimerRef = useRef<number | null>(null);
  const beaconSessionRef = useRef<number>(0);
  const torchSessionRef = useRef<number>(0);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const wasFullscreenRef = useRef<boolean>(false);

  const stopCameraTorch = useCallback(() => {
    cameraTrackRef.current = null;
    if (cameraStreamRef.current) {
      for (const track of cameraStreamRef.current.getTracks()) {
        track.stop();
      }
      cameraStreamRef.current = null;
    }
  }, []);

  const setCameraTorchLevel = useCallback((on: boolean) => {
    const track = cameraTrackRef.current;
    if (!track || track.readyState !== "live") return;
    track
      .applyConstraints({
        advanced: [{ torch: on } as MediaTrackConstraintSet],
      })
      .catch(() => {});
  }, []);

  const acquireCameraTorch = useCallback(
    (isStillActive: () => boolean, initialOn: boolean) => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: { ideal: "environment" } } })
        .then(async (stream) => {
          if (!isStillActive()) {
            for (const t of stream.getTracks()) t.stop();
            return;
          }
          const track = stream.getVideoTracks()[0];
          const caps = track?.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
          if (track && caps?.torch) {
            cameraStreamRef.current = stream;
            cameraTrackRef.current = track;
            if (initialOn) {
              await track.applyConstraints({
                advanced: [{ torch: true } as MediaTrackConstraintSet],
              });
            }
          } else {
            for (const t of stream.getTracks()) t.stop();
          }
        })
        .catch(() => {});
    },
    []
  );

  const enterFullBrightness = useCallback(() => {
    if (typeof document !== "undefined" && document.documentElement.requestFullscreen) {
      if (!document.fullscreenElement) {
        document.documentElement
          .requestFullscreen()
          .then(() => {
            wasFullscreenRef.current = true;
          })
          .catch(() => {});
      }
    }
    if (typeof navigator !== "undefined" && "wakeLock" in navigator) {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
      };
      nav.wakeLock
        ?.request("screen")
        .then((lock) => {
          wakeLockRef.current = lock;
        })
        .catch(() => {});
    }
  }, []);

  const exitFullBrightness = useCallback(() => {
    wasFullscreenRef.current = false;
    if (typeof document !== "undefined" && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const stopWhistle = useCallback(() => {
    whistleSessionRef.current += 1;
    if (whistleTimerRef.current !== null) {
      window.clearTimeout(whistleTimerRef.current);
      whistleTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(0);
    }
    setWhistleOn(false);
    setWhistleBeatIndex(-1);
  }, []);

  const stopSilentStrobe = useCallback(() => {
    silentStrobeSessionRef.current += 1;
    if (silentStrobeTimerRef.current !== null) {
      window.clearTimeout(silentStrobeTimerRef.current);
      silentStrobeTimerRef.current = null;
    }
    setSilentStrobeOn(false);
    setSilentStrobeBeatIndex(-1);
  }, []);

  const stopBeacon = useCallback(() => {
    beaconSessionRef.current += 1;
    if (beaconTimerRef.current !== null) {
      window.clearTimeout(beaconTimerRef.current);
      beaconTimerRef.current = null;
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(0);
    }
    setBeaconOpen(false);
    setBeaconLit(false);
    stopCameraTorch();
    exitFullBrightness();
  }, [exitFullBrightness, stopCameraTorch]);

  const stopTorch = useCallback(() => {
    torchSessionRef.current += 1;
    setTorchOpen(false);
    stopCameraTorch();
    exitFullBrightness();
  }, [exitFullBrightness, stopCameraTorch]);

  const stopAllSignals = useCallback(() => {
    stopWhistle();
    stopSilentStrobe();
    stopBeacon();
    stopTorch();
  }, [stopWhistle, stopSilentStrobe, stopBeacon, stopTorch]);

  useEffect(() => {
    if (stopSignalRef) {
      stopSignalRef.current = stopAllSignals;
    }
  }, [stopSignalRef, stopAllSignals]);

  useEffect(() => {
    return () => {
      whistleSessionRef.current += 1;
      silentStrobeSessionRef.current += 1;
      beaconSessionRef.current += 1;
      if (whistleTimerRef.current !== null) {
        window.clearTimeout(whistleTimerRef.current);
      }
      if (silentStrobeTimerRef.current !== null) {
        window.clearTimeout(silentStrobeTimerRef.current);
      }
      if (beaconTimerRef.current !== null) {
        window.clearTimeout(beaconTimerRef.current);
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
      stopCameraTorch();
    };
  }, [stopCameraTorch]);

  useEffect(() => {
    if (!torchOpen && !beaconOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopTorch();
        stopBeacon();
      }
    };
    const onFullscreenChange = () => {
      if (wasFullscreenRef.current && !document.fullscreenElement) {
        wasFullscreenRef.current = false;
        stopTorch();
        stopBeacon();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [torchOpen, beaconOpen, stopBeacon, stopTorch]);

  const startWhistle = () => {
    if (typeof window === "undefined") return;
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;

    stopWhistle();
    stopSilentStrobe();
    const session = whistleSessionRef.current;
    const ctx = new AudioContextCtor();
    audioCtxRef.current = ctx;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    // Focus energy on 2.8 kHz (ear + small speaker peak), then saturate to full 0 dBFS RMS ceiling
    const eqBoost = ctx.createBiquadFilter();
    eqBoost.type = "peaking";
    eqBoost.frequency.setValueAtTime(2800, ctx.currentTime);
    eqBoost.Q.setValueAtTime(1.2, ctx.currentTime);
    eqBoost.gain.setValueAtTime(9, ctx.currentTime);

    const shaper = ctx.createWaveShaper();
    const samples = 2048;
    const curve = new Float32Array(samples);
    const norm = Math.tanh(3.5);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * 3.5) / norm;
    }
    shaper.curve = curve;
    shaper.oversample = "2x";

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-0.5, ctx.currentTime);
    limiter.knee.setValueAtTime(0, ctx.currentTime);
    limiter.ratio.setValueAtTime(20, ctx.currentTime);
    limiter.attack.setValueAtTime(0.001, ctx.currentTime);
    limiter.release.setValueAtTime(0.05, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(1.0, ctx.currentTime);

    eqBoost.connect(shaper);
    shaper.connect(limiter);
    limiter.connect(masterGain);
    masterGain.connect(ctx.destination);

    setWhistleOn(true);

    const playTone = (durationMs: number) => {
      const now = ctx.currentTime;
      const oscLow = ctx.createOscillator();
      const oscHighA = ctx.createOscillator();
      const oscHighB = ctx.createOscillator();
      const gain = ctx.createGain();

      // Dual-chamber rescue whistle (1850 Hz punch + 2750/2920 Hz beat) for maximum cut-through
      oscLow.type = "square";
      oscLow.frequency.setValueAtTime(1850, now);
      oscHighA.type = "square";
      oscHighA.frequency.setValueAtTime(2750, now);
      oscHighB.type = "sawtooth";
      oscHighB.frequency.setValueAtTime(2920, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(1.0, now + 0.008);
      gain.gain.setValueAtTime(1.0, now + durationMs / 1000 - 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);

      oscLow.connect(gain);
      oscHighA.connect(gain);
      oscHighB.connect(gain);
      gain.connect(eqBoost);

      oscLow.start(now);
      oscHighA.start(now);
      oscHighB.start(now);
      oscLow.stop(now + durationMs / 1000);
      oscHighA.stop(now + durationMs / 1000);
      oscHighB.stop(now + durationMs / 1000);
    };

    const runStep = (idx: number) => {
      if (whistleSessionRef.current !== session) return;
      const step = SOS_PATTERN[idx];
      setWhistleBeatIndex(idx);
      playTone(step.durationMs);

      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(step.durationMs);
      }

      whistleTimerRef.current = window.setTimeout(() => {
        if (whistleSessionRef.current !== session) return;
        setWhistleBeatIndex(-1);
        whistleTimerRef.current = window.setTimeout(() => {
          runStep((idx + 1) % SOS_PATTERN.length);
        }, step.gapAfterMs);
      }, step.durationMs);
    };

    runStep(0);
  };

  const startSilentStrobe = () => {
    stopWhistle();
    stopTorch();
    stopBeacon();
    stopSilentStrobe();
    const session = silentStrobeSessionRef.current;
    setSilentStrobeOn(true);

    const runPulse = (idx: number) => {
      if (silentStrobeSessionRef.current !== session) return;
      const step = SOS_PATTERN[idx];
      setSilentStrobeBeatIndex(idx);

      silentStrobeTimerRef.current = window.setTimeout(() => {
        if (silentStrobeSessionRef.current !== session) return;
        setSilentStrobeBeatIndex(-1);
        silentStrobeTimerRef.current = window.setTimeout(() => {
          runPulse((idx + 1) % SOS_PATTERN.length);
        }, step.gapAfterMs);
      }, step.durationMs);
    };

    runPulse(0);
  };

  const startTorch = () => {
    stopSilentStrobe();
    stopBeacon();
    torchSessionRef.current += 1;
    const session = torchSessionRef.current;
    setTorchOpen(true);
    enterFullBrightness();
    acquireCameraTorch(() => torchSessionRef.current === session, true);
  };

  const startBeacon = () => {
    stopSilentStrobe();
    stopTorch();
    stopBeacon();
    const session = beaconSessionRef.current;
    setBeaconOpen(true);
    enterFullBrightness();
    acquireCameraTorch(() => beaconSessionRef.current === session, false);

    const runFlash = (idx: number) => {
      if (beaconSessionRef.current !== session) return;
      const step = SOS_PATTERN[idx];
      setBeaconLit(true);
      setCameraTorchLevel(true);

      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(step.durationMs);
      }

      beaconTimerRef.current = window.setTimeout(() => {
        if (beaconSessionRef.current !== session) return;
        setBeaconLit(false);
        setCameraTorchLevel(false);
        beaconTimerRef.current = window.setTimeout(() => {
          runFlash((idx + 1) % SOS_PATTERN.length);
        }, step.gapAfterMs);
      }, step.durationMs);
    };

    runFlash(0);
  };

  const activeMorseIndex = whistleOn
    ? whistleBeatIndex
    : silentStrobeOn
      ? silentStrobeBeatIndex
      : -1;
  const beaconActive = whistleOn || silentStrobeOn || beaconOpen;
  const beaconStrobeLit =
    (whistleOn && whistleBeatIndex >= 0) ||
    (silentStrobeOn && silentStrobeBeatIndex >= 0) ||
    (beaconOpen && beaconLit);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-hairline bg-surface p-5 shadow-xs dark:shadow-none sm:p-6">
        <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <h2 className="text-xl font-semibold text-primary">SOS Signal &amp; Optical Beacon</h2>
            <p className="mt-1 text-sm text-muted">
              Offline distress tools synchronized with international SOS Morse cadence to alert rescue teams in darkness.
            </p>

            <div className="mt-4 rounded-xl border border-hairline bg-surface-subtle p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {beaconActive && (
                  <span className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-red-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-red-700 transition-colors dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        beaconStrobeLit
                          ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.9)]"
                          : "bg-red-400/50"
                      }`}
                    />
                    TRANSMITTING · S·O·S
                  </span>
                )}

                <button
                  type="button"
                  onClick={silentStrobeOn ? stopSilentStrobe : startSilentStrobe}
                  className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    silentStrobeOn
                      ? "border-red-500/50 bg-red-600 text-white hover:bg-red-500"
                      : "border-hairline bg-surface text-primary hover:border-border-strong"
                  }`}
                >
                  {silentStrobeOn ? <Square className="h-3.5 w-3.5" /> : <Radio className="h-3.5 w-3.5" />}
                  <span>{silentStrobeOn ? "Stop Strobe" : "Silent Strobe"}</span>
                </button>
              </div>

              <div
                aria-hidden="true"
                className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-2.5"
              >
                {SOS_PATTERN.map((item, idx) => {
                  const active = activeMorseIndex === idx;
                  return (
                    <span
                      key={idx}
                      className={`rounded-full transition-colors duration-75 ${
                        item.symbol === "-" ? "h-2 w-5" : "h-2 w-2"
                      } ${
                        active
                          ? "bg-red-600 shadow-[0_0_8px_rgba(220,38,38,0.8)] dark:bg-red-500"
                          : "bg-border-strong dark:bg-[#2D3442]"
                      } ${idx === 2 || idx === 5 ? "mr-1.5" : ""}`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div className="sm:col-span-5">
            <SosBeacon3DViewer
              isActive={beaconActive}
              isLit={beaconStrobeLit}
              torchMode={torchOpen}
              className="mx-auto h-[205px] w-full max-w-[300px] sm:h-[225px] sm:max-w-none"
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* 1. Loud Rescue Whistle */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-hairline bg-surface p-6 shadow-xs dark:shadow-none">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-primary">Rescue Whistle</h3>
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                  whistleOn
                    ? "border-red-300 bg-red-50 text-red-600 dark:border-red-500/60 dark:bg-red-500/15 dark:text-red-400"
                    : "border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-400"
                }`}
              >
                <Volume2 className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Plays a sharp SOS whistle tone from your speaker so rescuers can hear you.
            </p>

            {/* Live Morse Indicator */}
            <div
              aria-hidden="true"
              className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface-subtle px-3 py-3"
            >
              {SOS_PATTERN.map((item, idx) => {
                const active = whistleBeatIndex === idx;
                return (
                  <span
                    key={idx}
                    className={`rounded-full transition-colors duration-75 ${
                      item.symbol === "-" ? "h-2.5 w-6" : "h-2.5 w-2.5"
                    } ${active ? "bg-red-600 dark:bg-red-500" : "bg-border-strong dark:bg-[#2D3442]"} ${
                      idx === 2 || idx === 5 ? "mr-2" : ""
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={whistleOn ? stopWhistle : startWhistle}
            className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors active:scale-[0.99] ${
              whistleOn
                ? "bg-red-600 text-white hover:bg-red-500"
                : "bg-amber-500 text-slate-950 hover:bg-amber-400"
            }`}
          >
            {whistleOn ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            <span>{whistleOn ? "Stop Whistle" : "Start SOS Whistle"}</span>
          </button>
        </section>

        {/* 2. Bright Screen Flashlight */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-hairline bg-surface p-6 shadow-xs dark:shadow-none">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-primary">Screen Flashlight</h3>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-surface-subtle text-primary">
                <Sun className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Turns your entire screen bright white for an instant emergency light during a power cut.
            </p>
          </div>

          <button
            type="button"
            onClick={startTorch}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-900 bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] dark:border-[#334155] dark:bg-[#F4F4F5] dark:text-[#0C0E12] dark:hover:bg-white"
          >
            <Sun className="h-4 w-4" />
            <span>Turn On White Light</span>
          </button>
        </section>

        {/* 3. Flashing Red SOS Beacon */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-hairline bg-surface p-6 shadow-xs dark:shadow-none">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-primary">Flashing Red SOS</h3>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-300 bg-red-50 text-red-600 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-400">
                <Siren className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Flashes bright red in the SOS signal (3 short · 3 long · 3 short) so search teams spot you at night.
            </p>
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400/90">
              Note: flashes bright red quickly.
            </p>
          </div>

          <button
            type="button"
            onClick={startBeacon}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-500 active:scale-[0.99]"
          >
            <Siren className="h-4 w-4" />
            <span>Start Flashing SOS</span>
          </button>
        </section>
      </div>

      {/* Full-Screen Bright White Torch Overlay */}
      {torchOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Screen Flashlight"
            style={{ backgroundColor: "color(display-p3 1 1 1)" }}
            className="fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-end bg-white pb-[max(2.25rem,env(safe-area-inset-bottom))]"
          >
            <button
              type="button"
              onClick={stopTorch}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-zinc-200 bg-white px-7 py-3 text-sm font-semibold text-zinc-600 shadow-sm hover:border-zinc-400 hover:text-zinc-900"
            >
              <X className="h-4 w-4" />
              <span>Turn Off Light</span>
            </button>
          </div>,
          document.body
        )}

      {/* Full-Screen Flashing SOS Beacon Overlay */}
      {beaconOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Flashing SOS Signal"
            style={{
              backgroundColor: beaconLit ? "color(display-p3 1 0 0)" : "#000000",
            }}
            className={`fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-between pt-12 pb-[max(2.5rem,env(safe-area-inset-bottom))] transition-none ${
              beaconLit ? "bg-[#FF0000]" : "bg-black"
            }`}
          >
            <div />
            <div
              className={`font-mono text-8xl font-bold tracking-widest select-none ${
                beaconLit
                  ? "text-white drop-shadow-[0_0_32px_rgba(255,255,255,1)]"
                  : "text-transparent"
              }`}
            >
              SOS
            </div>
            <button
              type="button"
              onClick={stopBeacon}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/30 bg-black/50 px-7 py-3 text-sm font-semibold text-white hover:bg-black/80"
            >
              <X className="h-4 w-4" />
              <span>Stop Beacon</span>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}
