"use client";

import { useEffect } from "react";

/** Meldet den Service Worker an – er zeigt ohne Internet eine Offline-Seite (nur im Live-Betrieb). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
