import { ToolKind, ToolTier } from '../../game/types';

interface TierPalette {
  headDark: string;
  headMid: string;
  headBright: string;
  edgeShine: string;
  collar: string;
  handleWood: string;
  handleShadow: string;
  handleHighlight: string;
  grip: string;
}

const TIER_PALETTES: Record<ToolTier, TierPalette> = {
  stone: {
    headDark: '#475569',
    headMid: '#7c8ba1',
    headBright: '#cbd5e1',
    edgeShine: '#f1f5f9',
    collar: '#92400e',
    handleWood: '#a1622b',
    handleShadow: '#6b3e16',
    handleHighlight: '#d19257',
    grip: '#5c3317',
  },
  bronze: {
    headDark: '#92400e',
    headMid: '#d97706',
    headBright: '#fbbf24',
    edgeShine: '#fef3c7',
    collar: '#451a03',
    handleWood: '#8c4e20',
    handleShadow: '#5a2e0f',
    handleHighlight: '#c47b41',
    grip: '#3f200d',
  },
  iron: {
    headDark: '#334155',
    headMid: '#94a3b8',
    headBright: '#e2e8f0',
    edgeShine: '#ffffff',
    collar: '#1e293b',
    handleWood: '#8b4e24',
    handleShadow: '#572d11',
    handleHighlight: '#c07a47',
    grip: '#47250e',
  },
  gold: {
    headDark: '#a16207',
    headMid: '#eab308',
    headBright: '#fde047',
    edgeShine: '#fefce8',
    collar: '#713f12',
    handleWood: '#7c3f1c',
    handleShadow: '#4a210a',
    handleHighlight: '#b96935',
    grip: '#991b1b',
  },
  diamond: {
    headDark: '#0369a1',
    headMid: '#0ea5e9',
    headBright: '#7dd3fc',
    edgeShine: '#f0f9ff',
    collar: '#0c4a6e',
    handleWood: '#6d4c3d',
    handleShadow: '#432d22',
    handleHighlight: '#a17c6b',
    grip: '#0e7490',
  },
  platinum: {
    headDark: '#4338ca',
    headMid: '#a5b4fc',
    headBright: '#e0e7ff',
    edgeShine: '#ffffff',
    collar: '#312e81',
    handleWood: '#475569',
    handleShadow: '#1e293b',
    handleHighlight: '#94a3b8',
    grip: '#4f46e5',
  },
};

export function inferToolTierFromId(itemId?: string, explicitTier?: ToolTier): ToolTier {
  if (explicitTier) return explicitTier;
  if (!itemId) return 'stone';
  if (itemId.startsWith('platinum_')) return 'platinum';
  if (itemId.startsWith('diamond_')) return 'diamond';
  if (itemId.startsWith('gold_')) return 'gold';
  if (itemId.startsWith('iron_')) return 'iron';
  if (itemId.startsWith('bronze_')) return 'bronze';
  return 'stone';
}

