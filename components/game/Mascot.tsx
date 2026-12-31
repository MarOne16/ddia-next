export type Mood = "happy" | "cheer" | "think" | "sleepy" | "oops" | "proud";

/**
 * Shardy, the course mascot: a small, friendly database cylinder.
 * Pure SVG themed by CSS variables, so it follows light and dark mode. Decorative unless `label` is given.
 */
export function Mascot({
  mood = "happy",
  size = 96,
  className,
  label,
  animate = false,
}: {
  mood?: Mood;
  size?: number;
  className?: string;
  label?: string;
  animate?: boolean;
}) {
  const face = "var(--on-accent)";
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={["flex-none overflow-visible", animate ? "animate-bob" : "", className ?? ""].join(" ").trim()}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* shadow */}
      <ellipse cx="60" cy="108" rx="30" ry="5" fill="var(--fg)" opacity="0.08" />

      {/* arms */}
      {mood === "cheer" || mood === "proud" ? (
        <g stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M26 62 Q14 52 12 36" />
          <path d="M94 62 Q106 52 108 36" />
        </g>
      ) : mood === "think" ? (
        <g stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M26 66 Q16 74 18 84" />
          <path d="M94 70 Q104 66 86 60" />
        </g>
      ) : (
        <g stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M26 66 Q16 74 18 86" />
          <path d="M94 66 Q104 74 102 86" />
        </g>
      )}

      {/* body: a database cylinder */}
      <path d="M24 30 V88 A36 12 0 0 0 96 88 V30 Z" fill="var(--accent)" />
      <path d="M24 74 A36 12 0 0 0 96 74" fill="none" stroke={face} strokeOpacity="0.35" strokeWidth="2.5" />
      <ellipse cx="60" cy="30" rx="36" ry="12" fill="color-mix(in srgb, var(--accent) 70%, white)" />
      <ellipse cx="60" cy="30" rx="24" ry="6" fill="color-mix(in srgb, var(--accent) 85%, white)" />

      {/* cheeks */}
      <ellipse cx="38" cy="60" rx="5" ry="3" fill="var(--coral)" opacity="0.55" />
      <ellipse cx="82" cy="60" rx="5" ry="3" fill="var(--coral)" opacity="0.55" />

      {/* eyes */}
      {mood === "sleepy" ? (
        <g stroke={face} strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M41 51 q5 4 10 0" />
          <path d="M69 51 q5 4 10 0" />
        </g>
      ) : mood === "cheer" ? (
        <g stroke={face} strokeWidth="3.5" strokeLinecap="round" fill="none">
          <path d="M41 53 q5 -6 10 0" />
          <path d="M69 53 q5 -6 10 0" />
        </g>
      ) : mood === "proud" ? (
        <g>
          <rect x="37" y="45" width="18" height="10" rx="4" fill="var(--fg)" />
          <rect x="65" y="45" width="18" height="10" rx="4" fill="var(--fg)" />
          <path d="M55 49 H65" stroke="var(--fg)" strokeWidth="2.5" />
        </g>
      ) : (
        <g fill={face}>
          <circle cx="46" cy={mood === "think" ? 48 : 51} r="5" />
          <circle cx="74" cy={mood === "think" ? 48 : 51} r="5" />
          <circle cx={mood === "think" ? 47.5 : 44.5} cy={mood === "think" ? 46 : 49.5} r="1.6" fill="var(--accent)" />
          <circle cx={mood === "think" ? 75.5 : 72.5} cy={mood === "think" ? 46 : 49.5} r="1.6" fill="var(--accent)" />
        </g>
      )}

      {/* mouth */}
      {mood === "cheer" ? (
        <path d="M50 60 Q60 74 70 60 Z" fill={face} />
      ) : mood === "think" ? (
        <path d="M55 64 Q60 62 66 64" stroke={face} strokeWidth="3" strokeLinecap="round" fill="none" />
      ) : mood === "oops" ? (
        <path d="M51 65 q4.5 -4 9 0 t9 0" stroke={face} strokeWidth="3" strokeLinecap="round" fill="none" />
      ) : mood === "sleepy" ? (
        <ellipse cx="60" cy="64" rx="3" ry="2.5" fill={face} />
      ) : (
        <path d="M51 61 Q60 70 69 61" stroke={face} strokeWidth="3.2" strokeLinecap="round" fill="none" />
      )}

      {/* extras */}
      {mood === "oops" && <path d="M88 38 q4 7 0 10 q-4 -3 0 -10 Z" fill="var(--accent-soft)" stroke={face} strokeWidth="1.2" />}
      {mood === "think" && (
        <text x="100" y="26" fontSize="20" fontWeight="800" fill="var(--violet)" fontFamily="var(--font-display)">
          ?
        </text>
      )}
      {mood === "sleepy" && (
        <text x="94" y="24" fontSize="14" fontWeight="800" fill="var(--subtle)" fontFamily="var(--font-display)">
          z z
        </text>
      )}
      {(mood === "cheer" || mood === "proud") && (
        <g fill="var(--xp)">
          <path d="M14 18 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5 Z" />
          <path d="M104 12 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 Z" />
        </g>
      )}
    </svg>
  );
}
