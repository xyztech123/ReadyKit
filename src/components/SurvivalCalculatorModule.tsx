"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Waves,
  Wind,
  Activity,
  ThermometerSun,
  Minus,
  Plus,
  Droplets,
  Flame,
  BatteryCharging,
  Utensils,
  HeartPulse,
  Play,
  Pause,
  RotateCcw,
  CheckSquare,
  Square,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Printer,
  QrCode,
  MapPin,
  Clock,
  Cpu,
  Lock,
} from "lucide-react";
import { AiCalculatorRobot3DViewer } from "@/components/AiCalculatorRobot3DViewer";
import { AnimatedCount } from "@/components/AnimatedCount";
import { FirstAidKit3DViewer } from "@/components/FirstAidKit3DViewer";
import { WaterPurifier3DViewer } from "@/components/WaterPurifier3DViewer";
import {
  calculatePurificationDose,
  calculateSurvivalMetrics,
  getChecklistForScenario,
} from "@/lib/survival-math";
import { useLocalStorageState } from "@/lib/use-local-storage";
import type {
  DisasterScenario,
  HouseholdProfile,
  ModuleTab,
  WaterClarity,
} from "@/types/aapda";

type WizardStep = 1 | 2 | 3 | 4 | 5;

const STEP_LABELS: { step: WizardStep; label: string }[] = [
  { step: 1, label: "Family" },
  { step: 2, label: "Disaster" },
  { step: 3, label: "Supplies" },
  { step: 4, label: "Water Purifier" },
  { step: 5, label: "Go-Bag" },
];

const STORAGE_CHECKLIST_KEY = "aapda_gobag_checked_v1";
const STORAGE_PROFILE_KEY = "aapda_survival_profile_v1";
const STORAGE_STEP_KEY = "readykit_survival_step_v1";
const STORAGE_WATER_VOL_KEY = "readykit_water_volume_v1";
const STORAGE_WATER_CLARITY_KEY = "readykit_water_clarity_v1";
const STORAGE_WATER_SUBSTEP_KEY = "readykit_water_substep_v1";
const STORAGE_WATER_UNLOCKED_KEY = "readykit_water_unlocked_v1";
const STORAGE_TIMER_SECONDS_KEY = "readykit_purify_timer_seconds_v1";
const STORAGE_GOBAG_FILTER_KEY = "readykit_gobag_filter_v1";
const CONTACT_TIME_SECONDS = 30 * 60;
const DEFAULT_CHECKED_MAP: Record<string, boolean> = {};

interface SurvivalCalculatorModuleProps {
  onNavigateTab?: (tab: ModuleTab) => void;
}

const SCENARIOS: {
  id: DisasterScenario;
  label: string;
  note: string;
  icon: typeof Waves;
}[] = [
  { id: "flood", label: "Flood", note: "Contaminated water & high ORS need", icon: Waves },
  { id: "cyclone", label: "Cyclone", note: "Multi-day power & shelter outage", icon: Wind },
  { id: "earthquake", label: "Earthquake", note: "Structural & dust emergencies", icon: Activity },
  { id: "heatwave", label: "Heatwave", note: "Adds +25% drinking water", icon: ThermometerSun },
];

const DEFAULT_PROFILE: HouseholdProfile = {
  adults: 2,
  children: 1,
  elderly: 1,
  scenario: "flood",
  days: 3,
};

