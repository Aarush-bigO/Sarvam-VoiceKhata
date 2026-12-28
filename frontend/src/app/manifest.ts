import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VoiceKhata — Expressive Voice OS for Bharat",
    short_name: "VoiceKhata",
    description: "Speak anything in any Indian language. Powered by Sarvam AI — live world answers, Bharat Bridge, Software Soundbox, Payout Sync, Scam Shield & AI CFO.",
    start_url: "/",
    display: "standalone",
    background_color: "#050507",
    theme_color: "#050507",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
