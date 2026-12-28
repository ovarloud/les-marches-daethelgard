import React from 'react';
import {
  Anchor,
  BookOpen,
  Castle,
  Coins,
  Crown,
  Download,
  Flame,
  Hammer,
  Save,
  Shield,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SEASONS, SPECIALTY_LABELS, TERRAIN_META, UNIT_DEFS } from '../game/constants';
import { computeOverallLiberty, getPassengers } from '../game/engine';
import type { GameState, Unit } from '../game/types';

interface HudOverlayProps {
  state: GameState;
  muted: boolean;
  isInstalled: boolean;
  disembarkMode: boolean;
  selectedUnit: Unit | null;
  onToggleMute: () => void;
  onInstall: () => void;
  onOpenOldWorld: () => void;
  onOpenCouncil: () => void;
  onOpenBastionList: () => void;
  onOpenGrimoire: () => void;
  onOpenSave: () => void;
  onDeclareIndependence: () => void;
  onFoundBastion: () => void;
  onOpenBastionOnTile: () => void;
  onToggleDisembark: () => void;
  onSailOldWorld: () => void;
  onPioneerAction: (act: 'clear' | 'farm' | 'road') => void;
  onFortify: () => void;
  onNextUnit: () => void;
  onEndTurn: () => void;
  onDismissTutorial: () => void;
  onMergeIntoBastion: () => void;
}

