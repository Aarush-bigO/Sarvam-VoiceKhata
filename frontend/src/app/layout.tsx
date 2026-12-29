import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sarvam-VoiceKhata | Universal Multilingual Voice OS",
  description:
    "Speak anything in any Indian language. Powered by 5 Sarvam AI engines: Voice Studio, Live Interpreter, Payout Sync, Scam Shield, live world answers & 3D avatar studio.",
  openGraph: {
    title: "Sarvam-VoiceKhata | Universal Multilingual Voice OS",
    description:
      "Speak anything in any Indian language. 5 Sarvam AI engines, 9 lifelike voices, 10 interactive workflows & a 5-avatar 3D WebGL studio.",
    type: "website",
    siteName: "Sarvam-VoiceKhata",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sarvam-VoiceKhata | Universal Multilingual Voice OS",
    description:
      "5 Sarvam AI engines, 10 Indian languages, 9 lifelike voices & 5-avatar 3D WebGL studio.",
  },
  icons: {
    icon: "/icons/icon.svg",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
  appleWebApp: {
    statusBarStyle: "black-translucent",
    title: "VOICEKHATA",
  },
};

export const viewport: Viewport = {
  themeColor: "#050507",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400;1,500&family=Inter:wght@300;400;500;600&family=Noto+Sans+Devanagari:wght@300;400;500&display=swap"
        />
      </head>
      <body className="antialiased min-h-screen font-sans">{children}</body>
    </html>
  );
}
