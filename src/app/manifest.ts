import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MacFoody",
    short_name: "MacFoody",
    description: "Eat smarter at Mac. Campus menus, prices, nutrition, reviews and meal-plan budgeting.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f3ef",
    theme_color: "#7a003c",
    categories: ["food", "lifestyle", "education"],
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon/512?maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today's menu", url: "/search" },
      { name: "Tracker", url: "/tracker" },
    ],
  };
}
