import React, { useState } from 'react';
import { Anchor, ArrowRight, Castle, ChevronDown, ChevronUp, Compass, Crown, Flame, Sparkles, X } from 'lucide-react';
import { KINGDOMS } from '../game/constants';
import type { GameState } from '../game/types';

interface TutorialOverlayProps {
  state: GameState;
  onStartGuide: () => void;
  onSkip: () => void;
  onAdvanceStep: () => void;
}

const STEPS: Array<{ title: string; body: string; tip: string }> = [
  {
    title: '1/6 · Naviguez vers la côte',
    body: 'Touchez une case dorée près du rivage pour approcher votre navire des terres fertiles.',
    tip: 'Les blés dorés (vivres) et forêts (bois) offrent le meilleur départ.',
  },
  {
    title: '2/6 · Débarquez votre expédition',
    body: 'Appuyez sur « Débarquer » en bas à droite, puis touchez une case terrestre surlignée en vert.',
    tip: 'Votre Pionnier transporte des outils qui accélèrent la fondation du château.',
  },
  {
    title: '3/6 · Fondez votre premier château',
    body: 'Avec votre unité à terre, appuyez sur « Fonder » pour ériger votre bastion et y hisser votre bannière.',
    tip: 'Un bastion côtier sert aussi de port pour charger vos galions.',
  },
  {
    title: '4/6 · Affectez vos colons',
    body: 'Dans l’écran du Bastion, touchez un colon (ou glissez-le sur PC) puis une terre ou un atelier — ou appuyez sur « Conseillé ».',
    tip: 'Chaque habitant consomme 2 vivres par tour ; le surplus fait grandir la cité.',
  },
  {
    title: '5/6 · Passez au tour suivant',
    body: 'Appuyez sur « Fin du Tour » pour récolter vos productions, faire avancer la construction et explorer.',
    tip: 'Raccourcis PC : Espace (unité suivante), B (fonder), Entrée (fin de tour).',
  },
  {
    title: '6/6 · Commercer, explorer & régner',
    body: 'Explorez les ruines runiques, vendez vos élixirs au Grand Port et ralliez des Héros Légendaires.',
    tip: 'À 50 % de Liberté, proclamez l’Indépendance pour affronter l’Armada Royale !',
  },
];

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  state,
  onStartGuide,
  onSkip,
  onAdvanceStep,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  if (!state.config.tutorialEnabled || state.tutorialStep >= 7) return null;

  const k = KINGDOMS[state.config.kingdomId];

  // Step 0: Welcoming illustrated intro modal
  if (state.tutorialStep === 0) {
    return (
      <div className="modal-overlay" role="dialog" aria-label="Conseil du Premier Voyage">
        <div className="modal-shell narrow parchment-panel">
          <div className="modal-banner" style={{ backgroundImage: "url('./art/scenes/title-hero.jpg')" }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <img
                src={k.portrait}
                alt={k.leader}
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 12,
                  objectFit: 'cover',
                  objectPosition: 'center 20%',
                  border: `2px solid ${k.accent}`,
                  flexShrink: 0,
                }}
              />
              <div>
                <h2 className="font-display" style={{ margin: 0, color: '#fff3d1', fontSize: 'clamp(1.1rem, 2.8vw, 1.4rem)' }}>
                  Le Conseil du Premier Voyage
                </h2>
                <div style={{ fontSize: '0.8rem', color: '#f3e1b4', marginTop: 2 }}>
                  {k.leader} · {k.name}
                </div>
              </div>
            </div>
          </div>

          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="font-serif" style={{ margin: 0, fontSize: '1.02rem', lineHeight: 1.45 }}>
              Bienvenue sur les rivages d’Aethelgard ! Voici les <strong>4 étapes clés</strong> pour bâtir un royaume libre et triompher du Haut-Roi :
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
              <div className="card-soft" style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                <Compass size={20} color="#234785" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div className="font-display" style={{ fontWeight: 700, fontSize: '0.82rem' }}>1. Explorer & Fonder</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-soft)' }}>Débarquez vos colons pour bâtir des châteaux côtiers ou intérieurs.</div>
                </div>
              </div>
              <div className="card-soft" style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                <Castle size={20} color="#8f4720" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div className="font-display" style={{ fontWeight: 700, fontSize: '0.82rem' }}>2. Produire & Bâtir</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-soft)' }}>Récoltez vivres, bois, fer et herbes ; transformez-les en armes et potions.</div>
                </div>
              </div>
              <div className="card-soft" style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                <Anchor size={20} color="#1f5c42" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div className="font-display" style={{ fontWeight: 700, fontSize: '0.82rem' }}>3. Commercer & Donjons</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-soft)' }}>Vendez vos cargaisons au Grand Port et pillez les ruines lumineuses.</div>
                </div>
              </div>
              <div className="card-soft" style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                <Crown size={20} color="#7d1e24" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div className="font-display" style={{ fontWeight: 700, fontSize: '0.82rem' }}>4. Indépendance !</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-soft)' }}>Atteignez 50 % de Liberté, ralliez les Héros et repoussez l’Armada Royale.</div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              <button className="btn-gold pulse-gold" style={{ flex: 1 }} onClick={onStartGuide}>
                <Sparkles size={17} /> Suivre le guide pas à pas
              </button>
              <button className="btn-wood" onClick={onSkip}>
                Jouer librement
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Steps 1..6: Compact live advisor banner
  const stepIdx = Math.min(STEPS.length - 1, Math.max(0, state.tutorialStep - 1));
  const cur = STEPS[stepIdx];

  return (
    <aside className="tutorial-card parchment-panel" aria-label="Guide pas à pas">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <img
            src={k.portrait}
            alt={k.leader}
            width={34}
            height={34}
            style={{ borderRadius: 8, objectFit: 'cover', objectPosition: 'center 20%', border: `1.5px solid ${k.accent}`, flexShrink: 0 }}
          />
          <div style={{ minWidth: 0 }}>
            <div className="font-display" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--crimson)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {cur.title}
            </div>
            <div style={{ display: 'flex', gap: 3, marginTop: 2 }}>
              {STEPS.map((_, i) => (
                <span
                  key={i}
                  style={{
                    height: 3.5,
                    width: i === stepIdx ? 18 : 10,
                    borderRadius: 99,
                    background: i < stepIdx ? 'var(--emerald)' : i === stepIdx ? 'var(--crimson)' : 'rgba(140,98,32,0.3)',
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
          <button
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Déplier le guide' : 'Replier le guide'}
            style={{ minWidth: 30, minHeight: 30, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
          <button
            onClick={onSkip}
            aria-label="Fermer le guide"
            style={{ minWidth: 30, minHeight: 30, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div style={{ marginTop: 6 }}>
          <div className="font-serif" style={{ fontSize: '0.88rem', lineHeight: 1.35, fontWeight: 600 }}>
            {cur.body}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--ink-soft)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Flame size={12} color="#b57d24" /> {cur.tip}
            </span>
            <button
              className="btn-gold"
              style={{ minHeight: 30, padding: '3px 10px', fontSize: '0.72rem' }}
              onClick={onAdvanceStep}
            >
              {state.tutorialStep >= 6 ? 'Terminer' : 'Suivant'} <ArrowRight size={13} />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
