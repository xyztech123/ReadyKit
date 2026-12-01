import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0C0E12",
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#0C0E12] text-[#F4F4F5] selection:bg-amber-500/20 selection:text-amber-300">
        {children}
      </body>
    </html>
  );
}
