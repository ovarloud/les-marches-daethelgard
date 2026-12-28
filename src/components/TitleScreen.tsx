import React from 'react';
import { BookOpen, Compass, Download, FolderOpen, Play, Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  hasAutoSave: boolean;
  muted: boolean;
  isInstalled: boolean;
  canNativeInstall: boolean;
  onToggleMute: () => void;
  onNewGame: () => void;
  onContinue: () => void;
  onInstall: () => void;
  onOpenLoad: () => void;
  onOpenGrimoire: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasAutoSave,
  muted,
  isInstalled,
  canNativeInstall,
  onToggleMute,
  onNewGame,
  onContinue,
  onInstall,
  onOpenLoad,
  onOpenGrimoire,
}) => {
  return (
    <div className="title-screen">
      <div
        className="title-backdrop"
        style={{ backgroundImage: "url('./art/scenes/title-hero.jpg')" }}
        aria-hidden="true"
      />
      <div className="title-vignette" aria-hidden="true" />

      <button
        onClick={onToggleMute}
        aria-label={muted ? 'Activer la musique' : 'Couper la musique'}
        className="btn-wood"
        style={{
          position: 'fixed',
          top: 'calc(14px + env(safe-area-inset-top, 0px))',
          right: 'calc(14px + env(safe-area-inset-right, 0px))',
          zIndex: 10,
          minWidth: 44,
          padding: '0 12px',
        }}
      >
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>

      <div className="title-card">
        <img
          src="./art/icon-192.png"
          alt="Sceau des Marches d'Aethelgard"
          className="title-emblem"
          width={76}
          height={76}
        />
        <h1 className="title-heading">Les Marches d'Aethelgard</h1>
        <p className="title-subtitle">Chroniques des Terres Libres</p>

        <p className="title-dedication">
          Pour toi Papa, de quoi illuminer les longues soirées d'hiver.
        </p>

        <div className="title-actions">
          <button className="btn-gold" onClick={onNewGame}>
            <Compass size={19} />
            Nouvelle Expédition
          </button>

          {hasAutoSave && (
            <button className="btn-emerald" onClick={onContinue}>
              <Play size={18} />
              Reprendre la Partie
            </button>
          )}

          {!isInstalled && (
            <button
              className={canNativeInstall ? 'btn-emerald' : 'btn-wood'}
              onClick={onInstall}
            >
              <Download size={17} />
              {canNativeInstall ? 'Installer le jeu' : 'Installer sur cet appareil'}
            </button>
          )}

          <button className="btn-wood" onClick={onOpenLoad}>
            <FolderOpen size={17} />
            Charger / Importer un Parchemin
          </button>

          <button className="btn-wood" onClick={onOpenGrimoire}>
            <BookOpen size={17} />
            Grimoire des Règles
          </button>
        </div>
      </div>
    </div>
  );
};
