import type { Metadata, Viewport } from "next";
import { Anek_Devanagari } from "next/font/google";
import "./globals.css";

// Covers Latin and Devanagari, so mixed sentences look even.
const anek = Anek_Devanagari({ variable: "--font-anek", subsets: ["latin", "devanagari"] });

export const metadata: Metadata = {
  title: "KaamAI",
  appleWebApp: { title: "KaamAI", statusBarStyle: "default" },
  description: "Say it in Hindi, Hinglish or English, approve the plan, get it done.",
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