export function DetailedToolIcon({
  kind,
  tier = 'stone',
  className = 'h-6 w-6',
}: {
  kind?: ToolKind;
  tier?: ToolTier;
  className?: string;
}) {
  const p = TIER_PALETTES[tier];
  const ink = '#0f172a';

  if (kind === 'axe') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Diagonal Wooden Handle */}
        <path
          d="M7 27.5 L22.5 9.5 L24.8 11.6 L9.6 29.4 C8.7 30.2 7.3 30 6.7 29.2 C6.2 28.5 6.4 28 7 27.5 Z"
          fill={p.handleWood}
          stroke={ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 28.4 L23.5 11"
          stroke={p.handleHighlight}
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        {/* Leather Grip */}
        <path
          d="M6.8 26.8 L11 21.8 L13.1 23.7 L9 28.6 Z"
          fill={p.grip}
          stroke={ink}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* Bearded Axe Head */}
        <path
          d="M16.5 6.2 C20.5 3.6 25.5 4.2 28.2 7.4 C29.8 10.6 28.6 15.2 25 18.2 C22.4 17 20.4 14.8 18.8 12.6 L15.8 9.8 Z"
          fill={p.headMid}
          stroke={ink}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Shaded Back Poll */}
        <path
          d="M16.2 7.2 L20.5 10.8 L18.8 12.8 L15.5 9.8 Z"
          fill={p.headDark}
        />
        {/* Bright Beveled Cutting Edge */}
        <path
          d="M25.6 5.8 C28.2 8.2 27.8 13.5 24.8 17 C26.6 13.8 26.8 9.2 24.2 6.8 Z"
          fill={p.headBright}
        />
        <path
          d="M26.5 7.4 C27.8 9.8 27.5 13 25.5 15.8"
          fill="none"
          stroke={p.edgeShine}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* Socket Collar */}
        <rect
          x="18.2"
          y="7.8"
          width="4.2"
          height="5"
          rx="1"
          transform="rotate(-40 20.3 10.3)"
          fill={p.collar}
          stroke={ink}
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (kind === 'pickaxe') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Diagonal Wooden Shaft */}
        <path
          d="M5.8 26.6 L21.8 10.4 L24 12.6 L8.2 28.8 C7.3 29.6 6 29.5 5.4 28.6 C4.9 27.9 5.1 27.2 5.8 26.6 Z"
          fill={p.handleWood}
          stroke={ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M7.5 27.5 L22.2 12.4"
          stroke={p.handleHighlight}
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        {/* Grip Wrap */}
        <path
          d="M6.2 26.2 L10.2 22.1 L12.3 24.2 L8.3 28.3 Z"
          fill={p.grip}
          stroke={ink}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* Curved Double-Pointed Pick Head */}
        <path
          d="M11 5.2 C16.5 4.2 22.5 7 26.2 12 C28.2 14.8 28.8 18.2 28 21.4 C25.6 17.6 23.6 14.8 21 12.5 C17.8 9.8 14.2 8.2 10.2 7.8 Z"
          fill={p.headMid}
          stroke={ink}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Pick Facet Highlight */}
        <path
          d="M12.2 6.2 C17.2 5.8 22.2 8.4 25.4 12.8 C26.6 14.6 27.2 16.6 27.3 18.6 C25.5 15.2 22.2 11.4 17.5 8.8 Z"
          fill={p.headBright}
        />
        <path
          d="M13 6.6 C17.8 6.8 22 9.4 25.2 13.6"
          fill="none"
          stroke={p.edgeShine}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Center Socket Lug */}
        <path
          d="M18.6 8.2 L23.8 13.4 L21.4 15.8 L16.2 10.6 Z"
          fill={p.headDark}
          stroke={ink}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="12" r="1.4" fill={p.edgeShine} opacity="0.85" />
      </svg>
    );
  }

  if (kind === 'hoe') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Long Garden Handle */}
        <path
          d="M5.6 26.8 L22.8 9.6 L24.8 11.6 L7.8 28.8 C6.9 29.6 5.7 29.4 5.1 28.6 C4.7 27.9 4.9 27.3 5.6 26.8 Z"
          fill={p.handleWood}
          stroke={ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M7.3 27.6 L23.4 11.4"
          stroke={p.handleHighlight}
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        {/* Forged Neck */}
        <path
          d="M21 9.6 L24.5 6.2 L26.6 8.4 L23.2 11.8 Z"
          fill={p.headDark}
          stroke={ink}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Angled Hoe Blade */}
        <path
          d="M18.2 3.8 L26.8 6.4 L28.4 14.6 L23.4 13.2 L22.4 8.2 L16.8 6.4 Z"
          fill={p.headMid}
          stroke={ink}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Sharp Blade Edge */}
        <path
          d="M24.2 12.8 L28 14 L26.8 7.6 L23.8 6.6 Z"
          fill={p.headBright}
        />
        <path
          d="M27.4 13.4 L26.6 8.2"
          stroke={p.edgeShine}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Socket Rivet */}
        <circle cx="23.8" cy="8.8" r="1.2" fill={p.collar} stroke={ink} strokeWidth="0.9" />
      </svg>
    );
  }

  if (kind === 'shovel') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* D-Grip Handle */}
        <path
          d="M22.2 4.6 L27.4 9.8 L24.6 12.6 L19.4 7.4 Z"
          fill="none"
          stroke={ink}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M22.2 4.6 L27.4 9.8 L24.6 12.6 L19.4 7.4 Z"
          fill="none"
          stroke={p.grip}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Shaft */}
        <path
          d="M12.4 17.4 L22.4 7.4 L24.6 9.6 L14.6 19.6 Z"
          fill={p.handleWood}
          stroke={ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M14 18.2 L22.8 9.4"
          stroke={p.handleHighlight}
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        {/* Pointed Spade Blade */}
        <path
          d="M9.6 14.8 L17.2 22.4 L12 27.6 C9.2 29.2 5.4 29.2 4.2 27.8 C2.8 26.6 2.8 22.8 4.4 20 Z"
          fill={p.headMid}
          stroke={ink}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Spade Left Shadow Half */}
        <path
          d="M9.6 14.8 L13.4 18.6 L5.2 26.8 C3.8 25.4 3.8 22.4 5 20 Z"
          fill={p.headDark}
          opacity="0.55"
        />
        {/* Spade Bright Right Half & Center Ridge */}
        <path
          d="M13.4 18.6 L16.8 22 L11.8 27 C9.6 28.4 6.6 28.4 5.2 27.2 Z"
          fill={p.headBright}
          opacity="0.7"
        />
        <path
          d="M6.2 26.2 L14.4 18"
          stroke={p.edgeShine}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === 'watering_can') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Top Arch Carry Handle */}
        <path
          d="M12.5 12 C12.5 6.8 21.5 6.8 22.5 12.5"
          fill="none"
          stroke={ink}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M12.5 12 C12.5 6.8 21.5 6.8 22.5 12.5"
          fill="none"
          stroke={p.headBright}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Back Handle */}
        <path
          d="M23.5 14 C27.2 14 27.6 22 23.5 22.5"
          fill="none"
          stroke={ink}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M23.5 14 C27.2 14 27.6 22 23.5 22.5"
          fill="none"
          stroke={p.headDark}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Spout */}
        <path
          d="M12 18.5 L5.6 12.4 L7.2 10.6 L13.8 16 Z"
          fill={p.headMid}
          stroke={ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Sprinkler Rose */}
        <ellipse
          cx="5.6"
          cy="10.8"
          rx="2.6"
          ry="1.7"
          transform="rotate(-45 5.6 10.8)"
          fill={p.headBright}
          stroke={ink}
          strokeWidth="1.3"
        />
        {/* Water Droplets */}
        <path d="M3 13.8 C2.2 15 2.5 16.4 3.4 16.4 C4.3 16.4 4.6 15 3.8 13.8 Z" fill="#38bdf8" stroke={ink} strokeWidth="0.9" />
        <path d="M5.4 16.8 C4.6 18 4.9 19.4 5.8 19.4 C6.7 19.4 7 18 6.2 16.8 Z" fill="#7dd3fc" stroke={ink} strokeWidth="0.9" />
        {/* Main Can Vessel */}
        <rect
          x="11"
          y="12.5"
          width="13"
          height="13.5"
          rx="2.5"
          fill={p.headMid}
          stroke={ink}
          strokeWidth="1.5"
        />
        {/* Vessel Highlight & Water Emblem */}
        <rect
          x="12.4"
          y="14"
          width="4"
          height="10.2"
          rx="1.2"
          fill={p.headBright}
          opacity="0.7"
        />
        <ellipse
          cx="17.5"
          cy="12.5"
          rx="6.2"
          ry="2"
          fill={p.headDark}
          stroke={ink}
          strokeWidth="1.3"
        />
        <path
          d="M17.5 16.8 C15.8 19.2 15.8 21.6 17.5 21.6 C19.2 21.6 19.2 19.2 17.5 16.8 Z"
          fill="#38bdf8"
          stroke={ink}
          strokeWidth="1"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="10" fill={p.headMid} stroke={ink} strokeWidth="1.5" />
      <circle cx="16" cy="16" r="4" fill={p.headBright} />
    </svg>
  );
}
