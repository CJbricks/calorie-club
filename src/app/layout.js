/**
 * layout.js
 * Root server shell: fonts, metadata, PWA-friendly viewport, and the
 * Chakra + data providers. Safe-area and phone width are handled in CSS.
 */

import { Libre_Bodoni, Libre_Franklin } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const libreBodoni = Libre_Bodoni({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-libre-bodoni",
  display: "swap",
});

const libreFranklin = Libre_Franklin({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-libre-franklin",
  display: "swap",
});

export const metadata = {
  title: "Calorie Club",
  description: "Recipes, meal plans, and shopping lists for the kitchen.",
  applicationName: "Calorie Club",
  appleWebApp: {
    capable: true,
    title: "Calorie Club",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF3DE",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${libreBodoni.variable} ${libreFranklin.variable}`} suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
