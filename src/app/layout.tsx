import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Silkscreen } from "next/font/google";
import "./globals.css";
import { THEME_BOOT, ThemeSync } from "@/components/Theme";

const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });
const pixel = Silkscreen({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-pixel" });

export const metadata: Metadata = {
  title: "Make Artist House Great Again — Work Exchange",
  description: "Quests, projects and work-exchange hours for an artist house. No algorithm. Just the house.",
  applicationName: "Artist House",
  appleWebApp: { capable: true, title: "Artist House", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0a12" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${grotesk.variable} ${pixel.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="antialiased">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