const TUTORIAL_STEPS = [
  '1/5 · Touchez une case côtière illuminée en or pour rapprocher votre navire de la terre.',
  '2/5 · Appuyez sur « Débarquer » puis touchez une case terrestre verte pour poser pied à terre.',
  '3/5 · Avec votre unité à terre, appuyez sur « Fonder » pour bâtir votre premier bastion.',
  '4/5 · Dans le bastion, réaffectez un colon ou cliquez « Affectation conseillée ».',
  '5/5 · Appuyez sur « Fin du Tour » pour récolter, explorer les donjons et rallier des héros.',
];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  state,
  muted,
  isInstalled,
  disembarkMode,
  selectedUnit,
  onToggleMute,
  onInstall,
  onOpenOldWorld,
  onOpenCouncil,
  onOpenBastionList,
  onOpenGrimoire,
  onOpenSave,
  onDeclareIndependence,
  onFoundBastion,
  onOpenBastionOnTile,
  onToggleDisembark,
  onSailOldWorld,
  onPioneerAction,
  onFortify,
  onNextUnit,
  onEndTurn,
  onDismissTutorial,
  onMergeIntoBastion,
}) => {
  const liberty = computeOverallLiberty(state);
  const myBastions = state.bastions.filter((b) => b.owner === state.config.kingdomId);
  const passengers = selectedUnit ? getPassengers(state, selectedUnit.id) : [];
  const tile = selectedUnit ? state.tiles[selectedUnit.y]?.[selectedUnit.x] : null;
  const bastionOnTile = tile?.bastionId
    ? myBastions.find((b) => b.id === tile.bastionId)
    : undefined;
  const isShip = selectedUnit ? UNIT_DEFS[selectedUnit.type].isShip : false;
  const isPlayerUnit = selectedUnit?.owner === state.config.kingdomId;

  return (
    <>
      <header className="hud-top wood-bar">
        <div className="hud-stats">
          <div className="hud-pill" title="Date et tour en cours">
            <span>{SEASONS[state.seasonIndex]} {state.year}</span>
            <span style={{ color: 'var(--gold-bright)' }}>· T{state.turn}</span>
          </div>
          <div className="hud-pill" title="Trésor royal disponible">
            <Coins size={14} color="#f2cf78" />
            <span>{state.gold}</span>
          </div>
          {!state.independenceDeclared ? (
            <div className="hud-pill" title="Impôt du Haut-Roi">
              <Crown size={14} color="#e8a09b" />
              <span>{state.oldWorld.taxRate}%</span>
            </div>
          ) : (
            <div className="hud-pill" style={{ borderColor: '#e07a7a' }} title="Armada Royale restante">
              <span>⚔ Armada: {state.royalUnitsRemaining} (+{state.royalArmadaWavesLeft}v)</span>
            </div>
          )}
          <div className="hud-pill" title="Sentiment d'indépendance moyen">
            <Flame size={14} color="#f2cf78" />
            <span>{liberty}%</span>
          </div>
          {!state.independenceDeclared && liberty >= 50 && (
            <button
              className="btn-crimson pulse-gold"
              style={{ minHeight: 36, padding: '4px 12px', fontSize: '0.74rem' }}
              onClick={onDeclareIndependence}
            >
              <Crown size={14} />
              Indépendance !
            </button>
          )}
        </div>

        <nav className="hud-nav" aria-label="Menu du royaume">
          <button className="hud-icon-btn" onClick={onOpenOldWorld} title="Ancien Continent">
            <Anchor size={16} />
            <span className="btn-label">Port</span>
          </button>
          <button className="hud-icon-btn" onClick={onOpenCouncil} title="Conseil des Légendes">
            <Sparkles size={16} />
            <span className="btn-label">Héros</span>
          </button>
          <button className="hud-icon-btn" onClick={onOpenBastionList} title="Mes Bastions">
            <Castle size={16} />
            <span className="btn-label">Bastions ({myBastions.length})</span>
          </button>
          <button className="hud-icon-btn" onClick={onOpenGrimoire} title="Grimoire des Règles">
            <BookOpen size={16} />
            <span className="btn-label">Grimoire</span>
          </button>
          {!isInstalled && (
            <button className="hud-icon-btn" onClick={onInstall} title="Installer le jeu">
              <Download size={16} />
              <span className="btn-label">Installer</span>
            </button>
          )}
          <button className="hud-icon-btn" onClick={onOpenSave} title="Sauvegarder">
            <Save size={16} />
          </button>
          <button className="hud-icon-btn" onClick={onToggleMute} title={muted ? 'Activer le son' : 'Couper le son'}>
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </nav>
      </header>

      {state.tutorialStep < 5 && state.config.tutorialEnabled && (
        <div className="tutorial-banner">
          <span className="font-serif" style={{ fontWeight: 600 }}>
            {TUTORIAL_STEPS[state.tutorialStep]}
          </span>
          <button
            onClick={onDismissTutorial}
            aria-label="Fermer le guide"
            style={{ minWidth: 32, minHeight: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <footer className="hud-bottom wood-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
          {selectedUnit && tile ? (
            <div style={{ minWidth: 0 }}>
              <div className="font-display" style={{ fontSize: '0.86rem', color: 'var(--gold-bright)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {selectedUnit.name}
                {selectedUnit.specialty !== 'free' && !isShip ? ` · ${SPECIALTY_LABELS[selectedUnit.specialty]}` : ''}
              </div>
              <div style={{ fontSize: '0.73rem', color: '#e6d5b2' }}>
                PV {selectedUnit.hp}/{selectedUnit.maxHp} · PM {selectedUnit.moves}/{selectedUnit.maxMoves} · {TERRAIN_META[tile.terrain].label}
                {isShip && passengers.length > 0 ? ` · ${passengers.length} à bord` : ''}
              </div>
            </div>
          ) : (
            <div className="font-serif" style={{ fontSize: '0.88rem', color: '#d8c39b' }}>
              Touchez une unité ou un bastion sur la carte.
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {isPlayerUnit && selectedUnit && isShip && passengers.length > 0 && (
            <button
              className={disembarkMode ? 'btn-emerald' : 'btn-wood'}
              style={{ minHeight: 40, padding: '6px 11px', fontSize: '0.76rem' }}
              onClick={onToggleDisembark}
            >
              {disembarkMode ? 'Choisir côte…' : `Débarquer (${passengers.length})`}
            </button>
          )}
          {isPlayerUnit && selectedUnit && isShip && !state.independenceDeclared && (tile?.terrain === 'high_seas' || selectedUnit.x >= state.width - 3) && (
            <button
              className="btn-wood"
              style={{ minHeight: 40, padding: '6px 11px', fontSize: '0.76rem' }}
              onClick={onSailOldWorld}
            >
              <Anchor size={14} />
              Vers Port
            </button>
          )}
          {isPlayerUnit && selectedUnit && !isShip && selectedUnit.type !== 'wagon' && !tile?.bastionId && !tile?.nativeVillageId && (
            <button
              className="btn-wood"
              style={{ minHeight: 40, padding: '6px 11px', fontSize: '0.76rem' }}
              onClick={onFoundBastion}
            >
              <Castle size={14} />
              Fonder
            </button>
          )}
          {isPlayerUnit && selectedUnit && bastionOnTile && (
            <>
              <button
                className="btn-wood"
                style={{ minHeight: 40, padding: '6px 11px', fontSize: '0.76rem' }}
                onClick={onOpenBastionOnTile}
              >
                Ouvrir Bastion
              </button>
              {!isShip && selectedUnit.type !== 'wagon' && (
                <button
                  className="btn-wood"
                  style={{ minHeight: 40, padding: '6px 11px', fontSize: '0.76rem' }}
                  onClick={onMergeIntoBastion}
                >
                  Intégrer
                </button>
              )}
            </>
          )}
          {isPlayerUnit && selectedUnit && selectedUnit.type === 'pioneer' && selectedUnit.moves > 0 && tile && (
            <>
              {tile.terrain === 'forest' && (
                <button className="btn-wood" style={{ minHeight: 40, padding: '6px 10px', fontSize: '0.74rem' }} onClick={() => onPioneerAction('clear')}>
                  <Hammer size={13} /> Défricher
                </button>
              )}
              {(tile.terrain === 'plains' || tile.terrain === 'meadow') && !tile.farmed && (
                <button className="btn-wood" style={{ minHeight: 40, padding: '6px 10px', fontSize: '0.74rem' }} onClick={() => onPioneerAction('farm')}>
                  <Hammer size={13} /> Labourer
                </button>
              )}
              {!tile.road && (
                <button className="btn-wood" style={{ minHeight: 40, padding: '6px 10px', fontSize: '0.74rem' }} onClick={() => onPioneerAction('road')}>
                  Route
                </button>
              )}
            </>
          )}
          {isPlayerUnit && selectedUnit && !isShip && (
            <button
              className="btn-wood"
              style={{ minHeight: 40, padding: '6px 10px', fontSize: '0.76rem' }}
              onClick={onFortify}
              title="Fortifier (F)"
            >
              <Shield size={14} />
            </button>
          )}
          <button
            className="btn-wood"
            style={{ minHeight: 40, padding: '6px 10px', fontSize: '0.76rem' }}
            onClick={onNextUnit}
            title="Unité suivante (Espace)"
          >
            <SkipForward size={15} />
          </button>
          <button
            className="btn-gold"
            style={{ minHeight: 42, padding: '8px 16px', fontSize: '0.82rem' }}
            onClick={onEndTurn}
          >
            Fin du Tour
          </button>
        </div>
      </footer>
    </>
  );
};
