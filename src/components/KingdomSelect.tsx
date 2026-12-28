import React, { useState } from 'react';
import { ArrowLeft, Check, Compass, Shield } from 'lucide-react';
import { KINGDOMS, MAP_DIMENSIONS } from '../game/constants';
import type { KingdomId, MapSizeId } from '../game/types';

interface KingdomSelectProps {
  onBack: () => void;
  onStart: (kingdomId: KingdomId, mapSize: MapSizeId, tutorial: boolean) => void;
}

const KINGDOM_ORDER: KingdomId[] = ['aldor', 'forges', 'griffon', 'emerald'];
const SIZES: MapSizeId[] = ['compact', 'standard', 'large'];

export const KingdomSelect: React.FC<KingdomSelectProps> = ({ onBack, onStart }) => {
  const [selectedKingdom, setSelectedKingdom] = useState<KingdomId>('aldor');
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
          maxWidth: 1080,
          margin: '8px auto 24px',
          padding: '20px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <button className="btn-wood" onClick={onBack}>
            <ArrowLeft size={16} />
            Retour
          </button>
          <div style={{ textAlign: 'center', flex: 1 }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: 'clamp(1.2rem, 3vw, 1.7rem)' }}>
              Choisissez votre Royaume
            </h2>
            <p className="font-serif" style={{ margin: '2px 0 0', fontSize: '1rem', color: 'var(--ink-soft)' }}>
              Chaque couronne façonne sa propre destinée sur les rivages d'Aethelgard.
            </p>
          </div>
          <div style={{ width: 92, display: 'none' }} />
        </div>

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
                  background: active ? '#fff4d4' : 'rgba(255, 249, 234, 0.8)',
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
                      fontSize: '0.68rem',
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
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: k.accent,
                        color: '#201207',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                      }}
                    >
                      <Check size={16} />
                    </div>
                  )}
                </div>

                <div style={{ padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                  <div className="font-display" style={{ fontWeight: 700, fontSize: '0.96rem', color: k.color }}>
                    {k.name}
                  </div>
                  <div className="font-serif" style={{ fontSize: '0.88rem', fontStyle: 'italic', color: 'var(--ink-soft)' }}>
                    {k.leader}
                  </div>
                  <p className="font-serif" style={{ fontSize: '0.86rem', margin: 0, lineHeight: 1.32 }}>
                    {k.summary}
                  </p>
                  <ul style={{ margin: '4px 0 0', paddingLeft: 16, fontSize: '0.75rem', lineHeight: 1.35, color: 'var(--ink)' }}>
                    {k.bonuses.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              </button>
            );
          })}
        </div>

        <div
          className="card-soft"
          style={{
            marginTop: 16,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="font-display" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              Étendue des Marches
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
                    style={{ minHeight: 40, padding: '6px 12px', fontSize: '0.78rem' }}
                  >
                    {m.label} · {m.duration}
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
              fontSize: '0.86rem',
              fontWeight: 600,
              minHeight: 44,
            }}
          >
            <input
              type="checkbox"
              checked={tutorial}
              onChange={(e) => setTutorial(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: '#7d1e24' }}
            />
            <Shield size={16} />
            Guide des 5 premiers tours
          </label>

          <button
            className="btn-gold pulse-gold"
            onClick={() => onStart(selectedKingdom, mapSize, tutorial)}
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
