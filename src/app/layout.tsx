import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Silkscreen } from "next/font/google";
import "./globals.css";

const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });
const pixel = Silkscreen({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-pixel" });

export const metadata: Metadata = {
  title: "Make Artist House Great Again — Work Exchange",
  description: "Quests, projects and work-exchange hours for an artist house. No algorithm. Just the house.",
};

export const viewport: Viewport = { themeColor: "#0b0a12", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${grotesk.variable} ${pixel.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
