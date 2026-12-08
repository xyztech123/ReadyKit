"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import {
  Calculator,
  Volume2,
  QrCode,
  PhoneCall,
  Radio,
  CloudLightning,
  Download,
  Sun,
  Moon,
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

type ThemeMode = "light" | "dark";
const THEME_STORAGE_KEY = "readykit_theme_v1";
const THEME_EVENT = "readykit-theme-change";

function subscribeTheme(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getThemeSnapshot(): ThemeMode {
  if (typeof document === "undefined") return "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getServerThemeSnapshot(): ThemeMode {
  return "light";
}

export function AppHeader({ activeTab, onTabChange }: AppHeaderProps) {
  const navRef = useRef<HTMLElement | null>(null);
  const indicatorRef = useRef<HTMLDivElement | null>(null);
  const indicatorReadyRef = useRef(false);
  const themeTimerRef = useRef<number | null>(null);
  const tabRefs = useRef<Partial<Record<ModuleTab, HTMLButtonElement | null>>>({});
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const toggleTheme = () => {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    root.classList.add("theme-transition");
    if (themeTimerRef.current !== null) {
      window.clearTimeout(themeTimerRef.current);
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    root.classList.toggle("dark", next === "dark");
    window.dispatchEvent(new Event(THEME_EVENT));
    themeTimerRef.current = window.setTimeout(() => {
      root.classList.remove("theme-transition");
      themeTimerRef.current = null;
    }, 240);
  };

  useEffect(() => {
    return () => {
      if (themeTimerRef.current !== null) {
        window.clearTimeout(themeTimerRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const btn = tabRefs.current[activeTab];
      const indicator = indicatorRef.current;
      if (!btn || !indicator) return;

      if (!indicatorReadyRef.current) {
        indicator.style.transition = "none";
      } else {
        indicator.style.transition =
          "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), width 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms ease";
      }

      indicator.style.transform = `translate3d(${btn.offsetLeft}px, ${btn.offsetTop}px, 0)`;
      indicator.style.width = `${btn.offsetWidth}px`;
      indicator.style.height = `${btn.offsetHeight}px`;
      indicator.style.opacity = "1";

      if (!indicatorReadyRef.current) {
        window.requestAnimationFrame(() => {
          indicatorReadyRef.current = true;
          if (indicatorRef.current) {
            indicatorRef.current.style.transition =
              "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), width 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms ease";
          }
        });
      }
    };

    updateIndicator();

    const navEl = navRef.current;
    let observer: ResizeObserver | null = null;
    if (navEl && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateIndicator);
      observer.observe(navEl);
    }
    window.addEventListener("resize", updateIndicator);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateIndicator);
    };
  }, [activeTab]);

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
    <header className="sticky top-0 z-30 border-b border-hairline bg-white/90 shadow-xs backdrop-blur-md dark:border-transparent dark:bg-[#0C0E12]/95 dark:shadow-none no-print">
      <div className="w-full min-w-0 px-3 sm:px-5">
        <div className="flex min-w-0 items-center justify-between gap-3 py-2.5 sm:py-4">
          {/* Brand */}
          <div className="flex min-w-0 max-w-full items-center gap-3">
            <div className="shrink-0 rounded-xl bg-slate-900 px-2 py-1 shadow-xs dark:bg-transparent dark:p-0 dark:shadow-none">
              <Image
                src={READYKIT_LOGO_DATA_URI}
                alt="ReadyKit logo"
                width={READYKIT_LOGO_WIDTH}
                height={READYKIT_LOGO_HEIGHT}
                unoptimized
                loading="eager"
                decoding="sync"
                className="h-8 w-auto select-none object-contain sm:h-10"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold tracking-tight text-primary sm:text-lg">
                ReadyKit
              </h1>
              <p className="hidden truncate text-[11px] text-muted sm:block sm:text-xs">
                AI Survival Calculator, Voice First-Aid, QR ID, Calls &amp; SOS
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-hairline bg-surface-subtle px-2.5 py-1.5 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-elevated hover:text-primary active:scale-[0.98]"
            >
              <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center">
                <Sun
                  className={`absolute h-3.5 w-3.5 text-amber-400 transition-all duration-200 ease-out ${
                    theme === "dark"
                      ? "rotate-0 scale-100 opacity-100"
                      : "-rotate-90 scale-75 opacity-0"
                  }`}
                />
                <Moon
                  className={`absolute h-3.5 w-3.5 text-slate-700 transition-all duration-200 ease-out ${
                    theme === "dark"
                      ? "rotate-90 scale-75 opacity-0"
                      : "rotate-0 scale-100 opacity-100"
                  }`}
                />
              </span>
              <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
            </button>

            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 active:scale-[0.98] dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 sm:px-3"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="sm:hidden">Install</span>
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}
          </div>
        </div>

        {/* Main Module Switcher */}
        <nav
          ref={navRef}
          aria-label="Working Modules"
          className="relative scroll-tabs tabs-scrollbar flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-2.5 pt-0.5 pr-4 sm:pb-3.5 sm:pt-1 lg:gap-3.5 lg:pr-0"
        >
          <div
            ref={indicatorRef}
            aria-hidden="true"
            className="tab-indicator-pill pointer-events-none absolute top-0 left-0 z-0 rounded-lg border border-amber-500/80 bg-amber-50 opacity-0 shadow-xs dark:border-amber-500/65 dark:bg-amber-500/15 dark:shadow-none"
          >
            <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-amber-500 dark:bg-amber-400" />
          </div>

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
                className={`relative z-10 inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 active:scale-[0.98] sm:gap-2.5 sm:px-4 sm:py-2.5 sm:text-sm lg:flex-1 lg:justify-center ${
                  active
                    ? "border-transparent bg-transparent text-amber-900 dark:text-amber-300"
                    : "border-hairline bg-surface text-muted hover:border-border-strong hover:bg-surface-elevated hover:text-primary"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded font-mono text-xs font-bold ${
                    active
                      ? "bg-amber-500 text-slate-950"
                      : "bg-surface-elevated text-muted"
                  }`}
                >
                  {tab.step}
                </span>
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-amber-600 dark:text-amber-400" : "text-muted"
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
