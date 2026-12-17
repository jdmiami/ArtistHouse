import type { CapacitorConfig } from "@capacitor/cli";

// The app is a native shell around the live, always-up-to-date web app.
// Fixes and features ship instantly through Vercel; only native changes need a store update.
const LIVE = process.env.AH_URL || "https://artist-house-work-exchange.vercel.app";

const config: CapacitorConfig = {
  appId: "com.makeartisthousegreatagain.app",
  appName: "Artist House",
  webDir: "www",
  backgroundColor: "#0b0a12",
  appendUserAgent: "ArtistHouseApp/1.0",
  server: {
    url: LIVE,
    cleartext: false,
    errorPath: "offline.html",
  },
  ios: {
    contentInset: "never",
    // Lets the web app's service worker run inside WKWebView (offline pages + offline hour logging).
    limitsNavigationsToAppBoundDomains: true,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      launchFadeOutDuration: 250,
      backgroundColor: "#0b0a12",
      showSpinner: false,
    },
    SystemBars: {
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
      style: "DARK",
    },
  },
};

export default config;
