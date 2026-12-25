import type { Metadata, Viewport } from "next";
import { Mukta } from "next/font/google";
import "./globals.css";

// Covers Latin and Devanagari in one design, so mixed sentences look even.
const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["latin", "devanagari"],
  weight: ["400", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "DOIT",
  description: "Say it in Hinglish, approve the plan, get it done.",
};

export const viewport: Viewport = { themeColor: "#ffb224" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hi-Latn" className={mukta.variable}>
      <body>{children}</body>
    </html>
  );
}
