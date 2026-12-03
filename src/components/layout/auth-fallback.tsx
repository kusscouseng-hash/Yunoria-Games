"use client";

import { useSyncExternalStore, type ReactNode } from "react";

/** Gibt es ein Anmelde-Cookie von Supabase? (sb-…-auth-token, auch in Teilen .0/.1) */
function hasAuthCookie(): boolean {
  return /(?:^|;\s*)sb-[^=]+-auth-token(?:\.\d+)?=/.test(document.cookie);
}
const subscribe = () => () => {};

/**
 * Wird gezeigt, während die Kopfleiste die Anmeldedaten lädt.
 * Angemeldete (Cookie vorhanden) sehen einen runden Platzhalter statt kurz „Anmelden“,
 * Gäste sehen sofort den Anmelden-Knopf. Auf dem Server (noch unbekannt): Platzhalter.
 */
export function AuthFallback({ guest }: { guest: ReactNode }) {
  const signedIn = useSyncExternalStore(subscribe, hasAuthCookie, () => true);
  if (!signedIn) return <>{guest}</>;
  return <span className="block h-10 w-10 animate-pulse rounded-full bg-surface-2" aria-hidden="true" data-testid="auth-pending" />;
}
