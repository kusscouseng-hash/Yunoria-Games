import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { isFrameId, isTitleId, titleColor } from "@/lib/cosmetics";

/** Rahmen um ein Profilbild (Farbverlauf; Diamant funkelt, Regenbogen und Flamme bewegen sich). */
export function FramedAvatar({ frame, size, children, className }: { frame?: string | null; size: number; children: ReactNode; className?: string }) {
  if (!frame || frame === "none" || !isFrameId(frame)) return <>{children}</>;
  const pad = Math.max(2, Math.round(size * 0.07));
  return (
    <span className={cn("avatar-frame", `frame-${frame}`, className)} style={{ padding: pad }}>
      <span className="relative z-[1] block overflow-hidden rounded-full">{children}</span>
    </span>
  );
}

/** Kleiner farbiger Titel unter dem Namen. */
export function GameTitle({ id, label, className }: { id?: string | null; label?: string; className?: string }) {
  if (!id || !isTitleId(id) || !label) return null;
  const c = titleColor(id);
  return (
    <span
      className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide", className)}
      style={{ color: c, background: `${c}1f`, boxShadow: `inset 0 0 0 1px ${c}55` }}
    >
      {label}
    </span>
  );
}
