import type { Metadata, Viewport } from "next";
import "./globals.css";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

export const metadata: Metadata = {
  title: "GLOBAL TV NETWORK — The World, One Screen.",
  description:
    "Autonomous AI-powered global television discovery, live streaming & media intelligence platform across 180 countries.",
  manifest: "/manifest.json",
  applicationName: "Global TV Network",
  appleWebApp: {
    capable: true,
    title: "Global TV",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#040b18",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className="dark">
      <body className="min-h-screen bg-[#040b18] text-slate-100 antialiased selection:bg-sky-500/30 selection:text-sky-200">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
