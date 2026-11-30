import type { IconName } from "@/components/ui/icon";

/**
 * Saison-Events (gleiche Termine wie current_event() in Migration G10 – wiederholen sich jährlich).
 * Belohnung der letzten Stufe: Rahmen + Titel, die es nur in diesem Event gibt.
 */
export const EVENTS = {
  winter: { icon: "snowflake", frame: "frost", title: "snowstar", from: "#38bdf8", to: "#a78bfa" },
  spring: { icon: "blossom", frame: "blossom", title: "springhunter", from: "#f472b6", to: "#86efac" },
  summer: { icon: "sunface", frame: "sunny", title: "summerstar", from: "#facc15", to: "#fb923c" },
  halloween: { icon: "pumpkin", frame: "pumpkin", title: "spooky", from: "#f97316", to: "#7c3aed" },
} as const satisfies Record<string, { icon: IconName; frame: string; title: string; from: string; to: string }>;

export type EventId = keyof typeof EVENTS;
export function isEventId(v: unknown): v is EventId {
  return typeof v === "string" && v in EVENTS;
}
