import { BuildPieceKind } from '../../game/types';

const INK = '#0f172a';
const WOOD_LIGHT = '#d49456';
const WOOD_MID = '#a46431';
const WOOD_DARK = '#6d3e18';
const WOOD_EDGE = '#f0ba7e';
const STONE_MID = '#64748b';
const STONE_DARK = '#334155';
const STONE_LIGHT = '#94a3b8';

export function DetailedBuildIcon({
  kind,
  className = 'h-6 w-6',
}: {
  kind: BuildPieceKind;
  className?: string;
}) {
  switch (kind) {
    case 'wooden_base':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* 4 Foundation Stilts */}
          <rect x="4.5" y="14.5" width="3.2" height="12.5" rx="0.8" fill={WOOD_DARK} stroke={INK} strokeWidth="1.3" />
          <rect x="24.3" y="14.5" width="3.2" height="12.5" rx="0.8" fill={WOOD_DARK} stroke={INK} strokeWidth="1.3" />
          <rect x="14.4" y="18.5" width="3.2" height="10.5" rx="0.8" fill={WOOD_MID} stroke={INK} strokeWidth="1.3" />
          {/* Crossbeams */}
          <path d="M6 21.5 L16 25.5 L26 21.5" fill="none" stroke={WOOD_DARK} strokeWidth="2.2" strokeLinecap="round" />
          {/* Isometric Deck Top */}
          <polygon points="16,4.5 28.5,11 16,17.5 3.5,11" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Plank Lines */}
          <path d="M8.5 8.5 L21 15 M12.5 6.5 L25 13 M7 12.8 L19.5 6.3" stroke={WOOD_DARK} strokeWidth="0.9" opacity="0.7" />
          {/* Left/Right Rim Thickness */}
          <polygon points="3.5,11 16,17.5 16,20.5 3.5,14" fill={WOOD_MID} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="28.5,11 16,17.5 16,20.5 28.5,14" fill={WOOD_DARK} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M6.5 10.8 L16 6" stroke={WOOD_EDGE} strokeWidth="1" strokeLinecap="round" />
        </svg>
      );

    case 'wooden_floor':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Isometric Flat Timber Plank Deck */}
          <polygon points="16,7 29,14 16,21 3,14" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Plank Seams */}
          <path d="M7.5 11.5 L20.5 18.5 M11.8 9.2 L24.8 16.2" stroke={WOOD_DARK} strokeWidth="1.1" />
          <path d="M11 16.5 L15 14.3 M16.5 13.5 L21 11.2 M18.5 17.5 L23 15.1" stroke={WOOD_DARK} strokeWidth="0.9" opacity="0.75" />
          {/* Thin Rim */}
          <polygon points="3,14 16,21 16,24 3,17" fill={WOOD_MID} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="29,14 16,21 16,24 29,17" fill={WOOD_DARK} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Top Highlight */}
          <path d="M6 13.5 L15.5 8.5" stroke={WOOD_EDGE} strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );

    case 'wooden_wall':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Wall Panel */}
          <rect x="4" y="5" width="24" height="22" rx="1.2" fill={WOOD_MID} stroke={INK} strokeWidth="1.5" />
          {/* Vertical Planks */}
          <path d="M10 6.5V25.5 M16 6.5V25.5 M22 6.5V25.5" stroke={WOOD_DARK} strokeWidth="1.1" />
          {/* Top & Bottom Beam Plates */}
          <rect x="3.2" y="4.5" width="25.6" height="3.8" rx="0.8" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1.3" />
          <rect x="3.2" y="23.7" width="25.6" height="3.8" rx="0.8" fill={WOOD_DARK} stroke={INK} strokeWidth="1.3" />
          {/* Diagonal Cross Brace */}
          <path d="M5.5 23 L26.5 9" stroke={WOOD_LIGHT} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M5.5 23 L26.5 9" stroke={INK} strokeWidth="4.6" strokeLinecap="round" opacity="0.2" />
          <path d="M5.5 23 L26.5 9" stroke={WOOD_EDGE} strokeWidth="1.6" strokeLinecap="round" />
          {/* Corner Pegs */}
          <circle cx="6.2" cy="6.4" r="0.8" fill={INK} />
          <circle cx="25.8" cy="6.4" r="0.8" fill={INK} />
        </svg>
      );

    case 'wooden_window':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Wall Surround */}
          <rect x="4" y="5" width="24" height="22" rx="1.2" fill={WOOD_MID} stroke={INK} strokeWidth="1.5" />
          <path d="M9 6.5V25.5 M23 6.5V25.5" stroke={WOOD_DARK} strokeWidth="1" />
          {/* Window Opening with Sky Glass */}
          <rect x="9.5" y="9" width="13" height="11.5" rx="1" fill="#38bdf8" stroke={INK} strokeWidth="1.4" />
          <polygon points="10.2,10 17,10 11,17.5 10.2,17.5" fill="#bae6fd" opacity="0.8" />
          <polygon points="18,12 21.5,12 16,19.5 13,19.5" fill="#e0f2fe" opacity="0.65" />
          {/* Mullions */}
          <path d="M16 9V20.5 M9.5 14.8H22.5" stroke={WOOD_DARK} strokeWidth="1.6" />
          {/* Sill */}
          <rect x="8" y="20" width="16" height="2.8" rx="0.8" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1.2" />
          <rect x="3.4" y="4.5" width="25.2" height="3.2" rx="0.8" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1.2" />
        </svg>
      );

    case 'wooden_door':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Outer Timber Door Frame */}
          <rect x="5" y="3.5" width="22" height="25" rx="1.2" fill={WOOD_DARK} stroke={INK} strokeWidth="1.5" />
          {/* Recessed Door Leaf */}
          <rect x="8" y="6" width="16" height="22" rx="0.8" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1.4" />
          {/* Plank Lines */}
          <path d="M12 6.5V27.5 M16 6.5V27.5 M20 6.5V27.5" stroke={WOOD_DARK} strokeWidth="1" />
          {/* Iron Strap Hinges */}
          <rect x="8" y="9.5" width="7.5" height="2.2" rx="0.6" fill="#475569" stroke={INK} strokeWidth="1" />
          <rect x="8" y="21.5" width="7.5" height="2.2" rx="0.6" fill="#475569" stroke={INK} strokeWidth="1" />
          {/* Golden Doorknob & Ring */}
          <circle cx="21" cy="17" r="2" fill="#facc15" stroke={INK} strokeWidth="1.1" />
          <circle cx="20.6" cy="16.5" r="0.6" fill="#fef9c3" />
        </svg>
      );

    case 'wooden_roof':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Left Sunlit Roof Slope */}
          <polygon points="16,5 3,18 14.5,24 27.5,11" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Shingle Rows */}
          <path d="M12.5 8.5 L24 14.5 M9 12 L20.5 18 M5.5 15.5 L17 21.5" stroke={WOOD_DARK} strokeWidth="1.1" />
          {/* Right Shaded Roof Gable & Eave */}
          <polygon points="14.5,24 29,21 27.5,11" fill={WOOD_DARK} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Ridge Cap Beam */}
          <path d="M16 5 L27.5 11" stroke={WOOD_EDGE} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 5 L27.5 11" stroke={INK} strokeWidth="3.8" strokeLinecap="round" opacity="0.2" />
          {/* Wall Gable Triangle */}
          <polygon points="6,19.8 14.5,24 6,25.5" fill={WOOD_MID} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );

    case 'wooden_stairs':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Back Support Stringer */}
          <polygon points="5,26 26,26 26,6" fill={WOOD_DARK} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* 5 Crisp Stepped Treads */}
          <path
            d="M4 26 H9.5 V21 H14.5 V16 H19.5 V11 H24.5 V6 H28.5 V26 Z"
            fill={WOOD_MID}
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Bright Step Tops */}
          <rect x="4" y="21" width="6" height="2" rx="0.4" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1" />
          <rect x="9" y="16" width="6" height="2" rx="0.4" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1" />
          <rect x="14" y="11" width="6" height="2" rx="0.4" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1" />
          <rect x="19" y="6" width="6" height="2" rx="0.4" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1" />
          {/* Diagonal Handrail & Posts */}
          <line x1="6" y1="21" x2="6" y2="15" stroke={WOOD_DARK} strokeWidth="2" strokeLinecap="round" />
          <line x1="23" y1="7" x2="23" y2="2.5" stroke={WOOD_DARK} strokeWidth="2" strokeLinecap="round" />
          <line x1="5" y1="15.5" x2="24" y2="2.5" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
          <line x1="5" y1="15.5" x2="24" y2="2.5" stroke={WOOD_EDGE} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'wooden_storage':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Chest Body */}
          <rect x="4" y="14" width="24" height="13" rx="1.6" fill={WOOD_MID} stroke={INK} strokeWidth="1.5" />
          {/* Curved Chest Lid */}
          <path d="M4 14 C4 8.5 7 6.5 16 6.5 C25 6.5 28 8.5 28 14 Z" fill={WOOD_LIGHT} stroke={INK} strokeWidth="1.5" />
          {/* Lid Seam */}
          <line x1="4" y1="14" x2="28" y2="14" stroke={INK} strokeWidth="1.6" />
          {/* Brass Vertical Straps */}
          <rect x="7" y="7.5" width="3" height="19.5" rx="0.6" fill="#f59e0b" stroke={INK} strokeWidth="1.1" />
          <rect x="22" y="7.5" width="3" height="19.5" rx="0.6" fill="#f59e0b" stroke={INK} strokeWidth="1.1" />
          {/* Center Golden Lock Clasp */}
          <rect x="13.8" y="12.2" width="4.4" height="5.5" rx="1" fill="#fde047" stroke={INK} strokeWidth="1.2" />
          <circle cx="16" cy="14.8" r="0.9" fill={INK} />
          {/* Wood Highlight */}
          <path d="M11.5 9.2 H20.5" stroke={WOOD_EDGE} strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case 'defense_totem':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Stone Plinth */}
          <polygon points="7,28 25,28 23,23 9,23" fill={STONE_MID} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Carved Sentinel Column */}
          <rect x="11" y="13" width="10" height="10.5" rx="1" fill={WOOD_MID} stroke={INK} strokeWidth="1.4" />
          <path d="M13 15.5 H19 M13 18.5 H19" stroke="#f59e0b" strokeWidth="1.3" strokeLinecap="round" />
          {/* Floating Amber Arcane Crystal */}
          <polygon points="16,2.5 21.5,8.5 16,13.5 10.5,8.5" fill="#f59e0b" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="16,2.5 16,13.5 10.5,8.5" fill="#fde047" opacity="0.85" />
          {/* Ward Energy Sparks */}
          <circle cx="7" cy="8.5" r="1.3" fill="#fde047" />
          <circle cx="25" cy="8.5" r="1.3" fill="#fde047" />
        </svg>
      );

    case 'healing_totem':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Mossy Stone Pedestal */}
          <polygon points="7,28 25,28 23,22 9,22" fill={STONE_MID} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="11" y="14" width="10" height="8.5" rx="1" fill={STONE_LIGHT} stroke={INK} strokeWidth="1.4" />
          {/* Emerald Healing Crystal */}
          <polygon points="16,3 21.2,9 16,14.5 10.8,9" fill="#10b981" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="16,3 16,14.5 10.8,9" fill="#6ee7b7" opacity="0.85" />
          {/* Ruby/Emerald Cross Accent */}
          <path d="M16 16.5 V20.5 M14 18.5 H18" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" />
          {/* Leaf Motes */}
          <ellipse cx="7" cy="10" rx="2" ry="1.1" transform="rotate(-30 7 10)" fill="#4ade80" stroke={INK} strokeWidth="0.9" />
          <ellipse cx="25" cy="10" rx="2" ry="1.1" transform="rotate(30 25 10)" fill="#4ade80" stroke={INK} strokeWidth="0.9" />
        </svg>
      );

    case 'ice_totem':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Frosted Slate Pedestal */}
          <polygon points="7,28 25,28 23,22 9,22" fill={STONE_DARK} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="11" y="14" width="10" height="8.5" rx="1" fill={STONE_MID} stroke={INK} strokeWidth="1.4" />
          {/* Glacier Ice Shard Cluster */}
          <polygon points="16,2 20.8,10 16,15 11.2,10" fill="#0ea5e9" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="10.5,7 13.5,12.5 11,15.5 7.5,11" fill="#38bdf8" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="21.5,7 24.5,11 21,15.5 18.5,12.5" fill="#0284c7" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="16,2 16,15 12,10" fill="#bae6fd" opacity="0.85" />
          {/* Frost Stars */}
          <circle cx="6.5" cy="7" r="1.2" fill="#e0f2fe" />
          <circle cx="25.5" cy="6.5" r="1.2" fill="#e0f2fe" />
        </svg>
      );

    case 'bed':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Wooden Headboard & Frame */}
          <rect x="3.5" y="9" width="4" height="17.5" rx="1" fill={WOOD_DARK} stroke={INK} strokeWidth="1.4" />
          <rect x="25.5" y="15.5" width="3.2" height="11" rx="0.8" fill={WOOD_DARK} stroke={INK} strokeWidth="1.4" />
          <rect x="5" y="20.5" width="22" height="3.8" rx="0.8" fill={WOOD_MID} stroke={INK} strokeWidth="1.4" />
          {/* White Mattress */}
          <rect x="7.5" y="15.5" width="18" height="5.5" rx="1" fill="#f1f5f9" stroke={INK} strokeWidth="1.3" />
          {/* Fluffy Pillow */}
          <rect x="8.2" y="12" width="6.5" height="4.2" rx="1.6" fill="#fef3c7" stroke={INK} strokeWidth="1.2" />
          {/* Cozy Crimson/Amber Quilt Blanket */}
          <path d="M13.5 15.2 H25.5 C26.2 15.2 26.8 15.8 26.8 16.5 V21 H13.5 Z" fill="#dc2626" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <rect x="13.5" y="15.2" width="3" height="5.8" fill="#fca5a5" stroke={INK} strokeWidth="1" />
        </svg>
      );

    case 'lamp_post':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Warm Glow Halo */}
          <circle cx="21.5" cy="13.5" r="6.2" fill="#facc15" opacity="0.25" />
          {/* Stone Footing */}
          <polygon points="7.5,28.5 15.5,28.5 14,24.5 9,24.5" fill={STONE_MID} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Timber Post & Overhang Bracket */}
          <rect x="10" y="5" width="3" height="20" rx="0.8" fill={WOOD_MID} stroke={INK} strokeWidth="1.4" />
          <path d="M12 6.5 H22.5 L21.5 9 H12 Z" fill={WOOD_DARK} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M13 11.5 L17 7.5" stroke={WOOD_DARK} strokeWidth="2" strokeLinecap="round" />
          {/* Hanging Glass Lantern */}
          <line x1="21.5" y1="8.5" x2="21.5" y2="10.5" stroke={INK} strokeWidth="1.4" />
          <polygon points="18.5,11 24.5,11 23.5,17.5 19.5,17.5" fill="#fde047" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="20,12 23,12 22.5,16.5 20.5,16.5" fill="#fef9c3" />
          <polygon points="17.8,11 21.5,8.8 25.2,11" fill="#334155" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
  }
}
