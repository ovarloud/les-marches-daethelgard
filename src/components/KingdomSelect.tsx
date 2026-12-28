import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Compass, Shield } from 'lucide-react';
import { KINGDOMS, MAP_DIMENSIONS, MAP_THEME_LIST, MAP_THEMES } from '../game/constants';
import { generateWorld } from '../game/mapGen';
import type { KingdomId, MapSizeId, MapThemeId, TerrainType } from '../game/types';

interface KingdomSelectProps {
  onBack: () => void;
  onStart: (kingdomId: KingdomId, mapSize: MapSizeId, tutorial: boolean, mapTheme: MapThemeId) => void;
}

const KINGDOM_ORDER: KingdomId[] = ['aldor', 'forges', 'griffon', 'emerald'];
const SIZES: MapSizeId[] = ['skirmish', 'compact', 'standard', 'epic'];

const PREVIEW_COLORS: Record<TerrainType, string> = {
  high_seas: '#123146',
  ocean: '#1f4f6d',
  coast: '#34839c',
  plains: '#96b05c',
  meadow: '#75a85b',
  forest: '#396b38',
  hills: '#a68d5c',
  mountains: '#c8c2b4',
  marsh: '#4a6e59',
};

const MapThemePreview: React.FC<{ theme: MapThemeId }> = ({ theme }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const def = MAP_THEMES[theme];
    const world = generateWorld('compact', def.previewSeed, theme);
    const w = c.width;
    const h = c.height;
    const tw = w / world.width;
    const th = h / world.height;
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const t = world.tiles[y][x];
        ctx.fillStyle = t.river ? '#45a8cc' : PREVIEW_COLORS[t.terrain];
        ctx.fillRect(x * tw, y * th, tw + 0.5, th + 0.5);
      }
    }
    // Draw small golden ship anchor dot
    ctx.fillStyle = '#ffe58f';
    ctx.strokeStyle = '#24170c';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc((world.spawnShipPos.x + 0.5) * tw, (world.spawnShipPos.y + 0.5) * th, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [theme]);

  return (
    <canvas
      ref={ref}
      width={200}
      height={120}
      style={{ width: '100%', height: 'auto', display: 'block', borderBottom: '1px solid rgba(140,98,32,0.4)' }}
    />
  );
};

