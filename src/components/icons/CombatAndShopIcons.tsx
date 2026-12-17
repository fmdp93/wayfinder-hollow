import { PetId, SkillId, TomeKey } from '../../game/types';

const INK = '#0f172a';

export function DetailedSkillIcon({
  skillId,
  className = 'h-6 w-6',
}: {
  skillId: SkillId;
  className?: string;
}) {
  switch (skillId) {
    case 'fireball':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Outer Flame Envelope */}
          <path
            d="M16 3 C18.5 7 23.5 9.2 25 14.8 C26.6 20.6 22.8 28 16 28 C9.2 28 5.4 21 7 15 C8 11.4 10.6 9.6 11.8 7.5 C12.4 9.5 13.8 10.5 14.5 10.8 C13.8 8 14.5 5 16 3 Z"
            fill="#ef4444"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Inner Orange Flame */}
          <path
            d="M16 8.5 C19.8 12.2 22 15.8 21.5 20 C21 23.8 18.8 26 16 26 C13.2 26 10.8 23.6 10.5 19.6 C10.2 16 12.6 12.2 16 8.5 Z"
            fill="#f97316"
          />
          {/* Molten Yellow Core */}
          <circle cx="16" cy="20.2" r="4.2" fill="#fde047" />
          <circle cx="15.2" cy="19.2" r="1.8" fill="#fefce8" />
          {/* Trailing Embers */}
          <circle cx="8" cy="7.5" r="1.3" fill="#fb923c" stroke={INK} strokeWidth="0.8" />
          <circle cx="24.5" cy="7" r="1.1" fill="#fde047" stroke={INK} strokeWidth="0.8" />
        </svg>
      );

    case 'ivory_arrow':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Speed Streak Lines */}
          <path d="M4 22 L10 16 M7 26 L13 20" stroke="#fde047" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
          {/* Arrow Shaft */}
          <path
            d="M6.5 25.5 L23 9 L24.8 10.8 L8.3 27.3 Z"
            fill="#fef3c7"
            stroke={INK}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Golden Fletching Feathers */}
          <polygon
            points="5,27 4.2,21.5 8.5,23.5 10.5,27.8"
            fill="#f59e0b"
            stroke={INK}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <polygon
            points="6.2,25.8 7.5,22.5 11.2,24.8"
            fill="#fde047"
          />
          {/* Broadhead Ivory-Gold Spear Tip */}
          <polygon
            points="27.8,4.2 25.2,14.5 21.8,11.2 17.5,6.8"
            fill="#fef9c3"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <polygon
            points="27.8,4.2 21.8,11.2 25.2,14.5"
            fill="#f59e0b"
          />
          <circle cx="20.6" cy="11.4" r="1.4" fill="#fbbf24" stroke={INK} strokeWidth="1" />
        </svg>
      );

    case 'wooden_shuriken':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* 4-Bladed Hardwood Throwing Star */}
          <path
            d="M16 2.5 L19.6 11.2 L29.5 16 L20.8 19.6 L16 29.5 L12.4 20.8 L2.5 16 L11.2 12.4 Z"
            fill="#854d27"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Razor Emerald-Infused Blade Edges */}
          <polygon points="16,3.2 19,11.2 16,13.2" fill="#4ade80" />
          <polygon points="28.8,16 20.8,19 18.8,16" fill="#4ade80" />
          <polygon points="16,28.8 13,20.8 16,18.8" fill="#4ade80" />
          <polygon points="3.2,16 11.2,13 13.2,16" fill="#4ade80" />
          {/* Inner Carved Bevel */}
          <circle cx="16" cy="16" r="4.5" fill="#c2854c" stroke={INK} strokeWidth="1.4" />
          {/* Center Brass Ring */}
          <circle cx="16" cy="16" r="2" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.1" />
        </svg>
      );

    case 'meteor':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Blazing Tail Plume */}
          <path
            d="M10 14 L22 3.2 L19.5 9.8 L28 6.5 L20.5 15 L27.5 16.5 L18 20 Z"
            fill="#f97316"
            stroke={INK}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M12.5 14 L21 6.5 L18.5 12 L24.5 9.5 L17.5 16.5 Z" fill="#fde047" />
          {/* Jagged Molten Meteor Boulder */}
          <polygon
            points="6.5,16 13,12.2 19.5,15.5 21.2,22.2 16,27.8 8.8,27.2 4.5,21.8"
            fill="#573123"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Magma Fissure Cracks */}
          <path
            d="M9.5 17.5 L13.5 20.5 L18.5 18.5 M13.5 20.5 L12.5 25.5"
            fill="none"
            stroke="#fb923c"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 17.5 L13.5 20.5 L18.5 18.5"
            fill="none"
            stroke="#fef08a"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          {/* Rock Highlight Facet */}
          <polygon points="7.5,16.5 13,13.2 16.5,15.5 11.5,18" fill="#8b5a3c" opacity="0.8" />
        </svg>
      );
  }
}

