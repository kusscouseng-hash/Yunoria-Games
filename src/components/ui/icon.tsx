import { cn } from "@/lib/cn";

/**
 * Bunte Symbole statt Emojis: „Fluent Emoji“ von Microsoft (MIT-Lizenz),
 * liegen als SVG unter /public/icons/fluent. Sehen auf Handy, PC und iPad gleich aus.
 */
export const ICON_NAMES = [
  "balloon", "blossom", "books", "brain", "calendar", "cat", "chess", "compass", "crown", "diamond", "dog",
  "fire", "friends", "games", "gem", "heart", "heart-empty", "home", "joystick", "lightning", "link", "lock",
  "medal", "members", "palette", "paw", "pencil", "picture", "pumpkin", "puzzle", "racing", "random", "shield",
  "moon", "ninja", "snowflake", "soccer", "sparkles", "star", "stopwatch", "sun", "sunface", "swords", "target", "thumbs-down", "thumbs-up", "trophy", "warning",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export function Icon({ name, size = 20, className, label }: { name: IconName; size?: number; className?: string; label?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- kleine SVGs, keine Bildoptimierung nötig
    <img
      src={`/icons/fluent/${name}.svg`}
      width={size}
      height={size}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      draggable={false}
      loading="lazy"
      decoding="async"
      className={cn("inline-block shrink-0 select-none align-[-0.2em]", className)}
    />
  );
}
