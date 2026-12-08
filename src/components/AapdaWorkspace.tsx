"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AppHeader } from "@/components/AppHeader";
import { SurvivalCalculatorModule } from "@/components/SurvivalCalculatorModule";
import { FirstAidVoiceModule } from "@/components/FirstAidVoiceModule";
import { MedicalIdModule } from "@/components/MedicalIdModule";
import { EmergencyCallsModule } from "@/components/EmergencyCallsModule";
import { SosSignalModule } from "@/components/SosSignalModule";
import { LightningTrackerModule } from "@/components/LightningTrackerModule";
import { ReadyKitAiDrawer } from "@/components/ReadyKitAiDrawer";
import {
  READYKIT_LOGO_DATA_URI,
  READYKIT_LOGO_HEIGHT,
  READYKIT_LOGO_WIDTH,
} from "@/lib/brand-logo";
import { useLocalStorageState } from "@/lib/use-local-storage";
import type { ModuleTab } from "@/types/aapda";

const STORAGE_ACTIVE_TAB_KEY = "readykit_active_tab_v1";

export function AapdaWorkspace() {
  const [activeTab, setActiveTab] = useLocalStorageState<ModuleTab>(
    STORAGE_ACTIVE_TAB_KEY,
    "survival"
  );
  const stopVoiceRef = useRef<(() => void) | null>(null);
  const stopSosRef = useRef<(() => void) | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setSplashFading(true), 1400);
    const hideTimer = window.setTimeout(() => setShowSplash(false), 1950);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  const handleDismissSplash = () => {
    setSplashFading(true);
    window.setTimeout(() => setShowSplash(false), 450);
  };

  const handleTabChange = (nextTab: ModuleTab) => {
    if (nextTab !== "first-aid") {
      stopVoiceRef.current?.();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }
    if (nextTab !== "sos-signal") {
      stopSosRef.current?.();
    }
    setActiveTab(nextTab);
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-primary">
      {showSplash && (
        <div
          aria-hidden="true"
          onClick={handleDismissSplash}
          className={`no-print anim-splash-overlay fixed inset-0 z-50 flex flex-col items-center justify-center bg-black px-6 transition-all duration-500 ease-out ${
            splashFading ? "pointer-events-none scale-[1.03] opacity-0" : ""
          }`}
        >
          <div className="flex flex-col items-center text-center">
            <Image
              src={READYKIT_LOGO_DATA_URI}
              alt="ReadyKit logo"
              width={READYKIT_LOGO_WIDTH}
              height={READYKIT_LOGO_HEIGHT}
              unoptimized
              loading="eager"
              decoding="sync"
              className="anim-splash-logo h-24 w-auto select-none object-contain sm:h-28"
            />
            <div className="anim-splash-text mt-5 space-y-1">
              <div className="font-mono text-xs font-medium uppercase tracking-[0.28em] text-[#94A3B8] sm:text-sm">
                WELCOME TO
              </div>
              <div className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Ready<span className="text-red-500">Kit</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div data-quake-surface="true" className="flex flex-1 flex-col">
        <AppHeader
          activeTab={activeTab}
          onTabChange={handleTabChange}
        />

        {/* Keep all modules mounted so switching main tabs preserves sub-steps, inputs, and timers */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 pb-[max(6.25rem,calc(env(safe-area-inset-bottom)+5.25rem))] sm:px-8 sm:py-7 sm:pb-12">
          <div className={activeTab === "survival" ? "block anim-panel-enter" : "hidden"}>
            <SurvivalCalculatorModule onNavigateTab={handleTabChange} />
          </div>
          <div className={activeTab === "first-aid" ? "block anim-panel-enter" : "hidden"}>
            <FirstAidVoiceModule stopVoiceRef={stopVoiceRef} />
          </div>
          <div className={activeTab === "medical-id" ? "block anim-panel-enter" : "hidden"}>
            <MedicalIdModule />
          </div>
          <div className={activeTab === "emergency-calls" ? "block anim-panel-enter" : "hidden"}>
            <EmergencyCallsModule />
          </div>
          <div className={activeTab === "sos-signal" ? "block anim-panel-enter" : "hidden"}>
            <SosSignalModule stopSignalRef={stopSosRef} />
          </div>
          <div className={activeTab === "lightning" ? "block anim-panel-enter" : "hidden"}>
            <LightningTrackerModule />
          </div>
        </main>
      </div>

      <ReadyKitAiDrawer onNavigateTab={handleTabChange} />
    </div>
  );
}
