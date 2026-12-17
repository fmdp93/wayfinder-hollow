const INK = '#0f172a';

export function DetailedItemArtIcon({
  itemId,
  className = 'h-6 w-6',
}: {
  itemId: string;
  className?: string;
}) {
  switch (itemId) {
    // Supplies
    case 'supply_heal':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Cork & Bottle Neck */}
          <rect x="13" y="3.5" width="6" height="3.8" rx="1" fill="#b45309" stroke={INK} strokeWidth="1.3" />
          <rect x="12" y="6.8" width="8" height="3.4" rx="1" fill="#cbd5e1" stroke={INK} strokeWidth="1.3" />
          {/* Potion Glass Flask */}
          <path
            d="M12.5 10 H19.5 L25.2 18.5 C26.6 20.6 26.2 27 21.8 28 H10.2 C5.8 27 5.4 20.6 6.8 18.5 Z"
            fill="#e2e8f0"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Glowing Ruby Liquid */}
          <path
            d="M8.6 17.5 H23.4 L24.6 19.4 C25.4 21.2 24.8 26 21.4 26.8 H10.6 C7.2 26 6.6 21.2 7.4 19.4 Z"
            fill="#ef4444"
          />
          <ellipse cx="16" cy="17.5" rx="7.2" ry="1.5" fill="#fca5a5" />
          {/* White Healing Cross & Glass Shine */}
          <path d="M16 19.8 V24.6 M13.6 22.2 H18.4" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <path d="M9.8 19.5 L11.5 14" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
        </svg>
      );

    // Resources & Ores
    case 'stone':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Secondary Small Pebble */}
          <polygon points="4.5,24 7.5,18.5 13,19.5 14.5,25.5 8,27" fill="#64748b" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Main Faceted Boulder */}
          <polygon points="9.5,25.5 8.5,15.5 14.5,7.5 23.5,8.5 27.5,16.5 25.5,25.5 16.5,27.2" fill="#94a3b8" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Shaded Facets */}
          <polygon points="16.5,27.2 18.5,17 27.5,16.5 25.5,25.5" fill="#475569" />
          <polygon points="14.5,7.5 23.5,8.5 18.5,17 11.5,14.5" fill="#cbd5e1" />
          {/* Crisp Mineral Crack */}
          <path d="M14 14 L18.5 17 L17 22" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 10.5 L20.5 10" stroke="#f1f5f9" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case 'wood_log':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Side Branch Knot */}
          <path d="M14 10 L17.5 5.5 L20.5 7 L18 11.5" fill="#7c4a21" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          {/* Bark Cylinder Body */}
          <path
            d="M4.5 19.5 L18 9 C21 7 26.5 9.5 27.5 13.5 C28.2 16.2 27 18.5 25 20 L11.5 28.5 Z"
            fill="#8b5122"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Bark Ridges */}
          <path d="M13 14.5 L21.5 9.5 M15.5 19.5 L24 14.2 M14 23.5 L23 18" stroke="#4a260a" strokeWidth="1.3" strokeLinecap="round" />
          {/* Cut Log Cross-Section with Tree Rings */}
          <ellipse cx="9.2" cy="23.4" rx="5.2" ry="4.6" transform="rotate(-24 9.2 23.4)" fill="#f3d29c" stroke={INK} strokeWidth="1.5" />
          <ellipse cx="9.2" cy="23.4" rx="3.1" ry="2.7" transform="rotate(-24 9.2 23.4)" fill="none" stroke="#b4753d" strokeWidth="1.1" />
          <circle cx="9.2" cy="23.4" r="1.1" fill="#8b5122" />
        </svg>
      );

    case 'bronze_ore':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Dark Rock Matrix */}
          <polygon points="5,22 7.5,11 16,5.5 25.5,10 27.5,20.5 20.5,27 9.5,26.5" fill="#475569" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="16,5.5 25.5,10 21.5,17.5 14,13.5" fill="#64748b" />
          {/* Gleaming Copper-Bronze Nuggets */}
          <polygon points="9.5,16 14.5,12.5 17.5,16.5 13,20.5" fill="#d97706" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="18.5,13 24,11.5 24.5,17 19.5,18" fill="#f59e0b" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="14,22 20.5,19.5 22,24.5 15,25.5" fill="#b45309" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          {/* Metallic Highlights */}
          <path d="M11 15 L14.5 14 M20 13.5 L22.8 13" stroke="#fef3c7" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'iron_ore':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Charcoal Basalt Rock */}
          <polygon points="4.5,21.5 8,10.5 16.5,5.5 25.5,10.5 27.5,21.5 20,27 9,26.5" fill="#334155" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Shiny Steel-Iron Crystal Veins */}
          <polygon points="9,16.5 14.5,11.5 18.5,15.5 13.5,20.5" fill="#cbd5e1" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="18,12 24.5,11.5 24,18.5 18.5,17.5" fill="#94a3b8" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="13.5,21.5 20.5,19.5 22,25 14,25.5" fill="#e2e8f0" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M11 15.5 L14.5 13 M15.5 23 L19.5 21.5" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'gold_ore':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Warm Quartz Matrix */}
          <polygon points="5,22 8,11 16,5.5 25.5,10 27.5,21 20,27 9.5,26.5" fill="#645542" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Lustrous Gold Nuggets */}
          <polygon points="9,16.5 15,11.5 18.5,16 13,20.5" fill="#eab308" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="18.5,12 24.5,11 25,17.5 19.5,18" fill="#facc15" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="13.5,21.5 20.5,19.5 22,25 14.5,25.5" fill="#fde047" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          {/* Sparkle Stars */}
          <path d="M12 14 L15.5 13 M21 13.5 L23.5 13" stroke="#fefce8" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="8" cy="7.5" r="1.2" fill="#fef08a" />
          <circle cx="25.5" cy="7" r="1.1" fill="#fef08a" />
        </svg>
      );

    case 'diamond_gem':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Classic Cut Gem */}
          <polygon points="9,6.5 23,6.5 28.5,13.5 16,27.5 3.5,13.5" fill="#0ea5e9" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Facets */}
          <polygon points="9,6.5 23,6.5 20,13.5 12,13.5" fill="#7dd3fc" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
          <polygon points="3.5,13.5 12,13.5 16,27.5" fill="#38bdf8" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
          <polygon points="28.5,13.5 20,13.5 16,27.5" fill="#0284c7" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
          <polygon points="12,13.5 20,13.5 16,27.5" fill="#bae6fd" opacity="0.7" />
          {/* Bright Gleam */}
          <path d="M12.5 9.5 H18.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="26" cy="6.5" r="1.3" fill="#e0f2fe" />
        </svg>
      );

    case 'platinum_ore':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Starlit Indigo-Slate Matrix */}
          <polygon points="5,22 8,10.5 16,5 25.5,10 27.5,21 20,27 9.5,26.5" fill="#312e81" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Platinum Crystals */}
          <polygon points="10,16 15,10 19,15 14,20" fill="#e0e7ff" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="18.5,11 24.5,11 24,18 19,17.5" fill="#c7d2fe" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="14,21.5 21,19.5 22,25 14.5,25.5" fill="#a5b4fc" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M12.5 14 L15.5 12" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="7" cy="7" r="1.2" fill="#e0e7ff" />
        </svg>
      );

    case 'wild_herb':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Stems */}
          <path d="M16 26.5 C16 20 15.5 14 16 8" fill="none" stroke="#15803d" strokeWidth="2.4" strokeLinecap="round" />
          {/* Left Broad Leaf */}
          <path d="M15.5 20.5 C9 20.5 5 16.5 5.5 12 C9.5 11.5 14 14.5 15.5 20.5 Z" fill="#22c55e" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Right Broad Leaf */}
          <path d="M16.5 19 C23 19 27 15 26.5 10.5 C22.5 10 18 13 16.5 19 Z" fill="#16a34a" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Top Sprout Leaf */}
          <path d="M16 14.5 C12.5 10 13 5 16 3.5 C19 5 19.5 10 16 14.5 Z" fill="#4ade80" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Twine Tie & Dewdrop */}
          <rect x="13.5" y="21.5" width="5" height="2.4" rx="0.8" fill="#d97706" stroke={INK} strokeWidth="1" />
          <circle cx="10" cy="15" r="1.1" fill="#dcfce7" />
        </svg>
      );

    case 'jump_feather':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Wind Swirl */}
          <path d="M5 12 C7.5 8.5 12 8.5 14 10.5" fill="none" stroke="#a7f3d0" strokeWidth="1.4" strokeLinecap="round" />
          {/* Feather Plume */}
          <path
            d="M7 26.5 C8.5 17 15 8.5 26.5 4.5 C25 13 20.5 20.5 12 24.5 L8.5 23.5 Z"
            fill="#10b981"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M11 22 C13.5 15.5 18.5 9.5 25.5 5.5 C21 12.5 16.5 18.5 11 22 Z" fill="#6ee7b7" />
          {/* Quill Shaft */}
          <path d="M5.5 27.5 L24.5 6.5" stroke="#ecfdf5" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    // Monster Trophies
    case 'echo_wing':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path
            d="M4.5 11.5 C9.5 6 19 6 27.5 11 C25 15.5 26 20 27 23.5 C22.5 20.5 19.5 21.5 17.5 25 C14.5 21 10.5 21.5 8 24.5 C7 19.5 5.5 15.5 4.5 11.5 Z"
            fill="#7c3aed"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Wing Bone Struts */}
          <path d="M6 11 L17 11.5 L26 11.5 M13 11.5 L9 22 M17.5 11.5 L17.5 23.5 M21.5 11.5 L25 22" fill="none" stroke="#c4b5fd" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="5.5" cy="11" r="1.5" fill="#e9d5ff" stroke={INK} strokeWidth="1" />
        </svg>
      );

    case 'loam_silk':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Silk Cocoon / Spool */}
          <ellipse cx="16" cy="16" rx="10" ry="7.5" transform="rotate(-28 16 16)" fill="#ca8a04" stroke={INK} strokeWidth="1.5" />
          <path d="M9.5 15 C13 11.5 19 11.5 22.5 15 M8.5 18.5 C13 15 19 15 23.5 18.5 M11 21.5 C14.5 19 18.5 19 21.5 21" fill="none" stroke="#fef08a" strokeWidth="1.4" strokeLinecap="round" />
          {/* Trailing Golden Thread */}
          <path d="M23.5 19.5 C27 21 27.5 25.5 23.5 26.5 C20 27.5 18 25.5 15.5 26.5" fill="none" stroke="#fde047" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'glow_spore_cap':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Mushroom Stem */}
          <path d="M12.5 17.5 H19.5 L20.8 27 C20.8 28.2 11.2 28.2 11.2 27 Z" fill="#e2e8f0" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Glowing Cyan Cap */}
          <path d="M4.5 17.5 C4.5 9.2 9.5 5 16 5 C22.5 5 27.5 9.2 27.5 17.5 C22.5 19 9.5 19 4.5 17.5 Z" fill="#06b6d4" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Bioluminescent Spots */}
          <circle cx="11" cy="11.5" r="2.1" fill="#cffafe" />
          <circle cx="19.5" cy="9.5" r="1.7" fill="#cffafe" />
          <circle cx="22.5" cy="14.5" r="1.4" fill="#a5f3fc" />
          <circle cx="15" cy="14.5" r="1.2" fill="#e0f2fe" />
        </svg>
      );

    case 'hound_fang':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Curved Ivory Canine Fang */}
          <path
            d="M11 6.5 L20.5 7 C22 14.5 18 22.5 9 27.5 C11.5 21 12 14 11 6.5 Z"
            fill="#fef3c7"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M16.5 8.5 C17.5 14 15.5 19.5 11.5 24" fill="none" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" />
          {/* Crimson Leather Trophy Wrap */}
          <rect x="10.2" y="5.5" width="11" height="4.4" rx="1.2" fill="#dc2626" stroke={INK} strokeWidth="1.3" />
          <line x1="12" y1="7.7" x2="19.5" y2="7.7" stroke="#fbbf24" strokeWidth="1.2" />
        </svg>
      );

    case 'velvet_whisker':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Graceful Pink-Pearl Whisker Strands */}
          <path d="M7 23 C12 14 18 9 26 7" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M7 23 C12 14 18 9 26 7" fill="none" stroke="#fbcfe8" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M8.5 24.5 C14.5 17.5 20.5 14.5 27.5 14" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M8.5 24.5 C14.5 17.5 20.5 14.5 27.5 14" fill="none" stroke="#f472b6" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M10 26 C16.5 21.5 22 20.5 27 21.5" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M10 26 C16.5 21.5 22 20.5 27 21.5" fill="none" stroke="#fce7f3" strokeWidth="1.5" strokeLinecap="round" />
          {/* Crimson Binding Clasp */}
          <circle cx="8.5" cy="24" r="3" fill="#ec4899" stroke={INK} strokeWidth="1.3" />
        </svg>
      );

    case 'gale_plume':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path
            d="M6.5 26 C7 16 14 7.5 26 5 C24.5 14 19 21 10.5 24.5 Z"
            fill="#38bdf8"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M11 21.5 C14 14.5 19 9 25 6 C21 12.5 16.5 18 11 21.5 Z" fill="#bae6fd" />
          <path d="M5 27.5 L24 6.5" stroke="#fde047" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'canopy_charm':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Vine Cord */}
          <path d="M11 9 C11 4.5 21 4.5 21 9" fill="none" stroke="#15803d" strokeWidth="2.4" strokeLinecap="round" />
          {/* Carved Wooden Medallion */}
          <circle cx="16" cy="18.5" r="9.2" fill="#8b5122" stroke={INK} strokeWidth="1.5" />
          <circle cx="16" cy="18.5" r="6.8" fill="#a46431" stroke={INK} strokeWidth="1" />
          {/* Glowing Leaf Rune */}
          <path d="M16 13.5 C19.5 15.5 20.5 19.5 16 23.5 C11.5 19.5 12.5 15.5 16 13.5 Z" fill="#4ade80" stroke={INK} strokeWidth="1.1" />
        </svg>
      );

    case 'ember_tail':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Fluffy Fiery Fox Tail */}
          <path
            d="M6.5 25 C4.5 19 8.5 11.5 17 8 C22.5 5.8 27 8.5 27 13.5 C27 20 20.5 26.5 12 26.8 Z"
            fill="#ef4444"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M17.5 8 C22.5 6.2 26.8 8.8 26.8 13.5 C26.8 16.5 24.5 19.5 21.5 21.8 C22 18 20.5 14 17.5 8 Z"
            fill="#fef08a"
          />
          <path d="M9.5 23 C12 18 16 14 21 12" fill="none" stroke="#fb923c" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'silver_pelt':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Thick Folded Wolf Pelt */}
          <path
            d="M5 10 L11 7 L16 9 L21 7 L27 10 L25 23 L19 26 L16 24 L13 26 L7 23 Z"
            fill="#94a3b8"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M8 12 L16 14.5 L24 12 L23 20 L16 22 L9 20 Z" fill="#e2e8f0" />
          <path d="M12 15 L14 18 M18 15 L20 18 M15.5 13.5 L16.5 17.5" stroke="#475569" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case 'timber_claw':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Paw Base */}
          <rect x="6" y="7" width="20" height="7" rx="3" fill="#8b5122" stroke={INK} strokeWidth="1.4" />
          {/* 3 Heavy Curved Claws */}
          <path d="M8 13.5 L11.5 13.5 C12 19 10.5 24 6.5 27 C8 22.5 8.5 18 8 13.5 Z" fill="#fef3c7" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M14.2 13.5 L18 13.5 C18.5 20 17 25.5 13 28.5 C14.5 23.5 15 18.5 14.2 13.5 Z" fill="#fef3c7" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M20.5 13.5 L24 13.5 C24.5 19 23 24 19 27 C20.5 22.5 21 18 20.5 13.5 Z" fill="#fef3c7" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );

    case 'venom_fang':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Curved Jade Viper Fang */}
          <path
            d="M12.5 5.5 L21 6.5 C22 14.5 17.5 21.5 10.5 25 C12.5 19 13 12.5 12.5 5.5 Z"
            fill="#e2e8f0"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M12.5 14 C16.5 14.5 18.5 17.5 10.5 25 C12.5 20.5 13 17 12.5 14 Z" fill="#84cc16" />
          {/* Dripping Venom Drop */}
          <path d="M10.5 25.8 C8.6 28 8.8 30 10.5 30 C12.2 30 12.4 28 10.5 25.8 Z" fill="#a3e635" stroke={INK} strokeWidth="1.1" />
        </svg>
      );

    case 'marsh_scale':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M6 12 C6 6.5 26 6.5 26 12 C26 21 20 27 16 28 C12 27 6 21 6 12 Z" fill="#0d9488" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M9.5 13.5 C12 10.5 20 10.5 22.5 13.5 C21 19 18 23.5 16 24.5 C14 23.5 11 19 9.5 13.5 Z" fill="#2dd4bf" stroke={INK} strokeWidth="1.1" />
          <path d="M16 9 V24" stroke="#99f6e4" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'apex_tooth':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Serrated Crown Tooth */}
          <path
            d="M11 8 H21 L23.5 14 L20.5 16.5 L21.5 20 L16 28 L10.5 20 L11.5 16.5 L8.5 14 Z"
            fill="#fef3c7"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="10" y="5" width="12" height="4.2" rx="1" fill="#10b981" stroke={INK} strokeWidth="1.3" />
          <path d="M16 11 V25" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    // Boss Trophies
    case 'crown_antler':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Golden Stag Antlers */}
          <path
            d="M13 24 C8 21 5 15 6 7 C7.5 10 9.5 11 11 10 C10 13 11 16 14 18"
            fill="none"
            stroke={INK}
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13 24 C8 21 5 15 6 7 C7.5 10 9.5 11 11 10 C10 13 11 16 14 18"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19 24 C24 21 27 15 26 7 C24.5 10 22.5 11 21 10 C22 13 21 16 18 18"
            fill="none"
            stroke={INK}
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19 24 C24 21 27 15 26 7 C24.5 10 22.5 11 21 10 C22 13 21 16 18 18"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Sun Crown Jewel */}
          <polygon points="16,13 20.5,20 16,27 11.5,20" fill="#fde047" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="16" cy="20" r="2.2" fill="#ffffff" />
        </svg>
      );

    case 'elder_heartwood':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Gnarled Heartwood Shield Core */}
          <path
            d="M16 4 C22 6 26.5 11 25.5 18.5 C24.5 24 20.5 27.5 16 28.5 C11.5 27.5 7.5 24 6.5 18.5 C5.5 11 10 6 16 4 Z"
            fill="#6d3e18"
            stroke={INK}
            strokeWidth="1.5"
          />
          {/* Living Emerald Sap Core */}
          <polygon points="16,9.5 20.5,16 16,23 11.5,16" fill="#22c55e" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="16,9.5 16,23 11.5,16" fill="#86efac" />
          <path d="M9 12 L12.5 15 M23 12 L19.5 15" stroke="#4ade80" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'runic_core':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Outer Rotating Arcane Ring */}
          <circle cx="16" cy="16" r="11.5" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="4 2.5" />
          {/* Monolith Octahedron Core */}
          <polygon points="16,3.5 26,16 16,28.5 6,16" fill="#0284c7" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="16,3.5 16,28.5 6,16" fill="#38bdf8" />
          {/* Glowing Arcane Core Eye */}
          <polygon points="16,10.5 20,16 16,21.5 12,16" fill="#e0f2fe" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="1.8" fill="#ffffff" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <polygon points="16,4 26,16 16,28 6,16" fill="#f59e0b" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="16,4 16,28 6,16" fill="#fde047" />
        </svg>
      );
  }
}
