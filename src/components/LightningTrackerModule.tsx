"use client";

import { useEffect, useRef, useState } from "react";
import {
  CloudLightning,
  Volume2,
  X,
  RotateCcw,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  TrendingDown,
  TrendingUp,
  Minus,
} from "lucide-react";
import { useLocalStorageState } from "@/lib/use-local-storage";
import { StormCloud3DViewer, type StormZone } from "@/components/StormCloud3DViewer";

interface LightningStrike {
  id: string;
  seconds: number;
  meters: number;
  km: number;
  timestamp: number;
}

const SPEED_OF_SOUND_MPS = 343;
const GAUGE_MAX_KM = 15;
const STORAGE_STRIKES_KEY = "readykit_lightning_strikes_v1";
const EMPTY_STRIKES: LightningStrike[] = [];

const SAFETY_RULES = [
  "Under 5 km (< 15s) is immediate danger; 5–10 km (15–30s) is the NDMA 30-30 caution zone — seek shelter indoors.",
  "Stay away from tall isolated trees, open fields, metallic poles, rooftops, and water bodies.",
  "Inside a building, avoid corded appliances, plumbing taps, and open windows during active thunder.",
  "Follow the 30-30 Rule: wait 30 minutes after the last thunderclap before going back outdoors.",
];

function getSafetyStatus(km: number) {
  if (km < 5) {
    return {
      shortLabel: "DANGER",
      label: "DANGER — Go Indoors Now",
      textClass: "text-red-600 dark:text-red-400",
      badgeClass:
        "border-red-300 bg-red-50 text-red-800 dark:border-red-500/50 dark:bg-red-500/15 dark:text-red-300",
    };
  }
  if (km < 10) {
    return {
      shortLabel: "CAUTION",
      label: "CAUTION — Seek Shelter",
      textClass: "text-amber-700 dark:text-amber-400",
      badgeClass:
        "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-300",
    };
  }
  return {
    shortLabel: "DISTANT",
    label: "DISTANT — Lower Risk",
    textClass: "text-emerald-700 dark:text-emerald-400",
    badgeClass:
      "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/50 dark:bg-emerald-500/15 dark:text-emerald-300",
  };
}

function getTrendBadge(latestKm: number, previousKm: number) {
  const delta = latestKm - previousKm;
  if (delta <= -0.3) {
    return {
      label: "Getting Closer",
      className:
        "border-red-300 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300",
      icon: TrendingDown,
    };
  }
  if (delta >= 0.3) {
    return {
      label: "Moving Away",
      className:
        "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300",
      icon: TrendingUp,
    };
  }
  return {
    label: "Steady Distance",
    className: "border-hairline bg-surface-elevated text-secondary dark:border-[#334155] dark:bg-[#13161C]",
    icon: Minus,
  };
}

