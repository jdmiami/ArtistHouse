import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Permanent_Marker, Courier_Prime } from "next/font/google";
import "./globals.css";
import { THEME_BOOT, ThemeSync } from "@/components/Theme";
import { Keyboard } from "@/components/Keyboard";
import { SPLASHES } from "@/lib/splash";

const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--font-marker" });
const type = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-type" });

export const metadata: Metadata = {
  title: "Make Artist House Great Again — Work Exchange",
  description: "Quests, projects and work-exchange hours for an artist house. No algorithm. Just the house.",
  applicationName: "The Artist House",
  appleWebApp: {
    capable: true,
    title: "The Artist House",
    statusBarStyle: "black-translucent",
    // A launch screen for every current iPhone and iPad, so the home-screen app opens like a native one.
    startupImage: SPLASHES.map(({ url, media }) => ({ url, media })),
  },
  // Android/Chromium: also mark the page as an installable app.
  other: { "mobile-web-app-capable": "yes" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3ede1" },
    { media: "(prefers-color-scheme: dark)", color: "#15120f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Chrome, Edge, Samsung Internet and Firefox on Android shrink the page for the keyboard instead of covering it.
  // iOS ignores this; components/Keyboard.tsx handles it there.
  interactiveWidget: "resizes-content",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${grotesk.variable} ${marker.variable} ${type.variable}`} suppressHydrationWarning>
      {/* No <head> element in the React tree: React restores its place in <body> after hydrating <head>, and when that
          is interrupted it ends up matching <body> against <head> and throws the page away (React #418). The theme
          script runs first thing in <body> instead, still before anything paints. */}
      <body className="antialiased">
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <ThemeSync />
        <Keyboard />
        {children}
      </body>
    </html>
  );
}
