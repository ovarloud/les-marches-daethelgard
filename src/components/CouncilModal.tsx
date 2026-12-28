import React from 'react';
import { Check, Flame, Sparkles, X } from 'lucide-react';
import { LEGENDARY_HEROES } from '../game/constants';
import type { GameState, HeroOrder } from '../game/types';

interface CouncilModalProps {
  state: GameState;
  onClose: () => void;
  onSelectHero: (heroId: string) => void;
}

const ORDER_LABELS: Record<HeroOrder, string> = {
  exploration: 'Exploration',
  commerce: 'Commerce',
  war: 'Guerre',
  arcane: 'Arcane',
};

export const CouncilModal: React.FC<CouncilModalProps> = ({ state, onClose, onSelectHero }) => {
  const current = LEGENDARY_HEROES.find((h) => h.id === state.selectedHeroId);
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-shell parchment-panel" role="dialog" aria-label="Conseil des Héros Légendaires">
        <div className="modal-banner" style={{ backgroundImage: "url('./art/scenes/victory-banner.jpg')" }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, color: '#fff3d1', fontSize: 'clamp(1.15rem, 3vw, 1.6rem)' }}>
              Conseil des Héros Légendaires
            </h2>
            <div style={{ fontSize: '0.82rem', color: '#f3e1b4', marginTop: 4 }}>
              <Flame size={13} style={{ verticalAlign: 'middle' }} /> Flammes de Liberté : {state.totalLiberty}
              {current ? ` / ${current.libertyCost} pour ${current.name}` : ' · Tous ralliés !'}
            </div>
          </div>
          <button className="btn-wood" style={{ minHeight: 38, minWidth: 38, padding: 0 }} onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(245px, 1fr))', gap: 10 }}>
            {LEGENDARY_HEROES.map((hero) => {
              const recruited = state.recruitedHeroIds.includes(hero.id);
              const selected = state.selectedHeroId === hero.id;
              return (
                <div
                  key={hero.id}
                  className="card-soft"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    borderColor: recruited ? 'var(--emerald)' : selected ? 'var(--crimson)' : undefined,
                    background: recruited ? 'rgba(46, 130, 89, 0.12)' : selected ? '#fff3d1' : undefined,
                  }}
                >
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <img
                      src={hero.portrait}
                      alt={hero.name}
                      width={52}
                      height={52}
                      style={{ borderRadius: 10, objectFit: 'cover', border: '1.5px solid var(--gold-dark)', flexShrink: 0 }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="font-display" style={{ fontWeight: 700, fontSize: '0.84rem' }}>{hero.name}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--ink-soft)' }}>
                        {ORDER_LABELS[hero.order]} · {hero.title}
                      </div>
                    </div>
                  </div>
                  <p className="font-serif" style={{ margin: 0, fontStyle: 'italic', fontSize: '0.82rem', color: 'var(--ink-soft)' }}>
                    {hero.quote}
                  </p>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600 }}>{hero.effectText}</div>
                  <div style={{ marginTop: 'auto' }}>
                    {recruited ? (
                      <div style={{ fontSize: '0.76rem', color: 'var(--emerald)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Check size={15} /> Rallié au Conseil
                      </div>
                    ) : selected ? (
                      <div style={{ fontSize: '0.76rem', color: 'var(--crimson)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Sparkles size={14} /> Prochain ({state.totalLiberty}/{hero.libertyCost})
                      </div>
                    ) : (
                      <button
                        className="btn-wood"
                        style={{ width: '100%', minHeight: 36, fontSize: '0.74rem' }}
                        onClick={() => onSelectHero(hero.id)}
                      >
                        <Flame size={13} /> Appeler ({hero.libertyCost})
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
