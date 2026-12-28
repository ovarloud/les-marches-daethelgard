import type { GoodId, SpecialtyId, TribeKind, UnitType } from './types';

function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const urlCache = new Map<string, string>();
const imgCache = new Map<string, HTMLImageElement>();

function getOrCacheUrl(key: string, builder: () => string): string {
  const hit = urlCache.get(key);
  if (hit) return hit;
  const u = encodeSvg(builder());
  urlCache.set(key, u);
  return u;
}

function getOrCacheImage(key: string, urlBuilder: () => string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = imgCache.get(key);
  if (!img) {
    img = new Image();
    img.src = urlBuilder();
    imgCache.set(key, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

// -----------------------------------------------------------------------------
// 12 Illustrated Characters & Ships (256x256 stylized painted vector figurines)
// -----------------------------------------------------------------------------
export function getUnitSpriteSvg(type: UnitType, primary: string, accent: string): string {
  const id = `u_${type}_${primary.replace('#', '')}_${accent.replace('#', '')}`;
  const isShip = ['caravel', 'merchant_ship', 'galleon', 'royal_frigate'].includes(type);

  if (isShip) {
    const sailCol = type === 'royal_frigate' ? '#e8c4c4' : '#fbf1db';
    const hullDark = type === 'royal_frigate' ? '#3d1c1d' : '#4a2c14';
    const hullLight = type === 'royal_frigate' ? '#632c2d' : '#7b4c24';
    const extraMast = type === 'merchant_ship' || type === 'galleon' || type === 'royal_frigate';
    const thirdMast = type === 'galleon';
    const cannons = type === 'galleon' || type === 'royal_frigate';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <defs>
        <linearGradient id="hull_${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${hullLight}"/>
          <stop offset="100%" stop-color="${hullDark}"/>
        </linearGradient>
        <linearGradient id="sail_${id}" x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0%" stop-color="#fff8e8"/>
          <stop offset="65%" stop-color="${sailCol}"/>
          <stop offset="100%" stop-color="#cbb48a"/>
        </linearGradient>
        <filter id="sh_${id}" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0b0804" flood-opacity="0.45"/>
        </filter>
      </defs>
      <g filter="url(#sh_${id})">
        <!-- Water wake -->
        <ellipse cx="64" cy="99" rx="46" ry="9" fill="#0d2638" opacity="0.45"/>
        <path d="M22 96 Q44 103 64 98 Q86 103 106 96" stroke="#dff4ff" stroke-width="2.2" fill="none" opacity="0.72" stroke-linecap="round"/>

        <!-- Stern castle -->
        <path d="M18 76 L26 60 L44 60 L44 82 Z" fill="${hullLight}" stroke="#261408" stroke-width="2"/>
        <path d="M24 66 H40" stroke="${accent}" stroke-width="2"/>
        <circle cx="32" cy="72" r="2.2" fill="#ffe08a"/>

        <!-- Masts -->
        <rect x="61" y="16" width="4.5" height="68" rx="2" fill="#3b2310"/>
        ${extraMast ? `<rect x="86" y="28" width="4" height="54" rx="2" fill="#3b2310"/>` : ''}
        ${thirdMast ? `<rect x="38" y="30" width="4" height="44" rx="2" fill="#3b2310"/>` : ''}

        <!-- Rigging lines -->
        <path d="M63 22 L106 72 M63 26 L22 64" stroke="#5d3d20" stroke-width="1" opacity="0.65"/>

        <!-- Main Sail -->
        <path d="M64 24 Q94 42 84 66 Q64 70 46 65 Q56 44 64 24 Z" fill="url(#sail_${id})" stroke="#6b5231" stroke-width="1.6"/>
        <path d="M65 36 L75 46 L65 56 L58 46 Z" fill="${primary}" opacity="0.88"/>
        <circle cx="66" cy="46" r="2.4" fill="${accent}"/>

        <!-- Top sail -->
        <path d="M63 18 Q79 25 76 34 Q63 35 55 32 Q60 24 63 18 Z" fill="url(#sail_${id})" stroke="#6b5231" stroke-width="1.2"/>

        ${extraMast ? `<path d="M88 33 Q106 46 100 66 Q88 68 78 65 Q83 48 88 33 Z" fill="url(#sail_${id})" stroke="#6b5231" stroke-width="1.4"/>` : ''}
        ${thirdMast ? `<path d="M40 34 Q54 44 50 61 Q40 63 30 60 Q35 46 40 34 Z" fill="url(#sail_${id})" stroke="#6b5231" stroke-width="1.3"/>` : ''}

        <!-- Bowsprit -->
        <path d="M98 76 L118 64" stroke="#4a2c14" stroke-width="3.2" stroke-linecap="round"/>

        <!-- Main Hull -->
        <path d="M16 74 L104 72 Q108 82 96 93 Q62 100 28 93 Q16 86 16 74 Z" fill="url(#hull_${id})" stroke="#261408" stroke-width="2.2"/>
        <path d="M19 79 L102 77" stroke="${accent}" stroke-width="2.2"/>
        ${cannons ? `
          <rect x="40" y="83" width="5" height="4" rx="1" fill="#170f0a"/>
          <rect x="52" y="83" width="5" height="4" rx="1" fill="#170f0a"/>
          <rect x="64" y="83" width="5" height="4" rx="1" fill="#170f0a"/>
          <rect x="76" y="83" width="5" height="4" rx="1" fill="#170f0a"/>
          <rect x="88" y="82" width="5" height="4" rx="1" fill="#170f0a"/>
        ` : `
          <circle cx="52" cy="84" r="2.2" fill="#ffe296"/>
          <circle cx="68" cy="84" r="2.2" fill="#ffe296"/>
          <circle cx="84" cy="83" r="2.2" fill="#ffe296"/>
        `}

        <!-- Heraldic Pennant -->
        <path d="M63 16 L84 11 L78 16 L85 21 L63 22 Z" fill="${primary}" stroke="${accent}" stroke-width="1"/>
      </g>
    </svg>`;
  }

  if (type === 'wagon') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <defs>
        <linearGradient id="cov_${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fff8ea"/>
          <stop offset="100%" stop-color="#cbb48a"/>
        </linearGradient>
        <filter id="sh_${id}"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0b0804" flood-opacity="0.45"/></filter>
      </defs>
      <g filter="url(#sh_${id})">
        <ellipse cx="64" cy="100" rx="44" ry="8" fill="#140d07" opacity="0.42"/>
        <!-- Canopy -->
        <path d="M22 68 Q22 30 62 30 Q100 30 100 68 Z" fill="url(#cov_${id})" stroke="#6b5031" stroke-width="2.2"/>
        <path d="M40 33 Q40 68 40 68 M62 30 V68 M84 34 V68" stroke="#9e825a" stroke-width="1.6" fill="none"/>
        <!-- Heraldic drape -->
        <path d="M46 58 H78 L75 76 L62 81 L49 76 Z" fill="${primary}" stroke="${accent}" stroke-width="1.8"/>
        <!-- Wooden bed -->
        <rect x="18" y="68" width="88" height="16" rx="3" fill="#6f4320" stroke="#2f1a0a" stroke-width="2.2"/>
        <path d="M22 74 H102" stroke="${accent}" stroke-width="1.6"/>
        <!-- Wheels -->
        <circle cx="38" cy="88" r="15" fill="#4f2f16" stroke="#261408" stroke-width="3"/>
        <circle cx="38" cy="88" r="11" fill="none" stroke="${accent}" stroke-width="1.8"/>
        <path d="M38 74 V102 M24 88 H52" stroke="#8a5a2b" stroke-width="2.2"/>
        <circle cx="38" cy="88" r="3.5" fill="${accent}"/>
        <circle cx="88" cy="88" r="15" fill="#4f2f16" stroke="#261408" stroke-width="3"/>
        <circle cx="88" cy="88" r="11" fill="none" stroke="${accent}" stroke-width="1.8"/>
        <path d="M88 74 V102 M74 88 H102" stroke="#8a5a2b" stroke-width="2.2"/>
        <circle cx="88" cy="88" r="3.5" fill="${accent}"/>
        <!-- Harness pole -->
        <path d="M106 78 L120 72" stroke="#5a3619" stroke-width="3.5" stroke-linecap="round"/>
      </g>
    </svg>`;
  }

  if (type === 'siege_golem') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <defs>
        <linearGradient id="st_${id}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#9e9990"/>
          <stop offset="55%" stop-color="#69635c"/>
          <stop offset="100%" stop-color="#3c3733"/>
        </linearGradient>
        <radialGradient id="rune_${id}"><stop offset="0%" stop-color="#ffe878"/><stop offset="100%" stop-color="#d93f2b"/></radialGradient>
        <filter id="sh_${id}"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0b0804" flood-opacity="0.5"/></filter>
      </defs>
      <g filter="url(#sh_${id})">
        <ellipse cx="64" cy="108" rx="36" ry="8" fill="#140d07" opacity="0.5"/>
        <!-- Massive stone legs -->
        <rect x="40" y="76" width="18" height="30" rx="5" fill="url(#st_${id})" stroke="#26221e" stroke-width="2.2"/>
        <rect x="70" y="76" width="18" height="30" rx="5" fill="url(#st_${id})" stroke="#26221e" stroke-width="2.2"/>
        <!-- Heavy torso -->
        <path d="M30 42 L98 42 L90 82 L38 82 Z" fill="url(#st_${id})" stroke="#26221e" stroke-width="2.5"/>
        <!-- Shoulders -->
        <circle cx="28" cy="48" r="16" fill="url(#st_${id})" stroke="#26221e" stroke-width="2.2"/>
        <circle cx="100" cy="48" r="16" fill="url(#st_${id})" stroke="#26221e" stroke-width="2.2"/>
        <!-- Arms -->
        <rect x="14" y="54" width="18" height="34" rx="6" fill="url(#st_${id})" stroke="#26221e" stroke-width="2.2"/>
        <rect x="96" y="54" width="18" height="34" rx="6" fill="url(#st_${id})" stroke="#26221e" stroke-width="2.2"/>
        <!-- Runic chest core -->
        <polygon points="64,49 77,61 64,74 51,61" fill="url(#rune_${id})" stroke="#261408" stroke-width="1.6"/>
        <path d="M38 56 L50 61 M90 56 L78 61 M64 74 V82" stroke="#ff9447" stroke-width="2.2"/>
        <!-- Head -->
        <path d="M46 22 L82 22 L78 44 L50 44 Z" fill="url(#st_${id})" stroke="#26221e" stroke-width="2.2"/>
        <rect x="52" y="30" width="9" height="4.5" rx="2" fill="#ffe270"/>
        <rect x="67" y="30" width="9" height="4.5" rx="2" fill="#ffe270"/>
        <path d="M56 18 L64 11 L72 18" fill="${accent}" stroke="#261408" stroke-width="1.6"/>
      </g>
    </svg>`;
  }

  // Humanoid illustrated figurines inside a refined heraldic portrait silhouette
  const skin = type === 'imperial_knight' ? '#e5c1a0' : '#f1cea9';
  const cloakColor =
    type === 'scout' ? '#255c3e' :
    type === 'imperial_knight' ? '#8c1d23' :
    type === 'pioneer' ? '#7a4b25' :
    type === 'colonist' ? primary :
    primary;
  const armorMetal = type === 'paladin' ? '#edd283' : type === 'imperial_knight' ? '#b8bec7' : '#a8b0b8';
  const hasShield = type === 'guard' || type === 'paladin' || type === 'imperial_knight';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <defs>
      <radialGradient id="halo_${id}" cx="50%" cy="42%" r="48%">
        <stop offset="0%" stop-color="#fff4cc" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="${accent}" stop-opacity="0.1"/>
      </radialGradient>
      <linearGradient id="cloak_${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${cloakColor}"/>
        <stop offset="100%" stop-color="#1c120b"/>
      </linearGradient>
      <linearGradient id="arm_${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff6db"/>
        <stop offset="45%" stop-color="${armorMetal}"/>
        <stop offset="100%" stop-color="#535a64"/>
      </linearGradient>
      <filter id="sh_${id}"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0b0804" flood-opacity="0.5"/></filter>
    </defs>
    <g filter="url(#sh_${id})">
      <!-- Ground shadow -->
      <ellipse cx="64" cy="112" rx="30" ry="7" fill="#140d07" opacity="0.48"/>

      <!-- Flowing cloak behind body -->
      <path d="M40 50 Q26 78 30 106 Q64 114 98 106 Q102 78 88 50 Z" fill="url(#cloak_${id})" stroke="#20130a" stroke-width="2"/>

      <!-- Weapon behind / right hand -->
      ${type === 'pioneer' ? `
        <path d="M92 98 L98 28" stroke="#633c1b" stroke-width="5" stroke-linecap="round"/>
        <path d="M98 28 Q118 32 114 48 Q104 42 96 42 Z" fill="url(#arm_${id})" stroke="#241b14" stroke-width="1.8"/>
      ` : ''}
      ${type === 'scout' ? `
        <path d="M92 22 Q114 60 92 100" stroke="#7d4a22" stroke-width="4.5" fill="none" stroke-linecap="round"/>
        <line x1="92" y1="22" x2="92" y2="100" stroke="#e9dec3" stroke-width="1.2"/>
        <line x1="78" y1="54" x2="108" y2="48" stroke="#d9b468" stroke-width="2.2"/>
        <polygon points="112,47 104,44 105,52" fill="#d9e0e6"/>
      ` : ''}
      ${type === 'guard' ? `
        <path d="M95 108 L99 18" stroke="#5b3a1c" stroke-width="4" stroke-linecap="round"/>
        <path d="M99 16 L109 30 L99 42 L92 30 Z" fill="url(#arm_${id})" stroke="#221c18" stroke-width="1.6"/>
        <path d="M99 28 Q115 30 112 42 L99 38 Z" fill="url(#arm_${id})" stroke="#221c18" stroke-width="1.4"/>
      ` : ''}
      ${type === 'paladin' || type === 'imperial_knight' ? `
        <path d="M96 80 L102 18" stroke="#f7f4e8" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M96 80 L102 18" stroke="${type === 'paladin' ? '#ffe074' : '#cbd5e1'}" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="86" y="72" width="22" height="5" rx="2" fill="${accent}" stroke="#261408" stroke-width="1.4"/>
        <circle cx="96" cy="84" r="4" fill="${accent}" stroke="#261408" stroke-width="1.4"/>
      ` : ''}
      ${type === 'colonist' ? `
        <!-- Traveler lantern staff -->
        <path d="M94 108 L98 42" stroke="#6d4320" stroke-width="4" stroke-linecap="round"/>
        <rect x="92" y="48" width="12" height="16" rx="4" fill="#ffe07d" stroke="#5a3818" stroke-width="1.8"/>
        <circle cx="98" cy="56" r="10" fill="#ffdf73" opacity="0.28"/>
      ` : ''}

      <!-- Boots / legs -->
      <path d="M49 86 L46 109 L58 109 L60 86 Z" fill="#462b16" stroke="#1f1208" stroke-width="1.8"/>
      <path d="M68 86 L70 109 L82 109 L79 86 Z" fill="#462b16" stroke="#1f1208" stroke-width="1.8"/>

      <!-- Tunic / Breastplate -->
      <path d="M44 54 L84 54 L82 90 L46 90 Z" fill="${hasShield ? `url(#arm_${id})` : cloakColor}" stroke="#20130a" stroke-width="2"/>
      <!-- Tabard emblem & belt -->
      <path d="M55 56 H73 V92 L64 98 L55 92 Z" fill="${primary}" stroke="${accent}" stroke-width="1.5"/>
      <rect x="44" y="76" width="40" height="7" rx="2" fill="#402612" stroke="${accent}" stroke-width="1.2"/>
      <rect x="60" y="75" width="8" height="9" rx="1.5" fill="${accent}"/>

      <!-- Shoulder pauldrons -->
      <circle cx="43" cy="56" r="11" fill="${hasShield ? `url(#arm_${id})` : cloakColor}" stroke="#20130a" stroke-width="1.8"/>
      <circle cx="85" cy="56" r="11" fill="${hasShield ? `url(#arm_${id})` : cloakColor}" stroke="#20130a" stroke-width="1.8"/>

      ${type === 'colonist' ? `
        <!-- Leather backpack peeking -->
        <rect x="31" y="54" width="12" height="24" rx="4" fill="#8b552a" stroke="#301a0a" stroke-width="1.8"/>
      ` : ''}

      <!-- Heraldic Shield (left arm) -->
      ${hasShield ? `
        <path d="M22 58 L46 58 L46 80 Q34 97 22 80 Z" fill="${primary}" stroke="${accent}" stroke-width="2.6"/>
        <path d="M34 62 V85 M26 71 H42" stroke="${accent}" stroke-width="2.5"/>
      ` : ''}

      <!-- Head & Face -->
      <circle cx="64" cy="36" r="16.5" fill="${skin}" stroke="#331e10" stroke-width="2"/>
      <circle cx="58.5" cy="37" r="2" fill="#2c1a0e"/>
      <circle cx="69.5" cy="37" r="2" fill="#2c1a0e"/>
      <path d="M60 44 Q64 47 68 44" stroke="#6d3e24" stroke-width="1.6" fill="none" stroke-linecap="round"/>

      <!-- Headgear by unit archetype -->
      ${type === 'colonist' ? `
        <path d="M46 33 Q64 10 82 33 Z" fill="#6b4423" stroke="#241408" stroke-width="1.8"/>
        <ellipse cx="64" cy="32" rx="22" ry="5" fill="#7c4f28" stroke="#241408" stroke-width="1.6"/>
        <circle cx="77" cy="28" r="3" fill="${accent}"/>
      ` : ''}
      ${type === 'pioneer' ? `
        <path d="M45 31 Q64 12 83 31 Z" fill="#8f4a21" stroke="#241408" stroke-width="1.8"/>
        <path d="M40 32 Q64 26 88 32" stroke="#241408" stroke-width="3" stroke-linecap="round"/>
        <path d="M52 43 Q64 56 76 43 Z" fill="#7a3e1c" stroke="#2b160a" stroke-width="1.2"/>
      ` : ''}
      ${type === 'scout' ? `
        <path d="M42 40 Q46 12 64 12 Q84 12 86 40 Q76 28 64 28 Q52 28 42 40 Z" fill="#1f5436" stroke="#102b1b" stroke-width="2"/>
        <path d="M64 14 L82 6 L73 20" fill="${accent}" stroke="#261408" stroke-width="1"/>
      ` : ''}
      ${type === 'guard' ? `
        <path d="M45 34 Q46 15 64 15 Q82 15 83 34 Z" fill="url(#arm_${id})" stroke="#261c14" stroke-width="2"/>
        <rect x="61" y="21" width="6" height="16" fill="#2c333b"/>
        <path d="M56 15 L64 7 L72 15" fill="${accent}"/>
      ` : ''}
      ${type === 'paladin' ? `
        <path d="M45 34 Q46 14 64 14 Q82 14 83 34 Z" fill="url(#arm_${id})" stroke="#4a3110" stroke-width="2"/>
        <!-- Winged helm crests -->
        <path d="M46 28 L30 14 L38 30 Z" fill="#fff6d4" stroke="#8c6220" stroke-width="1.4"/>
        <path d="M82 28 L98 14 L90 30 Z" fill="#fff6d4" stroke="#8c6220" stroke-width="1.4"/>
        <path d="M64 8 L70 20 L64 17 L58 20 Z" fill="${accent}"/>
      ` : ''}
      ${type === 'imperial_knight' ? `
        <path d="M45 36 Q46 14 64 14 Q82 14 83 36 Z" fill="url(#arm_${id})" stroke="#241c18" stroke-width="2"/>
        <rect x="52" y="31" width="24" height="5" rx="1.5" fill="#1d1111"/>
        <path d="M64 14 Q74 2 84 14 Q72 14 64 20 Z" fill="#b0242c" stroke="#420a0d" stroke-width="1.2"/>
      ` : ''}
    </g>
  </svg>`;
}

export function getUnitSpriteUrl(type: UnitType, primary: string, accent: string): string {
  return getOrCacheUrl(`unit_${type}_${primary}_${accent}`, () => getUnitSpriteSvg(type, primary, accent));
}

export function getUnitImage(type: UnitType, primary: string, accent: string): HTMLImageElement | null {
  return getOrCacheImage(`unit_${type}_${primary}_${accent}`, () => getUnitSpriteUrl(type, primary, accent));
}

// -----------------------------------------------------------------------------
// 3 Evolutionary Castle Tiers (Manor Keep -> Fortified Castle -> Royal Citadel)
// -----------------------------------------------------------------------------
export function getCastleSpriteSvg(tier: 1 | 2 | 3, primary: string, accent: string): string {
  const id = `c_${tier}_${primary.replace('#', '')}_${accent.replace('#', '')}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 144">
    <defs>
      <linearGradient id="st_${id}" x1="0" y1="0" x2="1" y2="0.4">
        <stop offset="0%" stop-color="#f2ead6"/>
        <stop offset="55%" stop-color="#d8cbb0"/>
        <stop offset="100%" stop-color="#9e8f76"/>
      </linearGradient>
      <linearGradient id="rf_${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${primary}"/>
        <stop offset="100%" stop-color="#19100a"/>
      </linearGradient>
      <filter id="sh_${id}" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="5" stdDeviation="3.5" flood-color="#0b0804" flood-opacity="0.5"/>
      </filter>
    </defs>
    <g filter="url(#sh_${id})">
      <!-- Ground moat / stone base shadow -->
      <ellipse cx="80" cy="120" rx="${tier === 3 ? 68 : tier === 2 ? 60 : 48}" ry="14" fill="#1b140d" opacity="0.42"/>
      <ellipse cx="80" cy="116" rx="${tier === 3 ? 62 : tier === 2 ? 54 : 42}" ry="10" fill="#70624c" opacity="0.45"/>

      ${tier === 1 ? `
        <!-- Tier 1: Stone Manor Keep + Wooden Courtyard Wall -->
        <rect x="38" y="88" width="84" height="28" rx="2" fill="#825630" stroke="#2d1a0c" stroke-width="2"/>
        <path d="M46 88 V116 M58 88 V116 M70 88 V116 M90 88 V116 M102 88 V116 M114 88 V116" stroke="#533319" stroke-width="1.4"/>
        <!-- Wooden gate -->
        <path d="M71 116 V99 Q80 91 89 99 V116 Z" fill="#3d2410" stroke="#1e1107" stroke-width="1.8"/>
        <!-- Stone keep -->
        <rect x="52" y="46" width="56" height="52" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2"/>
        <path d="M52 60 H108 M52 74 H108 M66 46 V60 M94 46 V60 M80 60 V74" stroke="#8a7c66" stroke-width="1" opacity="0.5"/>
        <!-- Warm windows -->
        <rect x="64" y="64" width="9" height="12" rx="4" fill="#ffd978" stroke="#3b2f21" stroke-width="1.4"/>
        <rect x="87" y="64" width="9" height="12" rx="4" fill="#ffd978" stroke="#3b2f21" stroke-width="1.4"/>
        <!-- Pitched roof -->
        <polygon points="44,49 80,18 116,49" fill="url(#rf_${id})" stroke="#261408" stroke-width="2.2"/>
        <path d="M58 46 L80 27 L102 46" stroke="${accent}" stroke-width="1.4" fill="none" opacity="0.6"/>
        <!-- Banner spire -->
        <line x1="80" y1="18" x2="80" y2="4" stroke="${accent}" stroke-width="2.5"/>
        <path d="M80 5 L102 10 L80 16 Z" fill="${primary}" stroke="${accent}" stroke-width="1.2"/>
      ` : tier === 2 ? `
        <!-- Tier 2: Fortified Twin-Tower Castle -->
        <!-- Curtain wall -->
        <rect x="30" y="74" width="100" height="44" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2.2"/>
        <!-- Battlements -->
        <path d="M30 74 V68 H40 V74 H50 V68 H60 V74 H100 V68 H110 V74 H120 V68 H130 V74" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="1.6"/>
        <!-- Central tall keep -->
        <rect x="56" y="34" width="48" height="48" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2"/>
        <polygon points="50,36 80,8 110,36" fill="url(#rf_${id})" stroke="#261408" stroke-width="2"/>
        <rect x="74" y="42" width="12" height="16" rx="5" fill="#ffd978" stroke="#3b2f21" stroke-width="1.5"/>
        <!-- Left & right cylindrical towers -->
        <rect x="20" y="48" width="28" height="72" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2"/>
        <polygon points="14,50 34,20 54,50" fill="url(#rf_${id})" stroke="#261408" stroke-width="2"/>
        <rect x="112" y="48" width="28" height="72" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2"/>
        <polygon points="106,50 126,20 146,50" fill="url(#rf_${id})" stroke="#261408" stroke-width="2"/>
        <!-- Tower arrow slits -->
        <rect x="32" y="64" width="4" height="12" rx="2" fill="#2e241b"/>
        <rect x="124" y="64" width="4" height="12" rx="2" fill="#2e241b"/>
        <!-- Arched portcullis gate -->
        <path d="M64 118 V92 Q80 78 96 92 V118 Z" fill="#2d1c10" stroke="${accent}" stroke-width="2.2"/>
        <path d="M72 86 V118 M80 83 V118 M88 86 V118 M65 98 H95 M65 108 H95" stroke="#6d5d48" stroke-width="1.5"/>
        <!-- Banners -->
        <line x1="80" y1="8" x2="80" y2="1" stroke="${accent}" stroke-width="2.4"/>
        <path d="M80 1 L104 6 L80 12 Z" fill="${primary}" stroke="${accent}" stroke-width="1"/>
        <path d="M34 20 L34 11 L49 14 L34 18" fill="${primary}" stroke="${accent}" stroke-width="1"/>
        <path d="M126 20 L126 11 L141 14 L126 18" fill="${primary}" stroke="${accent}" stroke-width="1"/>
      ` : `
        <!-- Tier 3: Grand Royal Citadel -->
        <!-- Outer bastion ramparts -->
        <rect x="16" y="76" width="128" height="44" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2.2"/>
        <path d="M16 76 V70 H26 V76 H36 V70 H46 V76 H114 V70 H124 V76 H134 V70 H144 V76" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="1.5"/>
        <!-- Twin inner wing towers -->
        <rect x="38" y="38" width="24" height="58" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2"/>
        <polygon points="32,40 50,12 68,40" fill="url(#rf_${id})" stroke="#261408" stroke-width="2"/>
        <rect x="98" y="38" width="24" height="58" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2"/>
        <polygon points="92,40 110,12 128,40" fill="url(#rf_${id})" stroke="#261408" stroke-width="2"/>
        <!-- Majestic central spire keep -->
        <rect x="58" y="28" width="44" height="62" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2"/>
        <polygon points="52,30 80,2 108,30" fill="url(#rf_${id})" stroke="${accent}" stroke-width="2.2"/>
        <circle cx="80" cy="48" r="9" fill="#ffe48f" stroke="${accent}" stroke-width="2.2"/>
        <path d="M80 41 V55 M73 48 H87" stroke="${primary}" stroke-width="2"/>
        <!-- Outer corner roundels -->
        <rect x="8" y="54" width="24" height="68" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2"/>
        <polygon points="3,56 20,28 37,56" fill="url(#rf_${id})" stroke="#261408" stroke-width="1.8"/>
        <rect x="128" y="54" width="24" height="68" fill="url(#st_${id})" stroke="#3b2f21" stroke-width="2"/>
        <polygon points="123,56 140,28 157,56" fill="url(#rf_${id})" stroke="#261408" stroke-width="1.8"/>
        <!-- Golden archway gate & torches -->
        <path d="M61 120 V90 Q80 72 99 90 V120 Z" fill="#2a190d" stroke="${accent}" stroke-width="2.8"/>
        <path d="M70 84 V120 M80 80 V120 M90 84 V120 M62 96 H98 M62 108 H98" stroke="#9e8762" stroke-width="1.6"/>
        <circle cx="56" cy="96" r="3.5" fill="#ffd968"/>
        <circle cx="104" cy="96" r="3.5" fill="#ffd968"/>
        <!-- Royal flags -->
        <line x1="80" y1="2" x2="80" y2="0" stroke="${accent}" stroke-width="2.4"/>
        <path d="M80 1 L108 7 L80 13 Z" fill="${accent}" stroke="${primary}" stroke-width="1.4"/>
        <path d="M50 12 L68 16 L50 21 Z" fill="${primary}" stroke="${accent}" stroke-width="1"/>
        <path d="M110 12 L128 16 L110 21 Z" fill="${primary}" stroke="${accent}" stroke-width="1"/>
      `}
    </g>
  </svg>`;
}

export function getCastleSpriteUrl(tier: 1 | 2 | 3, primary: string, accent: string): string {
  return getOrCacheUrl(`castle_${tier}_${primary}_${accent}`, () => getCastleSpriteSvg(tier, primary, accent));
}

export function getCastleImage(tier: 1 | 2 | 3, primary: string, accent: string): HTMLImageElement | null {
  return getOrCacheImage(`castle_${tier}_${primary}_${accent}`, () => getCastleSpriteUrl(tier, primary, accent));
}

// -----------------------------------------------------------------------------
// Native Villages & Dungeon Ruins Illustrations
// -----------------------------------------------------------------------------
export function getVillageImage(tribe: TribeKind): HTMLImageElement | null {
  return getOrCacheImage(`village_${tribe}`, () =>
    getOrCacheUrl(`village_${tribe}`, () => {
      if (tribe === 'wood_elves') {
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
          <ellipse cx="64" cy="108" rx="42" ry="10" fill="#13261a" opacity="0.45"/>
          <path d="M50 108 Q54 78 52 60 L76 60 Q74 78 78 108 Z" fill="#6b4423" stroke="#2c1a0b" stroke-width="2"/>
          <circle cx="64" cy="48" r="34" fill="#1d5c3b" stroke="#103622" stroke-width="2"/>
          <circle cx="48" cy="42" r="20" fill="#2e8255"/>
          <circle cx="78" cy="44" r="21" fill="#3a9b64"/>
          <path d="M52 52 L64 30 L76 52 Z" fill="#f3dfb0" stroke="#a67c2c" stroke-width="1.8"/>
          <circle cx="64" cy="44" r="4" fill="#ffe17d"/>
          <circle cx="38" cy="68" r="3.5" fill="#ffe17d"/>
          <circle cx="90" cy="68" r="3.5" fill="#ffe17d"/>
          <path d="M58 108 V86 Q64 78 70 86 V108 Z" fill="#ffe085" stroke="#5a3918" stroke-width="1.6"/>
        </svg>`;
      }
      if (tribe === 'dragonborn') {
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
          <ellipse cx="64" cy="108" rx="44" ry="10" fill="#261209" opacity="0.45"/>
          <path d="M22 108 L40 42 L88 42 L106 108 Z" fill="#a85b2c" stroke="#3b1c0b" stroke-width="2.2"/>
          <path d="M32 68 H96 M27 88 H101" stroke="#e2a84b" stroke-width="2.4"/>
          <polygon points="48,42 64,16 80,42" fill="#7d1e24" stroke="#e8c468" stroke-width="2"/>
          <path d="M54 108 V80 Q64 68 74 80 V108 Z" fill="#2b1208" stroke="#e2a84b" stroke-width="2"/>
          <circle cx="34" cy="54" r="6" fill="#ff9e3d"/>
          <circle cx="94" cy="54" r="6" fill="#ff9e3d"/>
          <path d="M31 52 Q34 38 37 52 M91 52 Q94 38 97 52" fill="#ffe270"/>
        </svg>`;
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <ellipse cx="64" cy="108" rx="44" ry="10" fill="#181a21" opacity="0.48"/>
        <polygon points="14,108 42,32 66,18 90,34 114,108" fill="#5e6573" stroke="#232833" stroke-width="2.2"/>
        <polygon points="42,32 66,18 76,38 50,42" fill="#8d95a6"/>
        <path d="M40 108 V62 L64 46 L88 62 V108 Z" fill="#3a404d" stroke="#d4a64a" stroke-width="2.5"/>
        <path d="M50 108 V72 L64 62 L78 72 V108 Z" fill="#1c1f26" stroke="#d4a64a" stroke-width="1.8"/>
        <circle cx="64" cy="56" r="4" fill="#ffe07a"/>
        <path d="M45 78 H50 M78 78 H83 M45 92 H50 M78 92 H83" stroke="#ffcf5c" stroke-width="2.5"/>
      </svg>`;
    })
  );
}

export function getDungeonImage(explored: boolean): HTMLImageElement | null {
  return getOrCacheImage(`dungeon_${explored ? 'done' : 'live'}`, () =>
    getOrCacheUrl(`dungeon_${explored ? 'done' : 'live'}`, () =>
      explored
        ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
            <ellipse cx="64" cy="104" rx="38" ry="9" fill="#1c1813" opacity="0.35"/>
            <rect x="30" y="54" width="16" height="48" fill="#7d7668" stroke="#3d3830" stroke-width="2"/>
            <rect x="82" y="60" width="16" height="42" fill="#6f685c" stroke="#3d3830" stroke-width="2"/>
            <path d="M24 54 H72 L68 42 H24 Z" fill="#8b8373" stroke="#3d3830" stroke-width="2"/>
            <rect x="46" y="88" width="36" height="14" rx="2" fill="#5e574c" stroke="#3d3830" stroke-width="1.5"/>
          </svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
            <defs>
              <radialGradient id="dg_glow" cx="50%" cy="62%" r="45%">
                <stop offset="0%" stop-color="#ffe88a"/>
                <stop offset="55%" stop-color="#c97e2a" stop-opacity="0.7"/>
                <stop offset="100%" stop-color="#2c1d10" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <circle cx="64" cy="70" r="52" fill="url(#dg_glow)"/>
            <ellipse cx="64" cy="106" rx="40" ry="9" fill="#1a120b" opacity="0.5"/>
            <rect x="28" y="42" width="18" height="62" fill="#a89c82" stroke="#3a2f20" stroke-width="2"/>
            <rect x="82" y="42" width="18" height="62" fill="#8f836c" stroke="#3a2f20" stroke-width="2"/>
            <path d="M20 44 L64 20 L108 44 L100 54 L64 34 L28 54 Z" fill="#bfb193" stroke="#3a2f20" stroke-width="2"/>
            <path d="M46 104 V62 Q64 44 82 62 V104 Z" fill="#1e1510"/>
            <path d="M52 104 V66 Q64 52 76 66 V104 Z" fill="#ffcf54" opacity="0.55"/>
            <path d="M35 54 V66 M35 76 V88 M93 54 V66 M93 76 V88" stroke="#ffd86e" stroke-width="2.5" stroke-linecap="round"/>
            <circle cx="64" cy="30" r="4.5" fill="#ffe991"/>
          </svg>`
    )
  );
}

// -----------------------------------------------------------------------------
// 10 Crisp Illustrated Resource Emblems (zero raw emojis!)
// -----------------------------------------------------------------------------
export function getResourceIconUrl(good: GoodId): string {
  return getOrCacheUrl(`res_${good}`, () => {
    const body: Record<GoodId, string> = {
      food: `<path d="M32 54 V14" stroke="#8c6220" stroke-width="3" stroke-linecap="round"/>
             <ellipse cx="24" cy="24" rx="7" ry="4" transform="rotate(-35 24 24)" fill="#f2cf68" stroke="#8c6220" stroke-width="1.4"/>
             <ellipse cx="40" cy="24" rx="7" ry="4" transform="rotate(35 40 24)" fill="#f2cf68" stroke="#8c6220" stroke-width="1.4"/>
             <ellipse cx="22" cy="35" rx="8" ry="4.5" transform="rotate(-35 22 35)" fill="#e3b848" stroke="#8c6220" stroke-width="1.4"/>
             <ellipse cx="42" cy="35" rx="8" ry="4.5" transform="rotate(35 42 35)" fill="#e3b848" stroke="#8c6220" stroke-width="1.4"/>
             <ellipse cx="32" cy="14" rx="5" ry="7" fill="#fae18a" stroke="#8c6220" stroke-width="1.4"/>`,
      wood: `<ellipse cx="44" cy="30" rx="8" ry="12" fill="#d9ad7c" stroke="#533217" stroke-width="2"/>
             <path d="M16 18 L44 18 A8 12 0 0 1 44 42 L16 42 A8 12 0 0 1 16 18 Z" fill="#825027" stroke="#3c220d" stroke-width="2"/>
             <ellipse cx="44" cy="30" rx="7" ry="11" fill="#deb686" stroke="#5c3919" stroke-width="1.6"/>
             <circle cx="44" cy="30" r="3" fill="none" stroke="#8c5a2b" stroke-width="1.4"/>
             <path d="M18 44 L48 44" stroke="#5c3818" stroke-width="4" stroke-linecap="round"/>`,
      ore: `<polygon points="10,48 20,22 38,14 54,28 50,50 22,52" fill="#6f7a88" stroke="#2c333d" stroke-width="2"/>
            <polygon points="20,22 38,14 40,30 24,36" fill="#9fb0c4"/>
            <polygon points="32,36 46,28 50,40 36,46" fill="#80e3ff" stroke="#1e4e63" stroke-width="1.2"/>
            <circle cx="38" cy="34" r="2.2" fill="#fff"/>`,
      herbs: `<path d="M32 54 Q30 34 32 16" stroke="#1f5c42" stroke-width="3" fill="none"/>
              <path d="M32 36 Q12 34 12 18 Q26 18 32 36 Z" fill="#3ea379" stroke="#14402d" stroke-width="1.6"/>
              <path d="M32 36 Q52 34 52 18 Q38 18 32 36 Z" fill="#52bf8f" stroke="#14402d" stroke-width="1.6"/>
              <circle cx="32" cy="14" r="6" fill="#9bf0c2" stroke="#1f5c42" stroke-width="1.5"/>
              <circle cx="20" cy="44" r="3.5" fill="#c9ffdf"/>`,
      hides: `<path d="M16 14 Q32 22 48 14 L54 32 Q46 42 50 52 Q32 46 14 52 Q18 42 10 32 Z" fill="#a8683a" stroke="#4a2810" stroke-width="2"/>
              <path d="M22 22 Q32 28 42 22 Q44 36 32 42 Q20 36 22 22 Z" fill="#c9844e" opacity="0.8"/>`,
      planks: `<polygon points="10,24 44,14 54,22 20,32" fill="#d9ab70" stroke="#5c3919" stroke-width="1.6"/>
               <polygon points="10,24 20,32 20,40 10,32" fill="#a8753d" stroke="#5c3919" stroke-width="1.4"/>
               <polygon points="20,32 54,22 54,30 20,40" fill="#be894e" stroke="#5c3919" stroke-width="1.6"/>
               <polygon points="10,36 44,26 54,34 20,44" fill="#d9ab70" stroke="#5c3919" stroke-width="1.6"/>
               <polygon points="20,44 54,34 54,42 20,52" fill="#9a6833" stroke="#5c3919" stroke-width="1.6"/>`,
      weapons: `<path d="M14 50 L46 12" stroke="#d5dde6" stroke-width="6" stroke-linecap="round"/>
                <path d="M14 50 L46 12" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
                <path d="M22 30 L38 42" stroke="#d4a64a" stroke-width="5" stroke-linecap="round"/>
                <path d="M16 14 L38 14 L38 30 Q27 44 16 30 Z" fill="#7d1e24" stroke="#f2cf78" stroke-width="2.2" transform="translate(18 14) scale(0.75)"/>`,
      potions: `<rect x="25" y="8" width="14" height="8" rx="2" fill="#8f5f35" stroke="#3b2310" stroke-width="1.6"/>
                <path d="M26 16 L26 24 L12 44 Q10 54 22 54 L42 54 Q54 54 52 44 L38 24 L38 16 Z" fill="#eaf8f4" stroke="#265446" stroke-width="2"/>
                <path d="M18 38 L46 38 L50 45 Q51 52 42 52 L22 52 Q13 52 14 45 Z" fill="#2cc29c"/>
                <circle cx="26" cy="44" r="3" fill="#b4ffe9"/>
                <circle cx="38" cy="46" r="2" fill="#b4ffe9"/>`,
      cloaks: `<path d="M22 14 Q32 22 42 14 L54 50 Q32 58 10 50 Z" fill="#6b328a" stroke="#2b123a" stroke-width="2"/>
               <path d="M24 14 Q32 22 40 14 L44 26 Q32 32 20 26 Z" fill="#d4a64a" stroke="#614210" stroke-width="1.5"/>
               <path d="M32 28 V52" stroke="#f2cf78" stroke-width="2.4" stroke-dasharray="4 3"/>
               <circle cx="32" cy="24" r="4" fill="#ffe794"/>`,
      relics: `<path d="M18 14 H46 L42 32 Q32 42 22 32 Z" fill="#f2cf68" stroke="#7d5312" stroke-width="2"/>
               <path d="M18 18 Q8 18 10 26 Q12 32 20 30" stroke="#e2b440" stroke-width="3" fill="none"/>
               <path d="M46 18 Q56 18 54 26 Q52 32 44 30" stroke="#e2b440" stroke-width="3" fill="none"/>
               <rect x="29" y="37" width="6" height="10" fill="#c7932e"/>
               <rect x="20" y="47" width="24" height="7" rx="2" fill="#f2cf68" stroke="#7d5312" stroke-width="1.8"/>
               <circle cx="32" cy="24" r="4.5" fill="#d93f3f" stroke="#fff3c4" stroke-width="1"/>`,
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body[good]}</svg>`;
  });
}

export function getResourceImage(good: GoodId): HTMLImageElement | null {
  return getOrCacheImage(`res_${good}`, () => getResourceIconUrl(good));
}

// -----------------------------------------------------------------------------
// 11 Illustrated Specialist Portraits (for Bastion colonists & Old World quays)
// -----------------------------------------------------------------------------
export function getSpecialtyPortraitUrl(spec: SpecialtyId): string {
  return getOrCacheUrl(`spec_${spec}`, () => {
    const palette: Record<SpecialtyId, { bg1: string; bg2: string; tunic: string; hat: string; badge: string }> = {
      free: { bg1: '#dfd0af', bg2: '#b09160', tunic: '#6b4c2d', hat: '#573a20', badge: '#d4a64a' },
      farmer: { bg1: '#d9e3a8', bg2: '#7ea148', tunic: '#4e7531', hat: '#e2c15d', badge: '#f2cf68' },
      lumberjack: { bg1: '#c8d6a8', bg2: '#46693a', tunic: '#8c3a24', hat: '#5c3818', badge: '#b88248' },
      miner: { bg1: '#c4ccd6', bg2: '#505c6b', tunic: '#4c5766', hat: '#3d4552', badge: '#80d8ff' },
      herbalist: { bg1: '#b8e0cd', bg2: '#2d7a58', tunic: '#1e5c42', hat: '#266b4c', badge: '#87f5be' },
      trapper: { bg1: '#dec4a6', bg2: '#7d502d', tunic: '#754825', hat: '#523018', badge: '#e0a56b' },
      carpenter: { bg1: '#ead1a8', bg2: '#a87039', tunic: '#945b2b', hat: '#633c1b', badge: '#f2cf78' },
      blacksmith: { bg1: '#f0b892', bg2: '#8a2d1c', tunic: '#3b3330', hat: '#5e2318', badge: '#ffb054' },
      alchemist: { bg1: '#b2e6dc', bg2: '#1f6e62', tunic: '#256b67', hat: '#402c78', badge: '#7efce0' },
      tanner: { bg1: '#d8bce3', bg2: '#5e3275', tunic: '#693482', hat: '#452059', badge: '#e3b0ff' },
      bard: { bg1: '#f7d89c', bg2: '#963038', tunic: '#8c222a', hat: '#244785', badge: '#ffe17a' },
    };
    const p = palette[spec];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs>
        <radialGradient id="bg_${spec}" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stop-color="${p.bg1}"/>
          <stop offset="100%" stop-color="${p.bg2}"/>
        </radialGradient>
      </defs>
      <circle cx="40" cy="40" r="39" fill="url(#bg_${spec})" stroke="#7d5318" stroke-width="2.5"/>
      <!-- Shoulders -->
      <path d="M12 74 Q16 50 40 50 Q64 50 68 74 Z" fill="${p.tunic}" stroke="#261408" stroke-width="2"/>
      <path d="M34 50 L40 60 L46 50" fill="#f6e7c5"/>
      <!-- Head -->
      <circle cx="40" cy="34" r="14" fill="#f2cea8" stroke="#3b2312" stroke-width="1.8"/>
      <circle cx="35" cy="35" r="1.8" fill="#2b190d"/>
      <circle cx="45" cy="35" r="1.8" fill="#2b190d"/>
      <path d="M36 41 Q40 44 44 41" stroke="#754328" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <!-- Beard for miner/blacksmith -->
      ${(spec === 'miner' || spec === 'blacksmith') ? `<path d="M27 38 Q40 56 53 38 Q46 44 40 44 Q34 44 27 38 Z" fill="${spec === 'miner' ? '#8c94a0' : '#633018'}"/>` : ''}
      <!-- Hat / Hood -->
      <path d="M22 30 Q40 8 58 30 Z" fill="${p.hat}" stroke="#201208" stroke-width="1.6"/>
      ${spec === 'farmer' ? `<ellipse cx="40" cy="29" rx="22" ry="5" fill="${p.hat}" stroke="#75551a" stroke-width="1.4"/>` : ''}
      ${spec === 'bard' ? `<path d="M52 24 L66 12 L58 28 Z" fill="#ffe17a"/>` : ''}
      ${spec === 'alchemist' ? `<circle cx="40" cy="14" r="3.5" fill="#7efce0"/>` : ''}
      <!-- Accent jewel -->
      <circle cx="62" cy="62" r="9" fill="#24180e" stroke="#f2cf78" stroke-width="1.6"/>
      <circle cx="62" cy="62" r="4" fill="${p.badge}"/>
    </svg>`;
  });
}
