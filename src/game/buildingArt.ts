import type { BastionColonist, BonusType, BuildingId, TerrainType } from './types';

function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const cache = new Map<string, string>();
function getUrl(key: string, fn: () => string): string {
  const hit = cache.get(key);
  if (hit) return hit;
  const u = encodeSvg(fn());
  cache.set(key, u);
  return u;
}

// -----------------------------------------------------------------------------
// 13 Architectural Building Illustrations (160x100)
// -----------------------------------------------------------------------------
export function getBuildingArtUrl(id: BuildingId): string {
  return getUrl(`bld_${id}`, () => {
    const scenes: Record<BuildingId, { sky1: string; sky2: string; ground: string; art: string }> = {
      palisade: {
        sky1: '#7fa8c4', sky2: '#e8d7b2', ground: '#5c7d41',
        art: `<g stroke="#2c1a0b" stroke-width="1.8">
          ${[16, 28, 40, 52, 98, 110, 122, 134].map((x) => `<path d="M${x} 78 V44 L${x + 6} 34 L${x + 12} 44 V78 Z" fill="#8f5b30"/>`).join('')}
          <rect x="64" y="42" width="34" height="36" fill="#6b4220"/>
          <path d="M72 78 V56 Q81 48 90 56 V78 Z" fill="#2e190b"/>
          <path d="M16 58 H146" stroke="#593518" stroke-width="4"/>
          <path d="M60 44 L81 26 L102 44 Z" fill="#7d1e24"/>
          <line x1="81" y1="26" x2="81" y2="12" stroke="#d4a64a" stroke-width="2"/>
          <path d="M81 13 L96 17 L81 22 Z" fill="#f2cf78"/>
        </g>`,
      },
      ramparts: {
        sky1: '#648cb0', sky2: '#ebd5ac', ground: '#5b7a44',
        art: `<g stroke="#33291e" stroke-width="1.6">
          <rect x="14" y="42" width="132" height="38" fill="#d9ceb6"/>
          <path d="M14 42 V34 H28 V42 H42 V34 H56 V42 H104 V34 H118 V42 H132 V34 H146 V42" fill="#e6dcc6"/>
          <rect x="26" y="20" width="24" height="60" fill="#cbbda0"/>
          <polygon points="22,22 38,8 54,22" fill="#234785"/>
          <rect x="110" y="20" width="24" height="60" fill="#cbbda0"/>
          <polygon points="106,22 122,8 138,22" fill="#234785"/>
          <path d="M64 80 V52 Q80 38 96 52 V80 Z" fill="#241c14" stroke="#d4a64a" stroke-width="2"/>
          <path d="M72 46 V80 M80 43 V80 M88 46 V80 M65 62 H95" stroke="#857865" stroke-width="1.4"/>
        </g>`,
      },
      docks: {
        sky1: '#5d98ba', sky2: '#f2dfb8', ground: '#245d75',
        art: `<g>
          <path d="M0 70 Q40 66 80 71 Q120 76 160 70 V100 H0 Z" fill="#1e5773"/>
          <rect x="10" y="54" width="110" height="10" fill="#8f5c30" stroke="#36200d" stroke-width="1.6"/>
          ${[20, 42, 64, 86, 108].map((x) => `<rect x="${x}" y="62" width="6" height="22" fill="#5a3619"/>`).join('')}
          <rect x="26" y="34" width="38" height="20" fill="#d9c6a0" stroke="#47331e" stroke-width="1.6"/>
          <polygon points="22,36 45,20 68,36" fill="#7d1e24" stroke="#2c140c" stroke-width="1.6"/>
          <path d="M108 58 L148 56 Q146 69 128 70 Q112 70 108 58 Z" fill="#5c3618" stroke="#241307" stroke-width="1.6"/>
          <line x1="128" y1="56" x2="128" y2="20" stroke="#3d230e" stroke-width="2.5"/>
          <path d="M128 24 Q146 36 140 50 Q128 52 118 48 Z" fill="#fbf0d9" stroke="#785d3b" stroke-width="1.4"/>
        </g>`,
      },
      carpentry: {
        sky1: '#86a87f', sky2: '#f2dfb6', ground: '#6d8242',
        art: `<g stroke="#36210f" stroke-width="1.6">
          <rect x="28" y="42" width="76" height="38" fill="#a8703b"/>
          <polygon points="20,44 66,18 112,44" fill="#6b4220"/>
          <rect x="44" y="54" width="22" height="26" fill="#3b2310"/>
          <circle cx="116" cy="60" r="18" fill="#784a22" stroke="#2e1b0a" stroke-width="2"/>
          <path d="M116 42 V78 M98 60 H134 M103 47 L129 73 M129 47 L103 73" stroke="#d9ab70" stroke-width="2"/>
          <rect x="74" y="64" width="26" height="6" fill="#e6be80"/>
          <rect x="74" y="70" width="26" height="6" fill="#c99352"/>
          <rect x="74" y="76" width="26" height="6" fill="#e6be80"/>
        </g>`,
      },
      forge: {
        sky1: '#59342c', sky2: '#d97c3a', ground: '#5c4b40',
        art: `<g>
          <rect x="26" y="40" width="84" height="40" fill="#5e5954" stroke="#241e1a" stroke-width="2"/>
          <rect x="86" y="10" width="22" height="34" fill="#4a4541" stroke="#241e1a" stroke-width="2"/>
          <circle cx="96" cy="8" r="8" fill="#827b75" opacity="0.6"/>
          <circle cx="104" cy="4" r="6" fill="#a39c96" opacity="0.4"/>
          <polygon points="18,42 68,18 118,42" fill="#3d342e" stroke="#1e1712" stroke-width="2"/>
          <path d="M44 80 V54 Q58 44 72 54 V80 Z" fill="#1e0d08"/>
          <path d="M50 80 Q58 50 66 80 Z" fill="#ff7c24"/>
          <path d="M54 80 Q58 60 62 80 Z" fill="#ffe169"/>
          <!-- Anvil -->
          <path d="M114 70 H142 L134 78 H120 Z" fill="#2c333d" stroke="#12161b" stroke-width="1.4"/>
          <rect x="122" y="76" width="12" height="6" fill="#1d2229"/>
          <circle cx="128" cy="64" r="2.2" fill="#ffcf54"/>
        </g>`,
      },
      alchemy_tower: {
        sky1: '#1d4452', sky2: '#63b8a1', ground: '#3e6e58',
        art: `<g>
          <rect x="54" y="28" width="52" height="54" fill="#d9d0bd" stroke="#2c3d35" stroke-width="2"/>
          <polygon points="44,32 80,6 116,32" fill="#1e5c4e" stroke="#f2cf78" stroke-width="1.8"/>
          <circle cx="80" cy="48" r="11" fill="#47ffd1" stroke="#1b4d42" stroke-width="2"/>
          <circle cx="80" cy="48" r="18" fill="#52ffd4" opacity="0.24"/>
          <rect x="72" y="64" width="16" height="18" rx="8" fill="#2d1e12"/>
          <circle cx="40" cy="62" r="4" fill="#7dffdb" opacity="0.8"/>
          <circle cx="122" cy="44" r="3" fill="#ffe878"/>
          <circle cx="118" cy="66" r="5" fill="#7dffdb" opacity="0.65"/>
        </g>`,
      },
      tannery: {
        sky1: '#593b6b', sky2: '#e0b8c9', ground: '#5c7344',
        art: `<g stroke="#2a1636" stroke-width="1.6">
          <rect x="30" y="42" width="84" height="38" fill="#8f6d9e"/>
          <polygon points="22,44 72,18 122,44" fill="#4e2761"/>
          <rect x="58" y="54" width="24" height="26" fill="#2e1838"/>
          <circle cx="70" cy="36" r="6" fill="#ffe085"/>
          <rect x="120" y="52" width="26" height="26" rx="2" fill="#b87e4c"/>
          <path d="M124 58 H142 M124 65 H142" stroke="#f2cf78" stroke-width="2"/>
        </g>`,
      },
      warehouse: {
        sky1: '#85a2b8', sky2: '#ecd9b5', ground: '#78684d',
        art: `<g stroke="#362413" stroke-width="1.8">
          <rect x="20" y="40" width="120" height="42" fill="#c79e69"/>
          <polygon points="12,42 80,14 148,42" fill="#7d4a26"/>
          <rect x="34" y="50" width="38" height="32" fill="#4d2f16"/>
          <path d="M34 50 L72 82 M72 50 L34 82" stroke="#a67c46" stroke-width="2"/>
          <rect x="86" y="56" width="18" height="20" fill="#e0b878"/>
          <rect x="108" y="50" width="20" height="26" fill="#d4a462"/>
          <circle cx="80" cy="30" r="6" fill="#f2cf78"/>
        </g>`,
      },
      tavern: {
        sky1: '#4a3047', sky2: '#f2b86d', ground: '#635338',
        art: `<g>
          <rect x="26" y="38" width="96" height="42" fill="#d9be92" stroke="#3b2312" stroke-width="2"/>
          <path d="M26 56 H122 M54 38 V80 M94 38 V80" stroke="#593518" stroke-width="3"/>
          <polygon points="16,40 74,14 132,40" fill="#8c2620" stroke="#2e0f0c" stroke-width="2"/>
          <rect x="34" y="60" width="14" height="12" fill="#ffd968" stroke="#472a12" stroke-width="1.4"/>
          <rect x="100" y="60" width="14" height="12" fill="#ffd968" stroke="#472a12" stroke-width="1.4"/>
          <path d="M64 80 V58 Q74 50 84 58 V80 Z" fill="#4a2810"/>
          <line x1="122" y1="54" x2="140" y2="54" stroke="#3d2310" stroke-width="2.5"/>
          <rect x="128" y="54" width="12" height="14" rx="2" fill="#f2cf78" stroke="#472a12" stroke-width="1.5"/>
        </g>`,
      },
      council_hall: {
        sky1: '#3b4a7a', sky2: '#f2d394', ground: '#786c52',
        art: `<g stroke="#3a2c1c" stroke-width="1.6">
          <rect x="22" y="74" width="116" height="10" fill="#d9ceb4"/>
          <rect x="30" y="42" width="100" height="32" fill="#ede4cc"/>
          ${[38, 56, 74, 92, 110].map((x) => `<rect x="${x}" y="44" width="8" height="30" fill="#faf4e6"/>`).join('')}
          <polygon points="18,44 80,18 142,44" fill="#d4a64a" stroke="#614210" stroke-width="2"/>
          <path d="M60 36 Q80 10 100 36 Z" fill="#234785" stroke="#f2cf78" stroke-width="2"/>
          <circle cx="80" cy="14" r="4.5" fill="#ffe68a"/>
        </g>`,
      },
      sanctuary: {
        sky1: '#385880', sky2: '#f7e1a8', ground: '#5e8048',
        art: `<g>
          <circle cx="80" cy="30" r="24" fill="#fff0ad" opacity="0.45"/>
          <rect x="46" y="40" width="68" height="42" fill="#f0e7d1" stroke="#524330" stroke-width="1.8"/>
          <polygon points="38,42 80,10 122,42" fill="#c99f38" stroke="#5c4210" stroke-width="1.8"/>
          <path d="M70 82 V58 Q80 46 90 58 V82 Z" fill="#ffd970" stroke="#785614" stroke-width="1.8"/>
          <circle cx="80" cy="30" r="7" fill="#fff6cc" stroke="#b58620" stroke-width="1.6"/>
          <path d="M80 2 V12 M75 7 H85" stroke="#ffe17d" stroke-width="2.4" stroke-linecap="round"/>
        </g>`,
      },
      academy: {
        sky1: '#2a3d66', sky2: '#e8d0a4', ground: '#63754f',
        art: `<g stroke="#2a241b" stroke-width="1.6">
          <rect x="28" y="46" width="104" height="36" fill="#e6dcc6"/>
          <path d="M46 46 Q80 10 114 46 Z" fill="#2d4c8a" stroke="#f2cf78" stroke-width="2"/>
          <rect x="24" y="34" width="16" height="48" fill="#d9ceb4"/>
          <polygon points="20,34 32,18 44,34" fill="#7d1e24"/>
          <rect x="120" y="34" width="16" height="48" fill="#d9ceb4"/>
          <polygon points="116,34 128,18 140,34" fill="#7d1e24"/>
          <path d="M70 82 V58 Q80 48 90 58 V82 Z" fill="#4f331b"/>
          <circle cx="80" cy="32" r="5" fill="#ffe17d"/>
        </g>`,
      },
      shipyard: {
        sky1: '#4d82a8', sky2: '#f0d8ab', ground: '#1f536e',
        art: `<g>
          <path d="M0 72 Q40 68 80 73 Q120 77 160 71 V100 H0 Z" fill="#184760"/>
          <rect x="16" y="46" width="20" height="30" fill="#8c5a2d" stroke="#2e1b0a" stroke-width="1.8"/>
          <path d="M16 46 L68 18" stroke="#593518" stroke-width="3.5"/>
          <line x1="68" y1="18" x2="68" y2="48" stroke="#2e1b0a" stroke-width="1.8"/>
          <path d="M42 72 L134 70 Q132 82 114 84 L56 84 Q42 82 42 72 Z" fill="#6e401d" stroke="#2c1708" stroke-width="2"/>
          <path d="M52 72 V48 M74 71 V44 M96 71 V42 M118 70 V48" stroke="#d4a64a" stroke-width="3"/>
          <line x1="86" y1="70" x2="86" y2="16" stroke="#3b2310" stroke-width="3.5"/>
        </g>`,
      },
    };
    const s = scenes[id];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
      <defs>
        <linearGradient id="sky_${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${s.sky1}"/>
          <stop offset="100%" stop-color="${s.sky2}"/>
        </linearGradient>
      </defs>
      <rect width="160" height="100" fill="url(#sky_${id})"/>
      <rect y="74" width="160" height="26" fill="${s.ground}"/>
      ${s.art}
      <rect x="1" y="1" width="158" height="98" rx="4" fill="none" stroke="#8c6220" stroke-width="2" opacity="0.5"/>
    </svg>`;
  });
}

// -----------------------------------------------------------------------------
// 7 Workshop Mini-Scenes (uses basic vs upgraded building illustration)
// -----------------------------------------------------------------------------
export function getWorkshopArtUrl(
  job: NonNullable<BastionColonist['assignment']['job']>,
  upgraded: boolean
): string {
  const map: Record<NonNullable<BastionColonist['assignment']['job']>, BuildingId> = {
    carpenter: 'carpentry',
    blacksmith: 'forge',
    alchemist: 'alchemy_tower',
    tanner: 'tannery',
    bard: upgraded ? 'council_hall' : 'tavern',
    cleric: 'sanctuary',
    student: 'academy',
  };
  return getBuildingArtUrl(map[job]);
}

// -----------------------------------------------------------------------------
// 9 Painted Biome Vignettes (for 3x3 Bastion grid)
// -----------------------------------------------------------------------------
export function getBiomeArtUrl(
  terrain: TerrainType,
  bonus?: BonusType,
  river?: boolean,
  farmed?: boolean
): string {
  return getUrl(`bio_${terrain}_${bonus ?? ''}_${river ? 'r' : ''}_${farmed ? 'f' : ''}`, () => {
    const bg: Record<TerrainType, [string, string]> = {
      high_seas: ['#17364d', '#0f2333'],
      ocean: ['#215575', '#173a52'],
      coast: ['#3b8aa1', '#225e73'],
      plains: ['#b5c470', '#7f9946'],
      meadow: ['#8ec472', '#528a46'],
      forest: ['#4f854b', '#264d27'],
      hills: ['#ba9f6a', '#826b42'],
      mountains: ['#a6a097', '#59534c'],
      marsh: ['#628a74', '#314f40'],
    };
    const [c1, c2] = bg[terrain];
    let decor = '';
    if (terrain === 'forest') {
      decor = `<circle cx="24" cy="40" r="14" fill="#214724"/><circle cx="20" cy="36" r="9" fill="#4f8f46"/>
        <circle cx="52" cy="36" r="16" fill="#1e4220"/><circle cx="48" cy="32" r="11" fill="#5da14f"/>
        <circle cx="78" cy="44" r="13" fill="#234a26"/>`;
    } else if (terrain === 'mountains') {
      decor = `<polygon points="6,66 36,16 66,66" fill="#635c54"/><polygon points="24,36 36,16 48,36" fill="#f5f0e6"/>
        <polygon points="38,66 66,22 94,66" fill="#4f4942"/><polygon points="56,38 66,22 76,38" fill="#faf6ee"/>`;
    } else if (terrain === 'hills') {
      decor = `<ellipse cx="28" cy="56" rx="28" ry="18" fill="#a88b59"/><ellipse cx="68" cy="60" rx="30" ry="20" fill="#8f7446"/>`;
    } else if (terrain === 'ocean' || terrain === 'coast' || terrain === 'high_seas') {
      decor = `<path d="M8 28 Q26 22 44 28 T82 28 M16 48 Q34 42 52 48 T90 48" stroke="#c9ecfa" stroke-width="2" fill="none" opacity="0.5"/>`;
    } else if (terrain === 'meadow') {
      decor = `<circle cx="22" cy="42" r="2.5" fill="#fff3b0"/><circle cx="48" cy="34" r="2.5" fill="#ffcfde"/><circle cx="74" cy="46" r="2.5" fill="#fff3b0"/>`;
    }
    if (farmed) {
      decor += `<path d="M10 38 H86 M10 46 H86 M10 54 H86" stroke="#f0d16e" stroke-width="2.2" opacity="0.8"/>`;
    }
    if (river) {
      decor += `<path d="M0 44 Q32 28 60 46 T100 38" stroke="#45b0d9" stroke-width="7" fill="none" opacity="0.85"/>`;
    }
    if (bonus === 'mithril' || bonus === 'crystal') {
      decor += `<polygon points="74,24 80,14 86,24 80,32" fill="#92ecff" stroke="#184a5e" stroke-width="1"/>`;
    } else if (bonus === 'fish') {
      decor += `<ellipse cx="64" cy="38" rx="9" ry="5" fill="#d9edf7"/><polygon points="72,38 80,32 80,44" fill="#d9edf7"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64">
      <defs>
        <linearGradient id="bg_${terrain}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <rect width="96" height="64" fill="url(#bg_${terrain})"/>
      ${decor}
    </svg>`;
  });
}