function formatSecondsMMSS(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function SurvivalCalculatorModule({ onNavigateTab }: SurvivalCalculatorModuleProps = {}) {
  const [step, setStep] = useLocalStorageState<WizardStep>(STORAGE_STEP_KEY, 1);
  const [profile, setProfile] = useLocalStorageState<HouseholdProfile>(
    STORAGE_PROFILE_KEY,
    DEFAULT_PROFILE
  );
  const [waterVolumeL, setWaterVolumeL] = useLocalStorageState<number>(
    STORAGE_WATER_VOL_KEY,
    10
  );
  const [waterClarity, setWaterClarity] = useLocalStorageState<WaterClarity>(
    STORAGE_WATER_CLARITY_KEY,
    "cloudy"
  );
  const [waterSubStep, setWaterSubStep] = useLocalStorageState<1 | 2 | 3>(
    STORAGE_WATER_SUBSTEP_KEY,
    1
  );
  const [waterMaxUnlocked, setWaterMaxUnlocked] = useLocalStorageState<1 | 2 | 3>(
    STORAGE_WATER_UNLOCKED_KEY,
    1
  );

  const [timerSeconds, setTimerSeconds] = useLocalStorageState<number>(
    STORAGE_TIMER_SECONDS_KEY,
    CONTACT_TIME_SECONDS
  );
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  const [checkedMap, setCheckedMap] = useLocalStorageState<Record<string, boolean>>(
    STORAGE_CHECKLIST_KEY,
    DEFAULT_CHECKED_MAP
  );

  const [filter, setFilter] = useLocalStorageState<"all" | "missing" | "packed">(
    STORAGE_GOBAG_FILTER_KEY,
    "all"
  );

  const [isCalculatingSupplies, setIsCalculatingSupplies] = useState(false);
  const [supplyCalcStage, setSupplyCalcStage] = useState<1 | 2 | 3 | 4>(1);
  const [supplyAnimKey, setSupplyAnimKey] = useState(0);

  const [isCalculatingDose, setIsCalculatingDose] = useState(false);
  const [waterCalcStage, setWaterCalcStage] = useState<1 | 2 | 3>(1);
  const [waterAnimKey, setWaterAnimKey] = useState(0);

  const supplyTimersRef = useRef<number[]>([]);
  const waterTimersRef = useRef<number[]>([]);
  const quakeTimerRef = useRef<number | null>(null);

  const clearTimerArray = useCallback((ref: { current: number[] }) => {
    for (const id of ref.current) {
      window.clearTimeout(id);
    }
    ref.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearTimerArray(supplyTimersRef);
      clearTimerArray(waterTimersRef);
      if (quakeTimerRef.current !== null) {
        window.clearTimeout(quakeTimerRef.current);
      }
      if (typeof document !== "undefined") {
        document.querySelectorAll<HTMLElement>("[data-quake-surface]").forEach((el) => {
          el.classList.remove("anim-earthquake-tremor");
        });
      }
    };
  }, [clearTimerArray]);

  const triggerEarthquakeTremor = useCallback(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (quakeTimerRef.current !== null) {
      window.clearTimeout(quakeTimerRef.current);
      quakeTimerRef.current = null;
    }

    const targets = document.querySelectorAll<HTMLElement>("[data-quake-surface]");
    targets.forEach((el) => {
      el.classList.remove("anim-earthquake-tremor");
      void el.offsetWidth;
      el.classList.add("anim-earthquake-tremor");
    });

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([40, 20, 65, 20, 40, 20, 20]);
    }

    quakeTimerRef.current = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>("[data-quake-surface]").forEach((el) => {
        el.classList.remove("anim-earthquake-tremor");
      });
      quakeTimerRef.current = null;
    }, 620);
  }, []);

  const startSupplyCalculation = useCallback(() => {
    clearTimerArray(supplyTimersRef);
    setStep(3);
    setSupplyCalcStage(1);
    setSupplyAnimKey((k) => k + 1);
    setIsCalculatingSupplies(true);

    const t1 = window.setTimeout(() => setSupplyCalcStage(2), 1100);
    const t2 = window.setTimeout(() => setSupplyCalcStage(3), 2200);
    const t3 = window.setTimeout(() => setSupplyCalcStage(4), 3300);
    const t4 = window.setTimeout(() => {
      setIsCalculatingSupplies(false);
    }, 4300);

    supplyTimersRef.current = [t1, t2, t3, t4];
  }, [clearTimerArray, setStep]);

  const startWaterDoseCalculation = useCallback(() => {
    clearTimerArray(waterTimersRef);
    setWaterMaxUnlocked(3);
    setWaterSubStep(3);
    setWaterCalcStage(1);
    setIsCalculatingDose(true);

    const t1 = window.setTimeout(() => setWaterCalcStage(2), 1000);
    const t2 = window.setTimeout(() => setWaterCalcStage(3), 2000);
    const t3 = window.setTimeout(() => {
      setIsCalculatingDose(false);
      setWaterAnimKey((k) => k + 1);
    }, 3000);

    waterTimersRef.current = [t1, t2, t3];
  }, [clearTimerArray, setWaterMaxUnlocked, setWaterSubStep]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, setTimerSeconds]);

  const metrics = useMemo(() => calculateSurvivalMetrics(profile), [profile]);
  const dose = useMemo(
    () => calculatePurificationDose(waterVolumeL, waterClarity),
    [waterVolumeL, waterClarity]
  );
  const checklist = useMemo(
    () => getChecklistForScenario(profile.scenario),
    [profile.scenario]
  );

  const packedCount = useMemo(
    () => checklist.filter((item) => Boolean(checkedMap[item.id])).length,
    [checklist, checkedMap]
  );

  const updateCount = (key: "adults" | "children" | "elderly", delta: number) => {
    setProfile((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.min(25, prev[key] + delta)),
    }));
  };

  const toggleChecklistItem = (id: string) => {
    setCheckedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetChecklistForScenario = () => {
    setCheckedMap((prev) => {
      const next = { ...prev };
      for (const item of checklist) {
        delete next[item.id];
      }
      return next;
    });
  };

  const isAllPacked = checklist.length > 0 && packedCount === checklist.length;
  const packedPct = checklist.length > 0 ? Math.round((packedCount / checklist.length) * 100) : 0;

  const filteredChecklist = useMemo(() => {
    if (filter === "packed") {
      return checklist.filter((item) => Boolean(checkedMap[item.id]));
    }
    if (filter === "missing") {
      return checklist.filter((item) => !checkedMap[item.id]);
    }
    return checklist;
  }, [checklist, checkedMap, filter]);

  const toggleAllChecklist = (allPacked: boolean) => {
    setCheckedMap((prev) => {
      const next = { ...prev };
      for (const item of checklist) {
        if (allPacked) {
          next[item.id] = true;
        } else {
          delete next[item.id];
        }
      }
      return next;
    });
  };

  const handlePrintManifest = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };
  const timerProgressPct = Math.round(
    ((CONTACT_TIME_SECONDS - timerSeconds) / CONTACT_TIME_SECONDS) * 100
  );
  const timerDone = timerSeconds === 0;
  const activeStage = isCalculatingSupplies ? supplyCalcStage : 4;
  const progressPct = isCalculatingSupplies ? activeStage * 25 : 100;
  const stageLabels: Record<1 | 2 | 3 | 4, string> = {
    1: "1/4 · Drinking water needs",
    2: "2/4 · Hygiene & cooking reserve",
    3: "3/4 · Daily food energy (kcal)",
    4: "4/4 · ORS sachets & backup power",
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-2">
      {/* Clean Stepper Bar */}
      <nav aria-label="Steps" className="scroll-tabs tabs-scrollbar flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-1.5 pr-2 sm:justify-between">
        {STEP_LABELS.map((item) => {
          const isCurrent = step === item.step;
          const isCompleted = step > item.step;
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => {
                if (item.step === 3 && step !== 3) {
                  startSupplyCalculation();
                } else {
                  clearTimerArray(supplyTimersRef);
                  clearTimerArray(waterTimersRef);
                  setIsCalculatingSupplies(false);
                  setIsCalculatingDose(false);
                  setStep(item.step);
                }
              }}
              className={`flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors active:scale-[0.98] ${
                isCurrent
                  ? "border-amber-500/80 bg-amber-50 text-amber-900 shadow-xs dark:border-amber-500/70 dark:bg-amber-500/15 dark:text-amber-300 dark:shadow-none"
                  : isCompleted
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "border-hairline bg-surface text-muted hover:border-border-strong hover:text-primary"
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                  isCurrent
                    ? "bg-amber-500 text-slate-950"
                    : isCompleted
                    ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-[#0C0E12]"
                    : "bg-surface-elevated text-muted"
                }`}
              >
                {item.step}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* STEP 1: FAMILY SIZE ONLY */}
      {step === 1 && (
        <section className="anim-panel-enter rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-8">
          <div className="font-mono text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Step 1 of 5
          </div>
          <h2 className="mt-1.5 text-xl font-bold text-primary sm:text-2xl">
            How many people are in your family?
          </h2>
          <p className="mt-1 text-sm text-muted">
            Water and food rations adjust by age group.
          </p>

          <div className="mt-6 space-y-3">
            {(
              [
                { key: "adults", label: "Adults", hint: "3.0 L drinking water / day" },
                { key: "children", label: "Children (under 12)", hint: "2.0 L drinking water / day" },
                { key: "elderly", label: "Elderly / Medical", hint: "3.5 L drinking water / day" },
              ] as const
            ).map((row) => (
              <div
                key={row.key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-surface-subtle px-4 py-3.5 sm:px-5 sm:py-4 dark:border-transparent"
              >
                <div className="min-w-0">
                  <div className="text-base font-medium text-primary">{row.label}</div>
                  <div className="mt-0.5 text-xs text-muted">{row.hint}</div>
                </div>
                <div className="flex items-center gap-3 sm:gap-4">
                  <button
                    type="button"
                    aria-label={`Decrease ${row.label}`}
                    onClick={() => updateCount(row.key, -1)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-hairline bg-surface text-muted shadow-xs transition-colors hover:border-border-strong hover:text-primary active:scale-95 dark:shadow-none"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center font-mono text-xl font-bold text-primary tabular-nums">
                    {profile[row.key]}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase ${row.label}`}
                    onClick={() => updateCount(row.key, 1)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-hairline bg-surface text-muted shadow-xs transition-colors hover:border-amber-500/60 hover:text-amber-700 active:scale-95 dark:shadow-none dark:hover:text-amber-300"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {metrics.totalPersons === 0 && (
            <div className="mt-5 flex items-center gap-2.5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <span>Please add at least 1 person to continue.</span>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono text-sm text-muted tabular-nums">
              Total: <strong className="text-primary">{metrics.totalPersons}</strong>{" "}
              {metrics.totalPersons === 1 ? "person" : "people"}
            </span>
            <button
              type="button"
              disabled={metrics.totalPersons === 0}
              onClick={() => setStep(2)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99] disabled:opacity-40 sm:w-auto"
            >
              <span>Next: Select Disaster</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: DISASTER SCENARIO & DAYS */}
      {step === 2 && (
        <section className="anim-panel-enter rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-8">
          <div className="font-mono text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Step 2 of 5
          </div>
          <h2 className="mt-1.5 text-xl font-bold text-primary sm:text-2xl">
            Choose disaster type &amp; days
          </h2>

          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SCENARIOS.map((sc) => {
              const Icon = sc.icon;
              const active = profile.scenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setProfile((prev) => ({ ...prev, scenario: sc.id }));
                    if (sc.id === "earthquake") {
                      triggerEarthquakeTremor();
                    }
                  }}
                  className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? "border-amber-500 bg-amber-50 text-primary shadow-xs dark:bg-amber-500/15 dark:shadow-none"
                      : "border-hairline bg-surface-subtle text-muted hover:border-border-strong"
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      active ? "text-amber-600 dark:text-amber-400" : "text-muted"
                    }`}
                  />
                  <div>
                    <div className="text-base font-semibold text-primary">{sc.label}</div>
                    <div className="mt-0.5 text-xs text-muted">{sc.note}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-6 rounded-xl border border-hairline bg-surface-subtle p-5 dark:border-transparent">
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="duration-range" className="text-sm font-medium text-primary">
                How many days of food &amp; water supplies do you need?
              </label>
              <span className="shrink-0 font-mono text-base font-bold text-amber-700 tabular-nums dark:text-amber-400">
                {profile.days} {profile.days === 1 ? "Day" : "Days"} ({profile.days * 24} hrs)
              </span>
            </div>
            <p className="mb-3 text-xs text-muted">
              Recommended: 3 days (72 hours) until rescue &amp; relief supplies arrive.
            </p>
            <input
              id="duration-range"
              type="range"
              min={1}
              max={7}
              step={1}
              value={profile.days}
              onChange={(e) =>
                setProfile((prev) => ({ ...prev, days: Number(e.target.value) }))
              }
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-border-hairline accent-amber-500"
            />
            <div className="mt-2 flex justify-between font-mono text-xs text-muted">
              <span>1 day</span>
              <span>3 days (72h)</span>
              <span>7 days</span>
            </div>
          </div>

          <div className="mt-7 flex flex-col-reverse gap-3 sm:mt-8 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-surface-subtle px-5 py-3 text-sm font-medium text-primary hover:border-border-strong sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={startSupplyCalculation}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99] sm:w-auto"
            >
              <span>Calculate Supplies</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: CLEAR SURVIVAL SUPPLIES RESULT */}
      {step === 3 && (
          <section className="anim-panel-enter rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-8">
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold transition-colors ${
                          isCalculatingSupplies
                            ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300"
                            : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300"
                        }`}
                      >
                        <Cpu className={`h-3.5 w-3.5 ${isCalculatingSupplies ? "animate-spin" : ""}`} />
                        {isCalculatingSupplies ? "Calculating Plan" : "Calculated"}
                      </span>
                      {!isCalculatingSupplies && (
                        <button
                          type="button"
                          onClick={startSupplyCalculation}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-amber-700 dark:hover:text-amber-300"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Recalculate</span>
                        </button>
                      )}
                    </div>
                    <h2 className="text-xl font-bold text-primary sm:text-2xl">
                      Your {profile.days}-Day Survival Stock &amp; Daily Ration Plan
                    </h2>
                    <p className="mt-1.5 text-sm text-muted">
                      Store or arrange the <strong className="text-amber-700 dark:text-amber-300">Total</strong> amount below,
                      and divide your family&apos;s daily use by the{" "}
                      <strong className="text-emerald-700 dark:text-emerald-300">Daily Limit</strong> so supplies last all{" "}
                      {profile.days} {profile.days === 1 ? "day" : "days"} during a{" "}
                      <span className="capitalize text-primary">{profile.scenario}</span>.
                    </p>
                  </div>
                  {metrics.heatwaveAdjusted && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-mono text-xs font-semibold text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/10 dark:text-amber-300">
                      <ThermometerSun className="h-4 w-4" />
                      +25% Heatwave Water
                    </span>
                  )}
                </div>

                {/* Clean Calculation Progress Bar */}
                {isCalculatingSupplies && (
                  <div className="mt-5 rounded-xl border border-hairline bg-surface-subtle p-4">
                    <div className="flex items-center justify-between gap-2 font-mono text-xs">
                      <span className="text-amber-700 dark:text-amber-300">{stageLabels[supplyCalcStage]}</span>
                      <span className="font-bold text-primary tabular-nums">{progressPct}%</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all duration-700 ease-out"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="sm:col-span-4">
                <AiCalculatorRobot3DViewer
                  isCalculating={isCalculatingSupplies}
                  calcStage={supplyCalcStage}
                  className="mx-auto h-[196px] w-full max-w-[300px] sm:h-[210px] sm:max-w-none"
                />
              </div>
            </div>

            <div key={supplyAnimKey}>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* 1. Drinking Water */}
                <div
                  className={`rounded-xl border p-5 transition-all duration-500 ${
                    activeStage >= 1
                      ? "border-amber-300 bg-surface-subtle opacity-100 translate-y-0 dark:border-amber-500/40"
                      : "border-hairline/60 bg-surface-subtle/60 opacity-40 translate-y-1"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs uppercase tracking-wider text-muted">
                    <span>Drinking Water</span>
                    <Droplets className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div className="mt-2 font-mono text-4xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
                    {activeStage >= 1 ? (
                      <>
                        <AnimatedCount value={metrics.drinkingWaterLiters} fromZero durationMs={650} />{" "}
                        <span className="text-base font-normal text-muted">L total to save</span>
                      </>
                    ) : (
                      <span className="text-2xl text-faint">Waiting...</span>
                    )}
                  </div>
                  <div className="mt-2 inline-block rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs text-emerald-800 tabular-nums dark:border-transparent dark:bg-[#181C24] dark:text-emerald-300">
                    {activeStage >= 1
                      ? `Daily ration: ${(metrics.drinkingWaterLiters / profile.days).toFixed(1)} L / day`
                      : "Calculating..."}
                  </div>
                </div>

                {/* 2. Hygiene & Cooking Water */}
                <div
                  className={`rounded-xl border p-5 transition-all duration-500 ${
                    activeStage >= 2
                      ? "border-hairline bg-surface-subtle opacity-100 translate-y-0"
                      : "border-hairline/50 bg-surface-subtle/60 opacity-40 translate-y-1"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs uppercase tracking-wider text-muted">
                    <span>Hygiene &amp; Cooking Water</span>
                    <Waves className="h-5 w-5 text-muted" />
                  </div>
                  <div className="mt-2 font-mono text-4xl font-bold text-primary tabular-nums">
                    {activeStage >= 2 ? (
                      <>
                        <AnimatedCount value={metrics.hygieneWaterLiters} fromZero durationMs={650} />{" "}
                        <span className="text-base font-normal text-muted">L total to save</span>
                      </>
                    ) : (
                      <span className="text-2xl text-faint">Waiting...</span>
                    )}
                  </div>
                  <div className="mt-2 inline-block rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs text-emerald-800 tabular-nums dark:border-transparent dark:bg-[#181C24] dark:text-emerald-300">
                    {activeStage >= 2
                      ? `Daily ration: ${(metrics.hygieneWaterLiters / profile.days).toFixed(1)} L / day`
                      : "Calculating..."}
                  </div>
                </div>

                {/* 3. Dry Food Energy */}
                <div
                  className={`rounded-xl border p-5 transition-all duration-500 ${
                    activeStage >= 3
                      ? "border-hairline bg-surface-subtle opacity-100 translate-y-0"
                      : "border-hairline/50 bg-surface-subtle/60 opacity-40 translate-y-1"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs uppercase tracking-wider text-muted">
                    <span>Dry Food Energy</span>
                    <Utensils className="h-5 w-5 text-muted" />
                  </div>
                  <div className="mt-2 font-mono text-3xl font-bold text-primary tabular-nums">
                    {activeStage >= 3 ? (
                      <>
                        <AnimatedCount
                          value={metrics.foodKcal}
                          fromZero
                          durationMs={650}
                          format={(n) => n.toLocaleString()}
                        />{" "}
                        <span className="text-base font-normal text-muted">kcal total</span>
                      </>
                    ) : (
                      <span className="text-2xl text-faint">Waiting...</span>
                    )}
                  </div>
                  <div className="mt-2 inline-block rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs text-emerald-800 tabular-nums dark:border-transparent dark:bg-[#181C24] dark:text-emerald-300">
                    {activeStage >= 3
                      ? `Daily ration: ${Math.round(metrics.foodKcal / profile.days).toLocaleString()} kcal / day`
                      : "Calculating..."}
                  </div>
                </div>

                {/* 4. ORS Packets */}
                <div
                  className={`rounded-xl border p-5 transition-all duration-500 ${
                    activeStage >= 4
                      ? "border-hairline bg-surface-subtle opacity-100 translate-y-0"
                      : "border-hairline/50 bg-surface-subtle/60 opacity-40 translate-y-1"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs uppercase tracking-wider text-muted">
                    <span>ORS Packets</span>
                    <HeartPulse className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="mt-2 font-mono text-3xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                    {activeStage >= 4 ? (
                      <>
                        <AnimatedCount value={metrics.orsPackets} fromZero durationMs={650} />{" "}
                        <span className="text-base font-normal text-muted">sachets total</span>
                      </>
                    ) : (
                      <span className="text-2xl text-faint">Waiting...</span>
                    )}
                  </div>
                  <div className="mt-2 inline-block rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs text-emerald-800 tabular-nums dark:border-transparent dark:bg-[#181C24] dark:text-emerald-300">
                    {activeStage >= 4
                      ? `Reserve: ${Math.round(metrics.orsPackets / profile.days)} sachets / day max`
                      : "Calculating..."}
                  </div>
                </div>
              </div>

              {/* Power Bank */}
              <div
                className={`mt-4 flex flex-col gap-2 rounded-xl border p-5 transition-all duration-500 sm:flex-row sm:items-center sm:justify-between ${
                  activeStage >= 4
                    ? "border-hairline bg-surface-subtle opacity-100 translate-y-0"
                    : "border-hairline/50 bg-surface-subtle/60 opacity-40 translate-y-1"
                }`}
              >
                <div className="flex items-start gap-3">
                  <BatteryCharging className="mt-0.5 h-6 w-6 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div>
                    <div className="text-sm font-medium text-primary">
                      Power Bank Charge Needed (≈ {Math.ceil(metrics.backupPowerMah / 10000)} × 10,000
                      mAh banks)
                    </div>
                    <div className="mt-0.5 text-xs text-muted">
                      Keep fully charged to power phones for SOS rescue calls and emergency torches
                      during blackouts.
                    </div>
                  </div>
                </div>
                <div className="shrink-0 font-mono text-2xl font-bold text-primary tabular-nums">
                  {activeStage >= 4 ? (
                    <>
                      <AnimatedCount
                        value={metrics.backupPowerMah}
                        fromZero
                        durationMs={650}
                        format={(n) => n.toLocaleString()}
                      />{" "}
                      mAh
                    </>
                  ) : (
                    <span className="text-lg text-faint">Waiting...</span>
                  )}
                </div>
              </div>

              <div className="mt-7 flex flex-col-reverse gap-3 sm:mt-8 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    clearTimerArray(supplyTimersRef);
                    setIsCalculatingSupplies(false);
                    setStep(2);
                  }}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-surface-subtle px-5 py-3 text-sm font-medium text-primary hover:border-border-strong sm:w-auto"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Edit Inputs</span>
                </button>
                <button
                  type="button"
                  disabled={isCalculatingSupplies}
                  onClick={() => {
                    setWaterSubStep(1);
                    setWaterMaxUnlocked(1);
                    setStep(4);
                  }}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99] disabled:opacity-45 sm:w-auto"
                >
                  <span>Next: Purify Water</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
      )}

      {/* STEP 4: FLOODWATER PURIFIER (3-STEP ANIMATED AI FLOW) */}
      {step === 4 && (
        <section className="anim-panel-enter rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-8">
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <div className="font-mono text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Step 4 of 5 · Clean Drinking Water
              </div>
              <h2 className="mt-1.5 text-xl font-bold text-primary sm:text-2xl">
                Make Dirty Water Safe to Drink
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Follow these 3 quick steps so our AI engine calculates the exact safe drops of plain
                liquid bleach (5% chlorine) without making water toxic.
              </p>
              <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface-subtle px-2.5 py-1 font-mono text-[11px] font-medium text-secondary">
                <span
                  className={`h-2 w-2 rounded-full ${
                    timerDone
                      ? "bg-emerald-500"
                      : waterClarity === "cloudy"
                      ? "bg-amber-600"
                      : "bg-sky-500"
                  }`}
                />
                <span>
                  {waterVolumeL} L ·{" "}
                  {timerDone
                    ? "Purified & Safe"
                    : timerRunning
                    ? `Disinfecting (${timerProgressPct}%)`
                    : waterClarity === "cloudy"
                    ? "Muddy / Floodwater"
                    : "Clear Water"}
                </span>
              </div>
            </div>

            <div className="sm:col-span-5">
              <WaterPurifier3DViewer
                volumeLiters={waterVolumeL}
                clarity={waterClarity}
                timerProgressPct={timerProgressPct}
                timerRunning={timerRunning}
                timerDone={timerDone}
                className="mx-auto h-[192px] w-full max-w-[300px] sm:h-[200px] sm:max-w-none"
              />
            </div>
          </div>

          {/* Step 4 Sub-Step Progress Pills (locked until previous step completed) */}
          <div className="mt-5 grid grid-cols-3 gap-2">
            {(
              [
                { id: 1, label: "1. Volume" },
                { id: 2, label: "2. Clarity" },
                { id: 3, label: "3. Drops" },
              ] as const
            ).map((sub) => {
              const active = waterSubStep === sub.id;
              const locked = sub.id > waterMaxUnlocked;
              const done = !locked && waterSubStep > sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    if (locked) return;
                    if (sub.id === 3) {
                      startWaterDoseCalculation();
                    } else {
                      clearTimerArray(waterTimersRef);
                      setIsCalculatingDose(false);
                      setWaterSubStep(sub.id);
                    }
                  }}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border px-2 py-2 font-mono text-xs font-semibold transition-colors ${
                    locked
                      ? "cursor-not-allowed border-hairline bg-surface-subtle text-faint opacity-60"
                      : active
                      ? "border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"
                      : done
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "border-hairline bg-surface-subtle text-muted hover:text-primary"
                  }`}
                >
                  {locked && <Lock className="h-3.5 w-3.5 shrink-0" />}
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </div>

          {/* SUB-STEP 4.1: WATER VOLUME */}
          {waterSubStep === 1 && (
            <div key="water-sub-1" className="anim-panel-enter mt-6 space-y-5">
              <div className="rounded-xl border border-hairline bg-surface-subtle p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="water-volume-input" className="text-sm font-semibold text-primary">
                    1. How much water did you collect?
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease water liters"
                      disabled={waterVolumeL <= 1}
                      onClick={() => {
                        setWaterVolumeL((v) => Math.max(1, v - 1));
                        setWaterMaxUnlocked(1);
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-lg border border-hairline bg-surface text-muted shadow-xs transition-colors hover:border-border-strong hover:text-primary active:scale-95 disabled:opacity-35 dark:shadow-none"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      id="water-volume-input"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={200}
                      value={waterVolumeL}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          setWaterVolumeL(Math.max(1, Math.min(200, Math.round(val))));
                          setWaterMaxUnlocked(1);
                        }
                      }}
                      className="no-number-spin min-h-[44px] w-16 rounded-lg border border-hairline bg-surface px-2 py-1.5 text-center font-mono text-lg font-bold text-primary tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Increase water liters"
                      disabled={waterVolumeL >= 200}
                      onClick={() => {
                        setWaterVolumeL((v) => Math.min(200, v + 1));
                        setWaterMaxUnlocked(1);
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-lg border border-hairline bg-surface text-muted shadow-xs transition-colors hover:border-amber-500/60 hover:text-amber-700 active:scale-95 disabled:opacity-35 dark:shadow-none dark:hover:text-amber-300"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    <span className="ml-0.5 font-mono text-sm text-muted">Liters</span>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 5, 10, 20].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setWaterVolumeL(preset);
                        setWaterMaxUnlocked(1);
                      }}
                      className={`min-h-[44px] rounded-lg border py-2.5 font-mono text-sm tabular-nums active:scale-[0.98] ${
                        waterVolumeL === preset
                          ? "border-amber-500 bg-amber-50 font-semibold text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"
                          : "border-hairline bg-surface text-muted hover:border-border-strong hover:text-primary"
                      }`}
                    >
                      {preset} L
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-surface-subtle px-5 py-3 text-sm font-medium text-primary hover:border-border-strong sm:w-auto"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Supplies</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWaterMaxUnlocked((prev) => (prev < 2 ? 2 : prev));
                    setWaterSubStep(2);
                  }}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99] sm:w-auto"
                >
                  <span>Next: Check Water Clarity</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* SUB-STEP 4.2: WATER CLARITY */}
          {waterSubStep === 2 && (
            <div key="water-sub-2" className="anim-panel-enter mt-6 space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-primary">
                  2. What does your {waterVolumeL} L water look like?
                </span>
                <span className="rounded border border-hairline bg-surface-subtle px-2.5 py-1 font-mono text-xs text-amber-700 tabular-nums dark:text-amber-300">
                  {waterVolumeL} L selected
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setWaterClarity("clear")}
                  className={`min-h-[88px] rounded-xl border p-4 text-left transition-colors active:scale-[0.99] ${
                    waterClarity === "clear"
                      ? "border-emerald-500 bg-emerald-50 text-primary dark:bg-emerald-500/10"
                      : "border-hairline bg-surface-subtle text-muted hover:border-border-strong"
                  }`}
                >
                  <div className="text-sm font-semibold text-primary">Looks Clear</div>
                  <div className="mt-1 text-xs leading-relaxed text-muted">
                    Tap, rainwater, or clear well · 2 drops of liquid bleach/chlorine per liter
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setWaterClarity("cloudy")}
                  className={`min-h-[88px] rounded-xl border p-4 text-left transition-colors active:scale-[0.99] ${
                    waterClarity === "cloudy"
                      ? "border-amber-500 bg-amber-50 text-primary dark:bg-amber-500/10"
                      : "border-hairline bg-surface-subtle text-muted hover:border-border-strong"
                  }`}
                >
                  <div className="text-sm font-semibold text-primary">Muddy or Dirty</div>
                  <div className="mt-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                    Flood or pond water · Strain mud first, then 4 drops of liquid bleach/chlorine
                    per liter
                  </div>
                </button>
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setWaterSubStep(1)}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-surface-subtle px-5 py-3 text-sm font-medium text-primary hover:border-border-strong sm:w-auto"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back: Volume</span>
                </button>
                <button
                  type="button"
                  onClick={startWaterDoseCalculation}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99] sm:w-auto"
                >
                  <Cpu className="h-4 w-4" />
                  <span>Calculate Safe Drops</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* SUB-STEP 4.3: AI CALCULATION ANIMATION -> SAFE DROPS RESULT */}
          {waterSubStep === 3 && (
            <div key="water-sub-3" className="anim-panel-enter mt-6">
              {isCalculatingDose ? (
                <div className="rounded-2xl border border-hairline bg-surface-subtle p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Cpu className="h-5 w-5 animate-spin text-amber-600 dark:text-amber-400" />
                      <h3 className="text-base font-semibold text-primary sm:text-lg">
                        Calculating safe drops for {waterVolumeL} L...
                      </h3>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-700 tabular-nums dark:text-amber-300">
                      {Math.round((waterCalcStage / 3) * 100)}%
                    </span>
                  </div>

                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-700 ease-out"
                      style={{ width: `${Math.round((waterCalcStage / 3) * 100)}%` }}
                    />
                  </div>

                  <div className="mt-4 space-y-2 border-t border-hairline pt-4 font-mono text-xs">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>1. Volume locked: {waterVolumeL} L</span>
                    </div>
                    <div
                      className={`flex items-center gap-2 transition-opacity duration-300 ${
                        waterCalcStage >= 2 ? "text-emerald-700 opacity-100 dark:text-emerald-300" : "text-faint opacity-40"
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          waterCalcStage >= 2 ? "text-emerald-600 dark:text-emerald-400" : "text-faint"
                        }`}
                      />
                      <span>
                        2. Checking{" "}
                        {waterClarity === "cloudy"
                          ? "muddy floodwater germ factor"
                          : "clear water disinfection factor"}
                      </span>
                    </div>
                    <div
                      className={`flex items-center gap-2 transition-opacity duration-300 ${
                        waterCalcStage >= 3 ? "text-amber-700 opacity-100 dark:text-amber-300" : "text-faint opacity-40"
                      }`}
                    >
                      <Droplets
                        className={`h-4 w-4 shrink-0 ${
                          waterCalcStage >= 3 ? "text-amber-600 dark:text-amber-400" : "text-faint"
                        }`}
                      />
                      <span>3. Computing safe 5% chlorine drop dose</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div key={waterAnimKey} className="anim-ai-card">
                  {/* Result Box */}
                  <div className="relative overflow-hidden rounded-xl border border-amber-300 bg-surface-subtle p-5 dark:border-amber-500/40 sm:p-6">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300">
                        <Cpu className="h-3.5 w-3.5" />
                        AI Calculated · {waterVolumeL} L ({waterClarity === "cloudy" ? "Muddy" : "Clear"})
                      </span>
                      <button
                        type="button"
                        onClick={startWaterDoseCalculation}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-amber-700 dark:hover:text-amber-300"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Re-calculate</span>
                      </button>
                    </div>

                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex-1">
                        <div className="text-xs uppercase tracking-wider text-muted">
                          Add Plain Liquid Bleach (5% Sodium Hypochlorite / Chlorine)
                        </div>
                        <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                          <span className="font-mono text-5xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
                            <AnimatedCount value={dose.totalDrops} fromZero durationMs={520} />
                          </span>
                          <span className="text-xl font-semibold text-primary">
                            {dose.totalDrops === 1 ? "drop" : "drops"}
                          </span>
                          <span className="font-mono text-sm text-muted">
                            ({dose.bleachMl} mL · using a standard medicine dropper)
                          </span>
                        </div>
                        <p className="mt-2.5 text-xs leading-relaxed text-muted">
                          <strong className="text-primary">What to do:</strong>{" "}
                          {dose.requiresPreFiltration
                            ? "Let mud settle, pour top water through a clean cotton cloth, stir in these drops, and press Start 30m. Waiting 30 minutes gives chlorine time to kill all germs."
                            : "Stir these drops well into the water and press Start 30m. Waiting 30 minutes gives chlorine time to kill all hidden germs before you drink."}
                        </p>
                        <p className="mt-1.5 text-[11px] font-medium text-red-700 dark:text-red-300">
                          Use ONLY plain, unscented liquid bleach (never scented, soap, or gel bleach).
                        </p>
                      </div>

                      <div className="w-full shrink-0 rounded-xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:w-60">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted">30-Min Germ Kill Timer</span>
                          <span className="font-mono text-xl font-bold text-primary tabular-nums">
                            {formatSecondsMMSS(timerSeconds)}
                          </span>
                        </div>

                        {/* Interactive Moving Scrubber Bar */}
                        <div className="group relative mt-2.5 flex h-6 w-full items-center">
                          <div className="h-2 w-full overflow-hidden rounded-full bg-hairline">
                            <div
                              className={`h-full transition-colors duration-200 ${
                                timerDone ? "bg-emerald-500" : "bg-amber-500"
                              }`}
                              style={{ width: `${timerProgressPct}%` }}
                            />
                          </div>
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow-sm transition-transform duration-150 group-hover:scale-125 ${
                              timerDone ? "bg-emerald-500" : "bg-amber-500"
                            }`}
                            style={{ left: `${timerProgressPct}%` }}
                          />
                          <input
                            type="range"
                            min={0}
                            max={CONTACT_TIME_SECONDS}
                            step={10}
                            value={CONTACT_TIME_SECONDS - timerSeconds}
                            onChange={(e) => {
                              const elapsed = Number(e.target.value);
                              const remaining = Math.max(0, CONTACT_TIME_SECONDS - elapsed);
                              setTimerSeconds(remaining);
                              if (remaining === 0) {
                                setTimerRunning(false);
                              }
                            }}
                            aria-label="Click or slide timer bar to scrub 30-minute germ kill progress"
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                          />
                        </div>

                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (timerSeconds === 0) {
                                setTimerSeconds(CONTACT_TIME_SECONDS);
                                setTimerRunning(true);
                              } else {
                                setTimerRunning((r) => !r);
                              }
                            }}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 py-2 text-xs font-semibold text-emerald-800 active:scale-[0.98] dark:border-transparent dark:bg-emerald-500/20 dark:text-emerald-300"
                          >
                            {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                            <span>{timerRunning ? "Pause" : timerDone ? "Restart" : "Start 30m"}</span>
                          </button>
                          <button
                            type="button"
                            aria-label="Reset timer"
                            onClick={() => {
                              setTimerRunning(false);
                              setTimerSeconds(CONTACT_TIME_SECONDS);
                            }}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-hairline px-2.5 text-muted hover:border-border-strong hover:text-primary"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {timerDone && (
                      <div className="mt-4 flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>30 minutes complete — safe to drink if you notice a faint clean-pool smell.</span>
                      </div>
                    )}

                    <div className="mt-4 flex items-start gap-2 border-t border-hairline pt-4 text-xs leading-relaxed text-muted">
                      <Flame className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                      <span>
                        <strong className="text-primary">No bleach at home?</strong> Strain muddy water
                        through clean cloth, then boil it until big bubbles roll for{" "}
                        <strong className="text-primary">
                          {dose.rollingBoilMinutes} {dose.rollingBoilMinutes === 1 ? "minute" : "minutes"}
                        </strong>
                        , and let it cool covered before drinking.
                      </span>
                    </div>
                  </div>

                  <div className="mt-7 flex flex-col-reverse gap-3 sm:mt-8 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => setWaterSubStep(2)}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-surface-subtle px-5 py-3 text-sm font-medium text-primary hover:border-border-strong sm:w-auto"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Back: Water Clarity</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(5)}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99] sm:w-auto"
                    >
                      <span>Next: Go-Bag Checklist</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* STEP 5: GO-BAG CHECKLIST & READINESS PROTOCOL */}
      {step === 5 && (
        <section className="anim-panel-enter rounded-2xl border border-hairline bg-surface p-4 shadow-xs dark:shadow-none sm:p-8">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-lg">
              <div className="font-mono text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Step 5 of 5 · Go-Bag
              </div>
              <h2 className="mt-1 text-2xl font-bold text-primary">
                Emergency Go-Bag for {profile.scenario.toUpperCase()}
              </h2>
              <p className="mt-1 text-sm text-muted">
                Keep one backpack near your front door to grab in under 2 minutes.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleAllChecklist(!isAllPacked)}
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-hairline dark:bg-surface-subtle dark:text-emerald-400 dark:hover:border-emerald-500/50 dark:hover:bg-emerald-500/10"
              >
                {isAllPacked ? "Uncheck All" : "Quick Demo: Pack All"}
              </button>
              <button
                type="button"
                onClick={resetChecklistForScenario}
                className="rounded-lg border border-hairline bg-surface-subtle px-3 py-1.5 text-xs text-muted hover:text-primary"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Tactical Readiness Meter + Live 3D Kit Indicator */}
          <div
            className={`mt-6 rounded-xl border p-4 transition-all duration-300 sm:p-5 ${
              isAllPacked
                ? "border-emerald-300 bg-emerald-50 dark:border-emerald-500/50 dark:bg-emerald-500/10"
                : "border-hairline bg-surface-subtle"
            }`}
          >
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {isAllPacked ? (
                      <span className="relative flex h-3 w-3 shrink-0">
                        <span className="anim-beacon-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                      </span>
                    ) : (
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400" />
                    )}
                    <span
                      className={`font-mono text-xs font-bold uppercase tracking-wider ${
                        isAllPacked
                          ? "text-emerald-800 dark:text-emerald-300"
                          : "text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {isAllPacked
                        ? "Readiness: 100% Evacuation Ready · Verified"
                        : `Readiness: ${packedPct}% (${checklist.length - packedCount} items remaining)`}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-primary tabular-nums">
                    {packedCount} / {checklist.length} Packed
                  </span>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                  <div
                    className={`h-full transition-all duration-300 ease-out ${
                      isAllPacked ? "anim-sheen" : "bg-emerald-500"
                    }`}
                    style={{ width: `${packedPct}%` }}
                  />
                </div>

                <p className="mt-2.5 text-xs text-muted">
                  {isAllPacked
                    ? "Kit verified green — all emergency gear accounted for."
                    : "Check items below as you pack them into your emergency kit."}
                </p>
              </div>

              <div className="sm:col-span-4">
                <FirstAidKit3DViewer
                  packedCount={packedCount}
                  readinessPct={packedPct}
                  className="mx-auto h-[160px] w-full max-w-[300px] sm:h-[164px] sm:max-w-none"
                />
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `All (${checklist.length})` },
                { id: "missing", label: `Missing (${checklist.length - packedCount})` },
                { id: "packed", label: `Packed (${packedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs transition-colors ${
                  filter === tab.id
                    ? "bg-surface-elevated font-semibold text-primary ring-1 ring-hairline dark:bg-[#242933] dark:ring-0"
                    : "text-muted hover:text-primary"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Checklist Items */}
          <div className="mt-3 space-y-2.5">
            {filteredChecklist.length === 0 ? (
              <div className="rounded-xl border border-dashed border-hairline py-8 text-center text-sm text-muted">
                {filter === "missing"
                  ? "All items packed! Your Go-Bag is completely ready."
                  : "No items packed yet. Tap items below to check them off."}
              </div>
            ) : (
              filteredChecklist.map((item) => {
                const checked = Boolean(checkedMap[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleChecklistItem(item.id)}
                    className={`group flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-all duration-200 active:scale-[0.99] ${
                      checked
                        ? "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                        : "border-hairline bg-surface-subtle hover:border-border-strong"
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {checked ? (
                        <CheckSquare className="anim-check-settle h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Square className="h-5 w-5 text-muted transition-colors group-hover:text-primary" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                          {item.category}
                        </span>
                      </div>
                      <div
                        className={`mt-1 text-sm leading-snug transition-colors ${
                          checked ? "line-through text-muted" : "text-primary"
                        }`}
                      >
                        {item.label}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Compact Readiness Summary */}
          {isAllPacked && (
            <div className="anim-manifest-reveal mt-6 rounded-2xl border border-emerald-300 bg-emerald-50/60 p-5 dark:border-emerald-500/40 dark:bg-[#0C0E12]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-100 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    All Items Packed
                  </div>
                  <h3 className="text-lg font-bold text-primary">
                    Your Go-Bag is Ready
                  </h3>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="flex items-center gap-2 rounded-xl border border-hairline bg-surface px-3.5 py-3 text-xs text-secondary">
                  <MapPin className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>Keep 1m high near front door</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-hairline bg-surface px-3.5 py-3 text-xs text-secondary">
                  <Clock className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Refresh water every 6 months</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-hairline bg-surface px-3.5 py-3 text-xs text-secondary">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Show all family members</span>
                </div>
              </div>

              {onNavigateTab && (
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab("medical-id")}
                    className="flex min-h-[46px] items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-left text-sm font-semibold text-primary transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/10 dark:hover:bg-amber-500/20"
                  >
                    <span className="flex items-center gap-2.5">
                      <QrCode className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>Open Offline QR ID</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateTab("first-aid")}
                    className="flex min-h-[46px] items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-left text-sm font-semibold text-primary transition-colors hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20"
                  >
                    <span className="flex items-center gap-2.5">
                      <HeartPulse className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>Open Voice First-Aid</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Bottom Navigation */}
          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-hairline pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => setStep(4)}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-surface-subtle px-5 py-3 text-sm font-medium text-primary hover:border-border-strong sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back: Water Purifier</span>
            </button>

            <div className="grid grid-cols-1 gap-2.5 sm:flex sm:items-center">
              <button
                type="button"
                onClick={handlePrintManifest}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-hairline bg-surface-subtle px-4 py-3 text-sm font-medium text-muted hover:border-border-strong hover:text-primary"
              >
                <Printer className="h-4 w-4" />
                <span>Print Packing List</span>
              </button>

              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 text-sm font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Adjust Family / Scenario</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