export function LightningTrackerModule() {
  const [strikes, setStrikes] = useLocalStorageState<LightningStrike[]>(
    STORAGE_STRIKES_KEY,
    EMPTY_STRIKES
  );
  const [isTiming, setIsTiming] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [showSafetyRules, setShowSafetyRules] = useState(false);
  const [flashPingKey, setFlashPingKey] = useState(0);

  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isTiming) return;
    const id = window.setInterval(() => {
      if (startRef.current !== null) {
        setElapsedMs(performance.now() - startRef.current);
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [isTiming]);

  const handleStartTimer = () => {
    startRef.current = performance.now();
    setElapsedMs(0);
    setFlashPingKey((k) => k + 1);
    setIsTiming(true);
  };

  const handleStopAndCalculate = () => {
    if (startRef.current === null) return;
    const rawMs = performance.now() - startRef.current;
    const seconds = Math.max(0.1, Number((rawMs / 1000).toFixed(1)));
    const meters = seconds * SPEED_OF_SOUND_MPS;
    const km = meters / 1000;

    startRef.current = null;
    setIsTiming(false);
    setElapsedMs(rawMs);

    const entry: LightningStrike = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      seconds,
      meters,
      km,
      timestamp: Date.now(),
    };
    setStrikes((prev) => [entry, ...prev].slice(0, 6));
  };

  const handleCancelTimer = () => {
    startRef.current = null;
    setIsTiming(false);
    setElapsedMs(0);
  };

  const liveSeconds = elapsedMs / 1000;
  const liveKm = (liveSeconds * SPEED_OF_SOUND_MPS) / 1000;
  const liveSafety = getSafetyStatus(liveKm);
  const latest = strikes[0] ?? null;
  const previous = strikes[1] ?? null;
  const safety = latest ? getSafetyStatus(latest.km) : null;
  const trend = latest && previous ? getTrendBadge(latest.km, previous.km) : null;
  const gaugeKm = isTiming ? liveKm : latest ? latest.km : 0;
  const gaugePercent = Math.min(100, Math.max(0, (gaugeKm / GAUGE_MAX_KM) * 100));
  const hasReading = isTiming || latest !== null;
  const stormZone: StormZone = !hasReading
    ? "idle"
    : gaugeKm < 5
    ? "danger"
    : gaugeKm < 10
    ? "caution"
    : "distant";

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-1 sm:py-2">
      {/* Main 2-Tap Timer Card */}
      <section className="rounded-2xl border border-hairline bg-surface p-5 shadow-xs dark:shadow-none sm:p-7">
        <div className="text-center">
          <h2 className="text-xl font-bold text-primary sm:text-2xl">
            Lightning Distance Tracker
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Tap when you see lightning, tap again when you hear thunder.
          </p>
        </div>

        {/* Live Counter / Idle Readout */}
        <div className="relative mt-5 overflow-hidden rounded-2xl border border-hairline bg-surface-subtle px-4 py-6 text-center">
          {flashPingKey > 0 && (
            <div
              key={flashPingKey}
              aria-hidden="true"
              className="anim-lightning-flash pointer-events-none absolute inset-0 rounded-2xl border border-amber-400/80 bg-amber-400/20 dark:border-amber-300/80 dark:bg-amber-400/15"
            />
          )}

          {isTiming && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <span className="anim-soundwave-ring absolute h-36 w-36 rounded-full border border-amber-500/45 dark:border-amber-400/35" />
              <span
                className="anim-soundwave-ring absolute h-36 w-36 rounded-full border border-amber-500/45 dark:border-amber-400/35"
                style={{ animationDelay: "1.1s" }}
              />
            </div>
          )}

          <div className="relative z-10 grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
            <div className="text-center sm:col-span-7 sm:text-left">
              {isTiming ? (
                <>
                  <span
                    className={`inline-flex items-center rounded-lg border px-3 py-1 font-mono text-xs font-semibold ${liveSafety.badgeClass}`}
                  >
                    {liveSafety.label}
                  </span>
                  <div className="mt-2 font-mono text-4xl font-bold text-primary tabular-nums sm:text-5xl">
                    {liveSeconds.toFixed(1)} s
                  </div>
                  <div className={`mt-1.5 font-mono text-sm tabular-nums ${liveSafety.textClass}`}>
                    ≈ {liveKm.toFixed(2)} km away
                  </div>
                </>
              ) : latest && safety ? (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <span
                      className={`inline-flex items-center rounded-lg border px-3 py-1 font-mono text-xs font-semibold ${safety.badgeClass}`}
                    >
                      {safety.label}
                    </span>
                    {trend && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-medium ${trend.className}`}
                      >
                        <trend.icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{trend.label}</span>
                      </span>
                    )}
                  </div>

                  <div className="mt-3 font-mono text-4xl font-bold text-primary tabular-nums sm:text-5xl">
                    {latest.km.toFixed(2)} km
                  </div>
                  <div className="mt-1 font-mono text-xs text-muted tabular-nums">
                    {Math.round(latest.meters)} meters · {latest.seconds.toFixed(1)}s delay
                  </div>
                </>
              ) : (
                <>
                  <div className="font-mono text-xs uppercase tracking-wider text-muted">
                    Ready · Offline Physics Timer
                  </div>
                  <div className="mt-2 font-mono text-4xl font-bold text-primary tabular-nums sm:text-5xl">
                    0.0 s
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-muted">
                    0.00 km away
                  </div>
                </>
              )}
            </div>

            <div className="sm:col-span-5">
              <StormCloud3DViewer
                zone={stormZone}
                isTiming={isTiming}
                flashTrigger={flashPingKey}
                className="mx-auto h-[176px] w-full max-w-[300px] sm:h-[186px] sm:max-w-none"
              />
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          {!isTiming ? (
            <button
              type="button"
              onClick={handleStartTimer}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99]"
            >
              <CloudLightning className="h-5 w-5 shrink-0" />
              <span>Saw Lightning — Start Timer</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleStopAndCalculate}
                className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl bg-red-600 px-6 py-3.5 text-base font-bold text-white transition-colors hover:bg-red-500 active:scale-[0.99]"
              >
                <Volume2 className="h-5 w-5 shrink-0" />
                <span>Heard Thunder — Stop &amp; Calculate</span>
              </button>
              <button
                type="button"
                onClick={handleCancelTimer}
                className="inline-flex min-h-[56px] items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-hairline bg-surface-subtle px-5 py-3.5 text-sm font-medium text-muted hover:text-primary"
              >
                <X className="h-4 w-4" />
                <span>Cancel</span>
              </button>
            </>
          )}
        </div>

        {/* 0-15 km Danger Gauge */}
        <div className="mt-5 rounded-xl border border-hairline bg-surface-subtle px-4 py-3.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-muted">
            <span>0–15 km Danger Gauge</span>
            <span className="font-semibold tabular-nums text-primary">
              {hasReading ? `${gaugeKm.toFixed(2)} km` : "—"}
            </span>
          </div>

          <div className="relative mt-2.5 h-2.5 w-full rounded-full bg-surface-elevated">
            <div className="flex h-full w-full overflow-hidden rounded-full">
              <div className="h-full w-1/3 bg-red-500/80" />
              <div className="h-full w-1/3 bg-amber-500/80" />
              <div className="h-full w-1/3 bg-emerald-500/80" />
            </div>

            {hasReading && (
              <div
                aria-hidden="true"
                style={{ left: `${gaugePercent}%` }}
                className={`pointer-events-none absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-slate-900 shadow-[0_0_8px_rgba(15,23,42,0.45)] dark:bg-white dark:shadow-[0_0_8px_rgba(255,255,255,0.85)] ${
                  isTiming ? "lightning-gauge-needle-live" : "lightning-gauge-needle"
                }`}
              >
                <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-slate-900 ring-2 ring-white dark:bg-white dark:ring-[#0C0E12]" />
              </div>
            )}
          </div>

          <div className="relative mt-2 h-4 font-mono text-[10px] text-faint">
            <span className="absolute left-0">0 km</span>
            <span className="absolute left-1/3 -translate-x-1/2 text-red-600 dark:text-red-400">5 km</span>
            <span className="absolute left-2/3 -translate-x-1/2 text-amber-600 dark:text-amber-400">10 km</span>
            <span className="absolute right-0 text-emerald-600 dark:text-emerald-400">15+ km</span>
          </div>
        </div>

        {/* 1-Line Physics Formula */}
        <div className="mt-4 rounded-xl border border-hairline bg-surface-subtle px-3.5 py-2.5 text-center font-mono text-xs text-muted">
          {latest ? (
            <span>
              d = {latest.seconds.toFixed(1)}s × 343 m/s ={" "}
              <span className="font-semibold text-primary">
                {Math.round(latest.meters)} m ({latest.km.toFixed(2)} km)
              </span>
            </span>
          ) : (
            <span>Formula: Distance = Time (s) × 343 m/s (speed of sound)</span>
          )}
        </div>
      </section>

      {/* Recent Strikes (Shown only after first measurement) */}
      {strikes.length > 0 && (
        <section className="rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-primary">
              Recent Strikes ({strikes.length})
            </h3>
            <button
              type="button"
              onClick={() => setStrikes([])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface-subtle px-2.5 py-1 text-xs text-muted hover:text-primary"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear</span>
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {strikes.map((strike, idx) => {
              const badge = getSafetyStatus(strike.km);
              const timeStr = new Date(strike.timestamp).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              });
              return (
                <div
                  key={strike.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-surface-subtle px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 font-mono">
                    <span className="text-faint">#{idx + 1}</span>
                    <span className="font-bold text-primary tabular-nums">
                      {strike.km.toFixed(2)} km
                    </span>
                    <span className="text-muted tabular-nums">
                      ({strike.seconds.toFixed(1)}s)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${badge.badgeClass}`}
                    >
                      {badge.shortLabel}
                    </span>
                    <span className="font-mono text-[11px] text-faint tabular-nums">
                      {timeStr}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Collapsible NDMA 30-30 Safety Rules */}
      <div className="rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-5">
        <button
          type="button"
          onClick={() => setShowSafetyRules((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left text-sm font-semibold text-amber-700 hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-300"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>NDMA 30-30 Lightning Safety Rules</span>
          </span>
          {showSafetyRules ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )}
        </button>

        {showSafetyRules && (
          <ul className="mt-3.5 space-y-2 border-t border-hairline pt-3.5 text-xs leading-relaxed text-secondary">
            {SAFETY_RULES.map((rule, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono font-bold text-amber-700 dark:text-amber-400">{i + 1}.</span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
