"use client";

import { useEffect } from "react";
import { X, FlaskConical, Droplets, QrCode, Calculator } from "lucide-react";

interface ScienceFormulaModalProps {
  open: boolean;
  onClose: () => void;
}

export function ScienceFormulaModal({ open, onClose }: ScienceFormulaModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs dark:bg-black/75 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="formula-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-lg border border-hairline bg-surface text-primary shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-hairline bg-surface px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 id="formula-modal-title" className="text-sm font-semibold tracking-wide uppercase">
              Science &amp; Mathematical Models Reference
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close formulas reference"
            className="rounded border border-hairline bg-surface-elevated p-1.5 text-muted transition-colors duration-150 hover:border-border-strong hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs leading-relaxed text-muted">
          <section className="rounded-md border border-hairline bg-surface-subtle p-4">
            <div className="mb-2 flex items-center gap-2 text-primary">
              <Calculator className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h3 className="font-semibold text-sm">
                1. Survival Logistics (WHO / NDMA Sphere Standards)
              </h3>
            </div>
            <ul className="space-y-1.5 font-mono text-[11px] tabular-nums">
              <li>
                <span className="text-amber-700 dark:text-amber-400">Drinking Water:</span> (Adults × 3.0 L + Children × 2.0 L + Elderly × 3.5 L) × Days × M<sub>scenario</sub>
              </li>
              <li>
                <span className="text-amber-700 dark:text-amber-400">Heatwave Multiplier:</span> M<sub>heatwave</sub> = 1.25 (+25% physiological sweat-loss compensation); all other scenarios = 1.00
              </li>
              <li>
                <span className="text-amber-700 dark:text-amber-400">Hygiene &amp; Sanitation Water:</span> Total Persons × 12.0 L/day × Days (WHO minimum emergency hygiene allocation)
              </li>
              <li>
                <span className="text-amber-700 dark:text-amber-400">Food Energy (kcal):</span> (Adults × 2,100 + Children × 1,500 + Elderly × 1,850) × Days
              </li>
              <li>
                <span className="text-amber-700 dark:text-amber-400">ORS Sachets:</span> Total Persons × (3 sachets/day for Flood/Heatwave, 2 sachets/day for Cyclone/Earthquake) × Days
              </li>
              <li>
                <span className="text-amber-700 dark:text-amber-400">Backup Power (mAh):</span> (Total Persons × 1,800 mAh + 1,500 mAh base beacon/radio) × Days
              </li>
            </ul>
          </section>

          <section className="rounded-md border border-hairline bg-surface-subtle p-4">
            <div className="mb-2 flex items-center gap-2 text-primary">
              <Droplets className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-semibold text-sm">
                2. Floodwater Chlorination &amp; Thermal Disinfection Chemistry
              </h3>
            </div>
            <ul className="space-y-1.5 font-mono text-[11px] tabular-nums">
              <li>
                <span className="text-emerald-700 dark:text-emerald-400">Reagent:</span> 5% Sodium Hypochlorite (NaOCl) ≈ 50,000 mg/L (ppm) available Cl<sub>2</sub>; 1 standard drop ≈ 0.05 mL
              </li>
              <li>
                <span className="text-emerald-700 dark:text-emerald-400">Clear Water Dose:</span> 2 drops / L → ~5 mg/L initial dose (yields ≥ 0.5–2.0 mg/L free residual chlorine)
              </li>
              <li>
                <span className="text-emerald-700 dark:text-emerald-400">Cloudy / Pre-Filtered Water Dose:</span> 4 drops / L → ~10 mg/L initial dose (compensates for organic chlorine demand)
              </li>
              <li>
                <span className="text-emerald-700 dark:text-emerald-400">Contact Time (Ct):</span> 30 minutes minimum stir-and-wait for pathogen membrane oxidation
              </li>
              <li>
                <span className="text-emerald-700 dark:text-emerald-400">Thermal Boiling Backup:</span> Rolling boil at 100 °C for 1 min (clear) or 3 min (cloudy/post-sedimentation)
              </li>
            </ul>
          </section>

          <section className="rounded-md border border-hairline bg-surface-subtle p-4">
            <div className="mb-2 flex items-center gap-2 text-primary">
              <QrCode className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h3 className="font-semibold text-sm">
                3. Offline Plain-Text QR Encoding &amp; Reed–Solomon ECC
              </h3>
            </div>
            <p className="mb-1.5">
              Instead of encoding an HTTP link that fails without cellular data, Module 3 encodes
              structured UTF-8 emergency metadata directly inside the 2D QR matrix.
            </p>
            <p className="font-mono text-[11px] text-primary">
              ECC Level M (Reed–Solomon): recovers up to 15% physical code damage, creases, or water smudges on printed pocket cards.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
