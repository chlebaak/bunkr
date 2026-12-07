import type { MetadataRoute } from "next";

/**
 * Web App Manifest pro instalaci aplikace jako PWA na mobilních zařízeních.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bunkr — Správa společného bydlení",
    short_name: "Bunkr",
    description:
      "Úkoly, nákupy, finance a pravidla pro spolubydlící na jednom místě.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f2e8",
    theme_color: "#66633b",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
