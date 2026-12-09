/**
 * layout.js
 * Root server shell: fonts, metadata (including Open Graph / Twitter
 * share cards), PWA-friendly viewport, and the Chakra + data providers.
 * Loads Adobe Fonts (Typekit kit cdz6nxz) for Mezzotint CF on the header
 * wordmark and home hero title. Safe-area and phone width are handled in CSS.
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

function resolveMetadataBase() {
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (production) return new URL(`https://${production}`);
  const preview = process.env.VERCEL_URL;
  if (preview) return new URL(`https://${preview}`);
  return new URL("http://localhost:3000");
}

const siteDescription = "A meal planner for busy families.";

export const metadata = {
  metadataBase: resolveMetadataBase(),
  title: "Calorie Club",
  description: siteDescription,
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
  openGraph: {
    title: "Calorie Club",
    description: siteDescription,
    siteName: "Calorie Club",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Calorie Club",
    description: siteDescription,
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
      <head>
        {/* Adobe Fonts — Mezzotint CF for header wordmark + hero title. */}
        <link rel="preconnect" href="https://use.typekit.net" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://use.typekit.net/cdz6nxz.css" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
