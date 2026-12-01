import { NAME_COLORS } from "@/lib/shop";
import { cn } from "@/lib/cn";

/** Spielername in der gekauften Namensfarbe (ohne Farbe: ganz normal) */
export function PlayerName({ name, color, className }: { name: string; color?: string | null; className?: string }) {
  const c = color ? NAME_COLORS[color] : undefined;
  if (!c) return <span className={className}>{name}</span>;
  if (c.gradient)
    return (
      <span className={cn("name-gradient", className)} style={{ backgroundImage: c.gradient }}>
        {name}
      </span>
    );
  return (
    <span className={cn(c.glow && "name-glow", className)} style={{ color: c.color, ["--glow" as string]: c.glow }}>
      {name}
    </span>
  );
}
