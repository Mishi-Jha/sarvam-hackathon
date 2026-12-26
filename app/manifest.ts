import type { MetadataRoute } from "next";

/** Lets phones add KaamAI to the Home Screen, which iPhones need for notifications. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KaamAI",
    short_name: "KaamAI",
    description: "Say it in Hindi, Hinglish or English, approve the plan, get it done.",
    id: "/",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f5fb",
    theme_color: "#1b1842",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
