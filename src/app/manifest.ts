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
      { name: "Snap a quest", short_name: "Snap it", url: "/?snap=1", icons: [{ src: "/shortcut/snap", sizes: "96x96", type: "image/png" }] },
      { name: "Log hours", short_name: "Log hours", url: "/exchange#log", icons: [{ src: "/shortcut/log", sizes: "96x96", type: "image/png" }] },
      { name: "New quest", short_name: "New quest", url: "/quests?new=1", icons: [{ src: "/shortcut/quest", sizes: "96x96", type: "image/png" }] },
      { name: "Ask the Oracle", short_name: "Oracle", url: "/?oracle=1", icons: [{ src: "/shortcut/oracle", sizes: "96x96", type: "image/png" }] },
    ],
    // Share a photo from the camera roll straight into a quest (Android; the service worker catches the POST).
    share_target: {
      action: "/share",
      method: "POST",
      enctype: "multipart/form-data",
      params: { title: "title", text: "text", files: [{ name: "photo", accept: ["image/*"] }] },
    },
  };
}