export function DetailedTomeIcon({
  tomeKey,
  className = 'h-6 w-6',
}: {
  tomeKey: TomeKey;
  className?: string;
}) {
  const coverMap: Record<TomeKey, { cover: string; spine: string; pages: string; trim: string }> = {
    lifesteal: { cover: '#b91c1c', spine: '#7f1d1d', pages: '#fef3c7', trim: '#fbbf24' },
    attack_speed: { cover: '#0284c7', spine: '#075985', pages: '#e0f2fe', trim: '#7dd3fc' },
    crit_chance: { cover: '#d97706', spine: '#92400e', pages: '#fef9c3', trim: '#fde047' },
    damage: { cover: '#991b1b', spine: '#450a0a', pages: '#fee2e2', trim: '#f59e0b' },
    exp: { cover: '#059669', spine: '#064e3b', pages: '#d1fae5', trim: '#fde047' },
  };
  const c = coverMap[tomeKey];

  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {/* Pages Bottom Edge */}
      <path d="M6.5 24.5 H25.5 V27.2 H7.5 C6.2 27.2 5.5 26 6.5 24.5 Z" fill={c.pages} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      {/* Book Cover */}
      <rect x="6" y="4.5" width="20" height="21" rx="2" fill={c.cover} stroke={INK} strokeWidth="1.5" />
      {/* Spine */}
      <rect x="5.5" y="4.5" width="4.8" height="22.8" rx="1.2" fill={c.spine} stroke={INK} strokeWidth="1.4" />
      {/* Brass Corner Guards */}
      <path d="M22 4.8 H25.5 V8.3 Z" fill={c.trim} stroke={INK} strokeWidth="0.9" />
      <path d="M22 25.2 H25.5 V21.7 Z" fill={c.trim} stroke={INK} strokeWidth="0.9" />
      {/* Cover Emblem */}
      {tomeKey === 'lifesteal' && (
        <path
          d="M18 19.5 C18 19.5 13 16 13 12.8 C13 11 14.4 9.8 16 9.8 C17 9.8 17.7 10.4 18 11 C18.3 10.4 19 9.8 20 9.8 C21.6 9.8 23 11 23 12.8 C23 16 18 19.5 18 19.5 Z"
          fill="#fda4af"
          stroke={INK}
          strokeWidth="1.1"
        />
      )}
      {tomeKey === 'attack_speed' && (
        <polygon
          points="19,8.5 13.5,15.5 17.2,15.5 15.5,21.5 22,14 18,14"
          fill="#fef08a"
          stroke={INK}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      )}
      {tomeKey === 'crit_chance' && (
        <g>
          <circle cx="18" cy="15" r="4.2" fill="none" stroke="#fef08a" strokeWidth="1.5" />
          <path d="M18 9 V12 M18 18 V21 M12 15 H15 M21 15 H24" stroke="#fef08a" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="18" cy="15" r="1.4" fill="#ef4444" />
        </g>
      )}
      {tomeKey === 'damage' && (
        <g>
          <path d="M13.5 19.5 L22 10.5 M22.5 19.5 L14 10.5" stroke="#e2e8f0" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M13 17.5 L15.5 20 M23 17.5 L20.5 20" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {tomeKey === 'exp' && (
        <polygon
          points="18,9.2 19.6,12.8 23.5,13.2 20.5,15.8 21.4,19.6 18,17.6 14.6,19.6 15.5,15.8 12.5,13.2 16.4,12.8"
          fill="#fde047"
          stroke={INK}
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function DetailedPetIcon({
  petId,
  className = 'h-6 w-6',
}: {
  petId: PetId;
  className?: string;
}) {
  switch (petId) {
    case 'tiger':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Ears */}
          <circle cx="7.5" cy="9" r="4" fill="#f97316" stroke={INK} strokeWidth="1.4" />
          <circle cx="24.5" cy="9" r="4" fill="#f97316" stroke={INK} strokeWidth="1.4" />
          <circle cx="7.5" cy="9" r="1.8" fill="#fed7aa" />
          <circle cx="24.5" cy="9" r="1.8" fill="#fed7aa" />
          {/* Head */}
          <ellipse cx="16" cy="17.5" rx="11" ry="9.5" fill="#fb923c" stroke={INK} strokeWidth="1.5" />
          {/* Forehead & Cheek Stripes */}
          <path d="M16 8.2 V12.5 M13 9 L14 12 M19 9 L18 12 M5.5 16 H9 M26.5 16 H23 M6 19.5 H9.2 M26 19.5 H22.8" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
          {/* Muzzle */}
          <ellipse cx="16" cy="21" rx="5.5" ry="4" fill="#fff7ed" />
          {/* Eyes & Nose */}
          <circle cx="11.5" cy="15.8" r="1.6" fill="#0f172a" />
          <circle cx="20.5" cy="15.8" r="1.6" fill="#0f172a" />
          <circle cx="11" cy="15.2" r="0.6" fill="#ffffff" />
          <circle cx="20" cy="15.2" r="0.6" fill="#ffffff" />
          <polygon points="14.2,19 17.8,19 16,21.2" fill="#f43f5e" stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M14 22.4 Q16 23.8 18 22.4" fill="none" stroke={INK} strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );

    case 'dog':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Floppy Ears */}
          <ellipse cx="6.5" cy="15.5" rx="3.4" ry="7" transform="rotate(14 6.5 15.5)" fill="#92400e" stroke={INK} strokeWidth="1.4" />
          <ellipse cx="25.5" cy="15.5" rx="3.4" ry="7" transform="rotate(-14 25.5 15.5)" fill="#92400e" stroke={INK} strokeWidth="1.4" />
          {/* Head */}
          <ellipse cx="16" cy="16.8" rx="9.8" ry="9" fill="#d97706" stroke={INK} strokeWidth="1.5" />
          {/* Snout Patch */}
          <ellipse cx="16" cy="20.2" rx="5.6" ry="4.4" fill="#fef3c7" />
          {/* Eyes & Nose */}
          <circle cx="11.8" cy="14.8" r="1.6" fill="#0f172a" />
          <circle cx="20.2" cy="14.8" r="1.6" fill="#0f172a" />
          <circle cx="11.3" cy="14.2" r="0.6" fill="#ffffff" />
          <circle cx="19.7" cy="14.2" r="0.6" fill="#ffffff" />
          <ellipse cx="16" cy="18.6" rx="2.4" ry="1.6" fill="#1e293b" />
          {/* Happy Tongue */}
          <path d="M14.5 21.8 V24.2 C14.5 25.2 17.5 25.2 17.5 24.2 V21.8 Z" fill="#fb7185" stroke={INK} strokeWidth="1" />
        </svg>
      );

    case 'cat':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Pointy Ears */}
          <polygon points="6.5,14 7,4.5 13.5,10" fill="#a78bfa" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="25.5,14 25,4.5 18.5,10" fill="#a78bfa" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="8,12 8.2,7 12,10.2" fill="#fbcfe8" />
          <polygon points="24,12 23.8,7 20,10.2" fill="#fbcfe8" />
          {/* Head */}
          <ellipse cx="16" cy="18" rx="10.2" ry="8.8" fill="#c4b5fd" stroke={INK} strokeWidth="1.5" />
          {/* Emerald Eyes */}
          <ellipse cx="11.5" cy="17" rx="1.7" ry="2.1" fill="#10b981" stroke={INK} strokeWidth="0.9" />
          <ellipse cx="20.5" cy="17" rx="1.7" ry="2.1" fill="#10b981" stroke={INK} strokeWidth="0.9" />
          <rect x="11.1" y="15.8" width="0.8" height="2.4" rx="0.4" fill={INK} />
          <rect x="20.1" y="15.8" width="0.8" height="2.4" rx="0.4" fill={INK} />
          {/* Pink Nose & Whiskers */}
          <polygon points="14.6,20 17.4,20 16,21.6" fill="#f472b6" />
          <path d="M4.5 18.5 L9.5 19 M4.5 21.5 L9.5 21 M27.5 18.5 L22.5 19 M27.5 21.5 L22.5 21" stroke={INK} strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );

    case 'bat':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Spread Dusk Wings */}
          <path
            d="M11 16 C7 10 3.5 11.5 2.5 15.5 C4.5 16 5.5 17.5 5 19.5 C7 18.5 8.5 19.2 9.5 21 Z"
            fill="#6d28d9"
            stroke={INK}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M21 16 C25 10 28.5 11.5 29.5 15.5 C27.5 16 26.5 17.5 27 19.5 C25 18.5 23.5 19.2 22.5 21 Z"
            fill="#6d28d9"
            stroke={INK}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Bat Ears */}
          <polygon points="10.5,13 10.5,6.5 14.5,11" fill="#7c3aed" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="21.5,13 21.5,6.5 17.5,11" fill="#7c3aed" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          {/* Cute Round Bat Head */}
          <circle cx="16" cy="17.5" r="7" fill="#8b5cf6" stroke={INK} strokeWidth="1.5" />
          {/* Glowing Golden Eyes */}
          <circle cx="13.2" cy="16.5" r="1.5" fill="#fde047" stroke={INK} strokeWidth="0.8" />
          <circle cx="18.8" cy="16.5" r="1.5" fill="#fde047" stroke={INK} strokeWidth="0.8" />
          {/* Tiny White Fangs */}
          <polygon points="13.5,20.5 14.8,20.5 14.1,22.4" fill="#ffffff" />
          <polygon points="17.2,20.5 18.5,20.5 17.9,22.4" fill="#ffffff" />
        </svg>
      );

    case 'panda':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Round Black Ears */}
          <circle cx="7.5" cy="9" r="3.8" fill="#1e293b" stroke={INK} strokeWidth="1.4" />
          <circle cx="24.5" cy="9" r="3.8" fill="#1e293b" stroke={INK} strokeWidth="1.4" />
          {/* White Panda Face */}
          <ellipse cx="16" cy="17.5" rx="10.8" ry="9.2" fill="#f8fafc" stroke={INK} strokeWidth="1.5" />
          {/* Eye Patches */}
          <ellipse cx="11.2" cy="16" rx="3.2" ry="3.8" transform="rotate(-18 11.2 16)" fill="#1e293b" />
          <ellipse cx="20.8" cy="16" rx="3.2" ry="3.8" transform="rotate(18 20.8 16)" fill="#1e293b" />
          {/* Bright Eyes */}
          <circle cx="11.5" cy="15.8" r="1.1" fill="#ffffff" />
          <circle cx="20.5" cy="15.8" r="1.1" fill="#ffffff" />
          {/* Rosy Cheeks & Nose */}
          <ellipse cx="7.8" cy="20" rx="1.8" ry="1.1" fill="#fda4af" />
          <ellipse cx="24.2" cy="20" rx="1.8" ry="1.1" fill="#fda4af" />
          <ellipse cx="16" cy="19.6" rx="2" ry="1.3" fill="#1e293b" />
          <path d="M14 21.8 Q16 23.2 18 21.8" fill="none" stroke={INK} strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );
  }
}
