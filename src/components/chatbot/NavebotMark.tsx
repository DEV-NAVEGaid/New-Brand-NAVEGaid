import { useId } from "react";

/**
 * NAVEbot drawn inline (same artwork as /navebot.svg) so the eyes restart
 * their blink on every mount: twice as the chat opens, then an idle blink
 * (see .navebot-eye in globals.css). Gradient/filter ids are per instance.
 */
export function NavebotMark({ className }: { className?: string }) {
  const id = useId();

  return (
    <svg viewBox="0 0 120 120" role="img" aria-label="NAVEbot" className={className}>
      <defs>
        <linearGradient id={`${id}bezel`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2B3846" />
          <stop offset="0.55" stopColor="#141C25" />
          <stop offset="1" stopColor="#080C11" />
        </linearGradient>
        <linearGradient id={`${id}rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.32" />
          <stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}plate`} cx="0.42" cy="0.32" r="0.78">
          <stop offset="0" stopColor="#223142" />
          <stop offset="0.6" stopColor="#101820" />
          <stop offset="1" stopColor="#070B10" />
        </radialGradient>
        <linearGradient id={`${id}sheen`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.10" />
          <stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}eye`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#BFDBFE" />
          <stop offset="1" stopColor="#60A5FA" />
        </linearGradient>
        <filter id={`${id}glow`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx="60" cy="60" r="58" fill={`url(#${id}bezel)`} />
      <circle cx="60" cy="60" r="57.25" fill="none" stroke={`url(#${id}rim)`} strokeWidth="1.5" />

      <circle cx="60" cy="60" r="47.5" fill="#05080C" />
      <circle cx="60" cy="60" r="43" fill="none" stroke="#3B82F6" strokeWidth="4.5" filter={`url(#${id}glow)`} />
      <circle cx="60" cy="60" r="43" fill="none" stroke="#DBEAFE" strokeOpacity="0.6" strokeWidth="0.9" />

      <circle cx="60" cy="60" r="38.5" fill={`url(#${id}plate)`} />
      <path d="M27.5 54a32.5 32.5 0 0 1 65 0a40 22 0 0 0-65 0z" fill={`url(#${id}sheen)`} />

      <g filter={`url(#${id}glow)`}>
        <rect className="navebot-eye" x="42.5" y="47.5" width="9" height="25" rx="4.5" fill={`url(#${id}eye)`} />
        <rect className="navebot-eye" x="68.5" y="47.5" width="9" height="25" rx="4.5" fill={`url(#${id}eye)`} />
      </g>
    </svg>
  );
}
