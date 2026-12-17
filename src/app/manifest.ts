import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Make Artist House Great Again — Work Exchange",
    short_name: "Artist House",
    description: "Quests, projects and work-exchange hours for the house. No algorithm.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0a12",
    theme_color: "#0b0a12",
    categories: ["productivity", "lifestyle"],
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
    shortcuts: [
      { name: "Log hours", url: "/exchange" },
      { name: "Quest board", url: "/quests" },
    ],
  };
}
