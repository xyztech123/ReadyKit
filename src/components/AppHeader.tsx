"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Calculator,
  Volume2,
  QrCode,
  PhoneCall,
  Radio,
  CloudLightning,
  Download,
} from "lucide-react";
import {
  READYKIT_LOGO_DATA_URI,
  READYKIT_LOGO_HEIGHT,
  READYKIT_LOGO_WIDTH,
} from "@/lib/brand-logo";
import type { ModuleTab } from "@/types/aapda";

interface AppHeaderProps {
  activeTab: ModuleTab;
  onTabChange: (tab: ModuleTab) => void;
}

const TABS: { id: ModuleTab; step: string; label: string; icon: typeof Calculator }[] = [
  { id: "survival", step: "1", label: "Survival & Water", icon: Calculator },
  { id: "first-aid", step: "2", label: "Voice First-Aid", icon: Volume2 },
  { id: "medical-id", step: "3", label: "Offline QR ID", icon: QrCode },
  { id: "emergency-calls", step: "4", label: "Emergency Calls", icon: PhoneCall },
  { id: "sos-signal", step: "5", label: "SOS Signal", icon: Radio },
  { id: "lightning", step: "6", label: "Lightning", icon: CloudLightning },
];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function AppHeader({ activeTab, onTabChange }: AppHeaderProps) {
  const tabRefs = useRef<Partial<Record<ModuleTab, HTMLButtonElement | null>>>({});
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(`${basePath}/sw.js`, { scope: `${basePath}/` })
        .catch(() => {});
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") {
      setInstallPrompt(null);
    }
  };

  useEffect(() => {
    tabRefs.current[activeTab]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [activeTab]);

  return (
    <header className="sticky top-0 z-30 bg-[#0C0E12]/95 backdrop-blur-sm no-print">
      <div className="w-full min-w-0 px-3 sm:px-5">
        <div className="flex min-w-0 items-center justify-between gap-3 py-2.5 sm:py-4">
          {/* Brand */}
          <div className="flex min-w-0 max-w-full items-center gap-3">
            <Image
              src={READYKIT_LOGO_DATA_URI}
              alt="ReadyKit logo"
              width={READYKIT_LOGO_WIDTH}
              height={READYKIT_LOGO_HEIGHT}
              unoptimized
              loading="eager"
              decoding="sync"
              className="h-9 w-auto shrink-0 select-none object-contain sm:h-11"
            />
            <div className="min-w-0">
              <h1 className="text-base font-semibold tracking-tight text-[#F4F4F5] sm:text-lg">
                ReadyKit
              </h1>
              <p className="truncate text-[11px] text-[#94A3B8] sm:text-xs">
                Offline Survival Calculator, Voice First-Aid, QR ID, Calls &amp; SOS
              </p>
            </div>
          </div>

          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/25 active:scale-[0.98]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          )}
        </div>

        {/* Main Module Switcher */}
        <nav
          aria-label="Working Modules"
          className="scroll-tabs tabs-scrollbar flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-2.5 pt-0.5 pr-4 sm:pb-3.5 sm:pt-1 lg:gap-3.5 lg:pr-0"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 active:scale-[0.98] sm:gap-2.5 sm:px-4 sm:py-2.5 sm:text-sm lg:flex-1 lg:justify-center ${
                  active
                    ? "border-amber-500/70 bg-amber-500/15 text-amber-300"
                    : "border-[#242933] bg-[#13161C] text-[#94A3B8] hover:border-[#334155] hover:text-[#F4F4F5]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded font-mono text-xs font-bold ${
                    active ? "bg-amber-500 text-[#0C0E12]" : "bg-[#181C24] text-[#94A3B8]"
                  }`}
                >
                  {tab.step}
                </span>
                <Icon className={`h-4 w-4 ${active ? "text-amber-400" : "text-[#94A3B8]"}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
