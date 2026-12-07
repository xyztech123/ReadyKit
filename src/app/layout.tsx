import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F6FA" },
    { media: "(prefers-color-scheme: dark)", color: "#0C0E12" },
  ],
};

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ReadyKit",
  description:
    "Offline-first disaster survival calculator, floodwater purification dosing tool, voice first-aid guide, and scannable emergency medical QR ID generator.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ReadyKit",
  },
};

const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("readykit_theme_v1");var d=document.documentElement;if(t==="dark"){d.classList.add("dark");}else{d.classList.remove("dark");}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-canvas text-primary selection:bg-amber-500/20 selection:text-amber-800 dark:selection:text-amber-300">
        {children}
      </body>
    </html>
  );
}
