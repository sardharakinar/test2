import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { SITE_URL } from "@/lib/config";
import { tokens } from "@/styles/tokens";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-poppins", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Jewellery store", template: "%s" },
  description: "Browse jewellery collections, check branch stock and enquire on WhatsApp.",
};

export const viewport: Viewport = {
  themeColor: tokens.color.background,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={poppins.variable}>
      <body className="min-h-screen bg-background text-text font-sans">{children}</body>
    </html>
  );
}
