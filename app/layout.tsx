import type { Metadata, Viewport } from "next";
import { Anek_Devanagari } from "next/font/google";
import "./globals.css";

// Covers Latin and Devanagari, so mixed sentences look even.
const anek = Anek_Devanagari({ variable: "--font-anek", subsets: ["latin", "devanagari"] });

const description = "Say it in Hindi, Hinglish or English, approve the plan, get it done.";
const preview = { title: "KaamAI: ignore a task, and it asks why", description };

// The preview image is app/opengraph-image.png, which Next adds to both cards.
export const metadata: Metadata = {
  metadataBase: new URL("https://kaamai-app.vercel.app"),
  title: "KaamAI",
  appleWebApp: { title: "KaamAI", statusBarStyle: "default" },
  description,
  openGraph: { ...preview, type: "website", url: "/", siteName: "KaamAI", locale: "en_IN" },
  twitter: { ...preview, card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
