"use client";

import { useRef } from "react";
import { AppHeader } from "@/components/AppHeader";
import { SurvivalCalculatorModule } from "@/components/SurvivalCalculatorModule";
import { FirstAidVoiceModule } from "@/components/FirstAidVoiceModule";
import { MedicalIdModule } from "@/components/MedicalIdModule";
import { EmergencyCallsModule } from "@/components/EmergencyCallsModule";
import { SosSignalModule } from "@/components/SosSignalModule";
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
    <div className="flex min-h-screen flex-col bg-[#0C0E12] text-[#F4F4F5]">
      <AppHeader
        activeTab={activeTab}
        onTabChange={handleTabChange}
      />

      {/* Keep all 4 modules mounted so switching main tabs preserves sub-steps, inputs, and timers */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-7">
        <div className={activeTab === "survival" ? "block" : "hidden"}>
          <SurvivalCalculatorModule onNavigateTab={handleTabChange} />
        </div>
        <div className={activeTab === "first-aid" ? "block" : "hidden"}>
          <FirstAidVoiceModule stopVoiceRef={stopVoiceRef} />
        </div>
        <div className={activeTab === "medical-id" ? "block" : "hidden"}>
          <MedicalIdModule />
        </div>
        <div className={activeTab === "emergency-calls" ? "block" : "hidden"}>
          <EmergencyCallsModule />
        </div>
        <div className={activeTab === "sos-signal" ? "block" : "hidden"}>
          <SosSignalModule stopSignalRef={stopSosRef} />
        </div>
      </main>
    </div>
  );
}