export const KingdomSelect: React.FC<KingdomSelectProps> = ({ onBack, onStart }) => {
  const [selectedKingdom, setSelectedKingdom] = useState<KingdomId>('aldor');
  const [mapTheme, setMapTheme] = useState<MapThemeId>('aethelgard');
  const [mapSize, setMapSize] = useState<MapSizeId>('standard');
  const [tutorial, setTutorial] = useState(true);

  return (
    <div className="title-screen" style={{ alignItems: 'flex-start' }}>
      <div
        className="title-backdrop"
        style={{ backgroundImage: "url('./art/old-world-harbor.webp')" }}
        aria-hidden="true"
      />
      <div className="title-vignette" aria-hidden="true" />

      <div
        className="parchment-panel"
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 1120,
          margin: '8px auto 24px',
          padding: '18px 20px 22px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <button className="btn-wood" onClick={onBack}>
            <ArrowLeft size={16} />
            Retour
          </button>
          <div style={{ textAlign: 'center', flex: 1 }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: 'clamp(1.18rem, 3vw, 1.65rem)' }}>
              Préparez votre Expédition
            </h2>
            <p className="font-serif" style={{ margin: '2px 0 0', fontSize: '0.96rem', color: 'var(--ink-soft)' }}>
              Choisissez votre royaume, l’une des 5 cartes et la taille de votre monde.
            </p>
          </div>
        </div>

        {/* 1. Kingdom Cards */}
        <div className="kingdom-grid">
          {KINGDOM_ORDER.map((id) => {
            const k = KINGDOMS[id];
            const active = selectedKingdom === id;
            return (
              <button
                key={id}
                onClick={() => setSelectedKingdom(id)}
                style={{
                  textAlign: 'left',
                  padding: 0,
                  borderRadius: 12,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  background: active ? '#fff4d4' : 'rgba(255, 249, 234, 0.82)',
                  border: active ? `2.5px solid ${k.color}` : '1.5px solid rgba(140, 98, 32, 0.45)',
                  boxShadow: active ? `0 8px 24px rgba(0,0,0,0.22), 0 0 0 2px ${k.accent}` : '0 3px 10px rgba(0,0,0,0.1)',
                  transition: 'transform 0.14s ease',
                  transform: active ? 'translateY(-2px)' : 'none',
                }}
              >
                <div style={{ position: 'relative', width: '100%', aspectRatio: '4 / 3', overflow: 'hidden', background: '#1a120b' }}>
                  <img
                    src={k.portrait}
                    alt={k.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 22%' }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: 8,
                      left: 8,
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: k.color,
                      color: '#fff6e0',
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      border: `1px solid ${k.accent}`,
                    }}
                  >
                    {k.factionLabel}
                  </div>
                  {active && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        background: k.accent,
                        color: '#201207',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                      }}
                    >
                      <Check size={15} />
                    </div>
                  )}
                </div>

                <div style={{ padding: '9px 11px 11px', display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
                  <div className="font-display" style={{ fontWeight: 700, fontSize: '0.92rem', color: k.color }}>
                    {k.name}
                  </div>
                  <div className="font-serif" style={{ fontSize: '0.84rem', fontStyle: 'italic', color: 'var(--ink-soft)' }}>
                    {k.leader}
                  </div>
                  <ul style={{ margin: '3px 0 0', paddingLeft: 15, fontSize: '0.73rem', lineHeight: 1.32, color: 'var(--ink)' }}>
                    {k.bonuses.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              </button>
            );
          })}
        </div>

        {/* 2. 5 Live Cartographic Map Choices */}
        <div style={{ marginTop: 16 }}>
          <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>
            Choisissez votre Monde (5 cartes)
          </h3>
          <div className="map-theme-grid">
            {MAP_THEME_LIST.map((tid) => {
              const t = MAP_THEMES[tid];
              const active = mapTheme === tid;
              return (
                <button
                  key={tid}
                  onClick={() => setMapTheme(tid)}
                  style={{
                    textAlign: 'left',
                    padding: 0,
                    borderRadius: 10,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    background: active ? '#fff4d4' : 'rgba(255, 249, 234, 0.8)',
                    border: active ? '2.5px solid #7d1e24' : '1.5px solid rgba(140, 98, 32, 0.4)',
                    boxShadow: active ? '0 6px 18px rgba(0,0,0,0.2), 0 0 0 1.5px #d4a64a' : 'none',
                  }}
                >
                  <div style={{ position: 'relative' }}>
                    <MapThemePreview theme={tid} />
                    {active && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 6,
                          right: 6,
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background: '#f2cf78',
                          color: '#201207',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={13} />
                      </span>
                    )}
                  </div>
                  <div style={{ padding: '7px 9px 9px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div className="font-display" style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--ink)' }}>
                      {t.name}
                    </div>
                    <div style={{ fontSize: '0.67rem', color: 'var(--crimson)', fontWeight: 600 }}>
                      {t.subtitle}
                    </div>
                    <div className="font-serif" style={{ fontSize: '0.76rem', color: 'var(--ink-soft)', lineHeight: 1.25 }}>
                      {t.highlight}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. 4 Sizes + Tutorial + Launch */}
        <div
          className="card-soft"
          style={{
            marginTop: 14,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="font-display" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              Taille de la Carte (4 formats)
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {SIZES.map((s) => {
                const m = MAP_DIMENSIONS[s];
                const active = mapSize === s;
                return (
                  <button
                    key={s}
                    onClick={() => setMapSize(s)}
                    className={active ? 'btn-gold' : 'btn-wood'}
                    style={{ minHeight: 38, padding: '5px 11px', fontSize: '0.76rem' }}
                  >
                    {m.label} · {m.width}×{m.height} · {m.duration}
                  </button>
                );
              })}
            </div>
          </div>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              cursor: 'pointer',
              fontSize: '0.85rem',
              fontWeight: 600,
              minHeight: 42,
            }}
          >
            <input
              type="checkbox"
              checked={tutorial}
              onChange={(e) => setTutorial(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: '#7d1e24' }}
            />
            <Shield size={16} />
            Tutoriel guidé au départ
          </label>

          <button
            className="btn-gold pulse-gold"
            onClick={() => onStart(selectedKingdom, mapSize, tutorial, mapTheme)}
            style={{ minWidth: 210 }}
          >
            <Compass size={18} />
            Lever l'Ancre
          </button>
        </div>
      </div>
    </div>
  );
};
