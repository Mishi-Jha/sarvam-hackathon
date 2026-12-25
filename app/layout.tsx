import type { Metadata, Viewport } from "next";
import { Baloo_2, Mukta } from "next/font/google";
import "./globals.css";

// Both fonts cover Latin and Devanagari, so mixed sentences look even.
const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["latin", "devanagari"],
  weight: ["400", "600", "700"],
});
const baloo = Baloo_2({ variable: "--font-baloo", subsets: ["latin", "devanagari"], weight: ["700", "800"] });

export const metadata: Metadata = {
  title: "KaamAI",
  description: "Say it in Hindi, Hinglish or English, approve the plan, get it done.",
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mukta.variable} ${baloo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
