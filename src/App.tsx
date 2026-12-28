import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BastionModal } from './components/BastionModal';
import { CouncilModal } from './components/CouncilModal';
import {
  BastionListModal,
  DungeonModal,
  EndGameModal,
  GrimoireModal,
  InstallModal,
  RoyalDemandModal,
  SaveLoadModal,
  VillageModal,
} from './components/EventModals';
import { HudOverlay } from './components/HudOverlay';
import { KingdomSelect } from './components/KingdomSelect';
import { MapCanvas } from './components/MapCanvas';
import { OldWorldModal } from './components/OldWorldModal';
import { TitleScreen } from './components/TitleScreen';
import { TutorialOverlay } from './components/TutorialOverlay';
import { soundEngine } from './game/audio';
import { UNIT_DEFS } from './game/constants';
import {
  assignColonist,
  autoAssignBastion,
  boardShip,
  cloneState,
  createNewGame,
  declareIndependence,
  disembarkUnit,
  endTurn,
  foundBastion,
  getNextActiveUnit,
  getPassengers,
  interactNativeVillage,
  mergeUnitIntoBastion,
  mobilizeColonist,
  moveUnit,
  oldWorldRecruit,
  oldWorldTrade,
  pioneerImproveTile,
  resolveDungeonChoice,
  resolveRoyalDemand,
  rushConstruction,
  sailToNewWorld,
  sailToOldWorld,
  selectNextHero,
  setBastionConstruction,
  transferCargo,
} from './game/engine';
import {
  autoSave,
  exportSaveJson,
  loadAutoSave,
  loadFromSlot,
  parseImportedSave,
  saveToSlot,
} from './game/storage';
import type { GameState, KingdomId, MapSizeId, MapThemeId } from './game/types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Screen = 'title' | 'select' | 'playing';
type ModalKind = null | 'old_world' | 'council' | 'bastions' | 'grimoire' | 'save' | 'install';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('title');
  const [game, setGame] = useState<GameState | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [disembarkMode, setDisembarkMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ x: number; y: number; seq: number } | null>(null);
  const [hasAutoSave, setHasAutoSave] = useState(() => Boolean(loadAutoSave()));
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    const nav = window.navigator as Navigator & { standalone?: boolean };
    return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
  });

  const flash = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setModal((m) => (m === 'install' ? null : m));
      flash('Le jeu est installé sur votre appareil !');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [flash]);

  const triggerNativeInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      setModal(null);
      flash('Installation lancée !');
    }
  }, [deferredPrompt, flash]);

  const handleInstallClick = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playParchment();
    if (deferredPrompt) {
      void triggerNativeInstall();
    } else {
      setModal('install');
    }
  }, [deferredPrompt, triggerNativeInstall]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);

  const mutate = useCallback(
    (fn: (draft: GameState) => void, save = true) => {
      setGame((prev) => {
        if (!prev) return prev;
        const next = cloneState(prev);
        fn(next);
        if (save) {
          autoSave(next);
          setHasAutoSave(true);
        }
        return next;
      });
    },
    []
  );

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  };

  const handleStartNew = (kingdomId: KingdomId, mapSize: MapSizeId, tutorial: boolean, mapTheme: MapThemeId) => {
    soundEngine.unlock();
    soundEngine.playHorn();
    const fresh = createNewGame(kingdomId, mapSize, tutorial, undefined, mapTheme);
    setGame(fresh);
    autoSave(fresh);
    setHasAutoSave(true);
    setScreen('playing');
    setModal(null);
    setDisembarkMode(false);
    const ship = fresh.units.find((u) => u.id === fresh.selectedUnitId);
    if (ship) setFocusRequest({ x: ship.x, y: ship.y, seq: Date.now() });
    flash(`Bonne expédition, noble seigneur !`);
  };

  const handleContinue = () => {
    const saved = loadAutoSave();
    if (!saved) return;
    soundEngine.unlock();
    soundEngine.playParchment();
    setGame(saved);
    setScreen('playing');
    setModal(null);
    setDisembarkMode(false);
  };

  const selectedUnit = useMemo(() => {
    if (!game) return null;
    return game.units.find((u) => u.id === game.selectedUnitId && u.location === 'map') ?? null;
  }, [game]);

  const handleSelectTile = (tx: number, ty: number) => {
    if (!game) return;
    soundEngine.unlock();
    const tile = game.tiles[ty][tx];

    if (disembarkMode && selectedUnit && UNIT_DEFS[selectedUnit.type].isShip) {
      const passengers = getPassengers(game, selectedUnit.id);
      if (passengers[0]) {
        const res = disembarkUnit(cloneState(game), passengers[0].id, tx, ty);
        if (res.ok) {
          soundEngine.playHammer();
          mutate((d) => { disembarkUnit(d, passengers[0].id, tx, ty); });
          setDisembarkMode(false);
          flash(res.message);
          return;
        }
        flash(res.message);
        return;
      }
    }

    if (
      selectedUnit &&
      selectedUnit.owner === game.config.kingdomId &&
      selectedUnit.moves > 0 &&
      Math.abs(tx - selectedUnit.x) <= 1 &&
      Math.abs(ty - selectedUnit.y) <= 1 &&
      !(tx === selectedUnit.x && ty === selectedUnit.y)
    ) {
      const targetShip = game.units.find(
        (u) => u.owner === game.config.kingdomId && UNIT_DEFS[u.type].isShip && u.location === 'map' && u.x === tx && u.y === ty
      );
      if (!UNIT_DEFS[selectedUnit.type].isShip && targetShip) {
        mutate((d) => {
          const r = boardShip(d, selectedUnit.id, targetShip.id);
          flash(r.message);
        });
        soundEngine.playParchment();
        return;
      }

      const probe = cloneState(game);
      const res = moveUnit(probe, selectedUnit.id, tx, ty);
      if (res.ok) {
        if (res.message.includes('triomphe') || res.message.includes('Escarmouche')) {
          soundEngine.playSword();
        } else {
          soundEngine.playParchment();
        }
        setGame(probe);
        autoSave(probe);
        setHasAutoSave(true);
        flash(res.message);
        return;
      }
    }

    const unitHere = game.units.find(
      (u) => u.owner === game.config.kingdomId && u.location === 'map' && !u.aboardShipId && u.x === tx && u.y === ty
    );
    if (unitHere) {
      mutate((d) => { d.selectedUnitId = unitHere.id; }, false);
      setDisembarkMode(false);
      soundEngine.playParchment();
      return;
    }

    if (tile.bastionId) {
      const b = game.bastions.find((x) => x.id === tile.bastionId && x.owner === game.config.kingdomId);
      if (b) {
        mutate((d) => { d.activeBastionId = b.id; }, false);
        soundEngine.playParchment();
        return;
      }
    }

    if (tile.nativeVillageId && tile.explored) {
      mutate((d) => { d.activeVillageId = tile.nativeVillageId!; }, false);
      soundEngine.playParchment();
    }
  };

  const handleEndTurn = useCallback(() => {
    soundEngine.playTurnBell();
    mutate((d) => {
      endTurn(d);
      if (d.lastNotice) flash(d.lastNotice);
    });
    setDisembarkMode(false);
  }, [mutate, flash]);

  const handleNextUnit = useCallback(() => {
    if (!game) return;
    const next = getNextActiveUnit(game);
    if (next) {
      mutate((d) => { d.selectedUnitId = next.id; }, false);
      setFocusRequest({ x: next.x, y: next.y, seq: Date.now() });
      setDisembarkMode(false);
    } else {
      flash('Toutes vos unités ont agi ce tour.');
    }
  }, [game, mutate, flash]);

  useEffect(() => {
    if (screen !== 'playing' || !game) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setModal(null);
        setDisembarkMode(false);
        mutate((d) => { d.activeBastionId = null; d.activeVillageId = null; }, false);
        return;
      }
      if (modal || game.activeBastionId || game.activeDungeon || game.activeRoyalDemand || game.activeVillageId) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleEndTurn();
      } else if (e.key === ' ') {
        e.preventDefault();
        handleNextUnit();
      } else if (e.key.toLowerCase() === 'b' && selectedUnit) {
        mutate((d) => { const r = foundBastion(d, selectedUnit.id); flash(r.message); });
      } else if (e.key.toLowerCase() === 'f' && selectedUnit) {
        mutate((d) => {
          const u = d.units.find((x) => x.id === selectedUnit.id);
          if (u) { u.fortified = true; u.moves = 0; flash(`${u.name} se fortifie.`); }
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, game, modal, selectedUnit, handleEndTurn, handleNextUnit, mutate, flash]);

  const activeBastion = game?.bastions.find((b) => b.id === game.activeBastionId) ?? null;

  return (
    <div style={{ width: '100%', height: '100%' }}>
      {screen === 'title' && (
        <TitleScreen
          hasAutoSave={hasAutoSave}
          muted={muted}
          isInstalled={isInstalled}
          canNativeInstall={Boolean(deferredPrompt)}
          onToggleMute={handleToggleMute}
          onNewGame={() => { soundEngine.unlock(); soundEngine.playParchment(); setScreen('select'); }}
          onContinue={handleContinue}
          onInstall={handleInstallClick}
          onOpenLoad={() => { soundEngine.unlock(); setModal('save'); }}
          onOpenGrimoire={() => { soundEngine.unlock(); setModal('grimoire'); }}
        />
      )}

      {screen === 'select' && (
        <KingdomSelect
          onBack={() => setScreen('title')}
          onStart={handleStartNew}
        />
      )}

      {screen === 'playing' && game && (
        <div className="game-shell">
          <MapCanvas
            state={game}
            disembarkMode={disembarkMode}
            onSelectTile={handleSelectTile}
            focusRequest={focusRequest}
          />
          <HudOverlay
            state={game}
            muted={muted}
            isInstalled={isInstalled}
            disembarkMode={disembarkMode}
            selectedUnit={selectedUnit}
            onToggleMute={handleToggleMute}
            onInstall={handleInstallClick}
            onOpenOldWorld={() => { soundEngine.playParchment(); setModal('old_world'); }}
            onOpenCouncil={() => { soundEngine.playParchment(); setModal('council'); }}
            onOpenBastionList={() => { soundEngine.playParchment(); setModal('bastions'); }}
            onOpenGrimoire={() => { soundEngine.playParchment(); setModal('grimoire'); }}
            onOpenSave={() => { soundEngine.playParchment(); setModal('save'); }}
            onDeclareIndependence={() => {
              soundEngine.playHorn();
              mutate((d) => { const r = declareIndependence(d); flash(r.message); });
            }}
            onFoundBastion={() => {
              if (!selectedUnit) return;
              soundEngine.playHammer();
              mutate((d) => { const r = foundBastion(d, selectedUnit.id); flash(r.message); });
            }}
            onOpenBastionOnTile={() => {
              if (!selectedUnit) return;
              const tile = game.tiles[selectedUnit.y]?.[selectedUnit.x];
              if (tile?.bastionId) mutate((d) => { d.activeBastionId = tile.bastionId!; }, false);
            }}
            onMergeIntoBastion={() => {
              if (!selectedUnit) return;
              const tile = game.tiles[selectedUnit.y]?.[selectedUnit.x];
              if (tile?.bastionId) {
                soundEngine.playHammer();
                mutate((d) => { const r = mergeUnitIntoBastion(d, selectedUnit.id, tile.bastionId!); flash(r.message); });
              }
            }}
            onToggleDisembark={() => setDisembarkMode((v) => !v)}
            onSailOldWorld={() => {
              if (!selectedUnit) return;
              soundEngine.playParchment();
              mutate((d) => { const r = sailToOldWorld(d, selectedUnit.id); flash(r.message); });
            }}
            onPioneerAction={(act) => {
              if (!selectedUnit) return;
              soundEngine.playHammer();
              mutate((d) => { const r = pioneerImproveTile(d, selectedUnit.id, act); flash(r.message); });
            }}
            onFortify={() => {
              if (!selectedUnit) return;
              mutate((d) => {
                const u = d.units.find((x) => x.id === selectedUnit.id);
                if (u) { u.fortified = true; u.moves = 0; flash(`${u.name} se fortifie.`); }
              });
            }}
            onNextUnit={handleNextUnit}
            onEndTurn={handleEndTurn}
          />

          <TutorialOverlay
            state={game}
            onStartGuide={() => {
              soundEngine.playParchment();
              mutate((d) => { d.tutorialStep = 1; });
            }}
            onAdvanceStep={() => {
              soundEngine.playParchment();
              mutate((d) => { d.tutorialStep = Math.min(7, d.tutorialStep + 1); });
            }}
            onSkip={() => {
              mutate((d) => { d.tutorialStep = 7; });
            }}
          />

          {notice && <div className="toast-notice">{notice}</div>}

          {activeBastion && (
            <BastionModal
              state={game}
              bastion={activeBastion}
              onClose={() => mutate((d) => { d.activeBastionId = null; }, false)}
              onAssign={(colId, a) => {
                soundEngine.playParchment();
                mutate((d) => { assignColonist(d, activeBastion.id, colId, a); });
              }}
              onAutoAssign={() => {
                soundEngine.playHammer();
                mutate((d) => { autoAssignBastion(d, activeBastion.id); flash('Affectations optimisées !'); });
              }}
              onSetConstruction={(t, id) => {
                soundEngine.playHammer();
                mutate((d) => { const r = setBastionConstruction(d, activeBastion.id, t, id); flash(r.message); });
              }}
              onRushConstruction={() => {
                soundEngine.playGold();
                mutate((d) => { const r = rushConstruction(d, activeBastion.id); flash(r.message); });
              }}
              onMobilize={(colId, asType) => {
                soundEngine.playSword();
                mutate((d) => { const r = mobilizeColonist(d, activeBastion.id, colId, asType); flash(r.message); });
              }}
              onTransferCargo={(unitId, good, dir) => {
                soundEngine.playParchment();
                mutate((d) => { const r = transferCargo(d, activeBastion.id, unitId, good, dir); flash(r.message); });
              }}
            />
          )}

          {modal === 'old_world' && (
            <OldWorldModal
              state={game}
              onClose={() => setModal(null)}
              onTrade={(shipId, good, act) => {
                soundEngine.playGold();
                mutate((d) => { const r = oldWorldTrade(d, shipId, good, act); flash(r.message); });
              }}
              onRecruit={(kind, val, shipId) => {
                soundEngine.playGold();
                mutate((d) => { const r = oldWorldRecruit(d, kind, val, shipId); flash(r.message); });
              }}
              onDepart={(shipId) => {
                soundEngine.playHorn();
                mutate((d) => { const r = sailToNewWorld(d, shipId); flash(r.message); });
              }}
            />
          )}

          {modal === 'council' && (
            <CouncilModal
              state={game}
              onClose={() => setModal(null)}
              onSelectHero={(hid) => {
                soundEngine.playParchment();
                mutate((d) => { const r = selectNextHero(d, hid); flash(r.message); });
              }}
            />
          )}

          {modal === 'bastions' && (
            <BastionListModal
              state={game}
              onClose={() => setModal(null)}
              onOpenBastion={(id) => {
                setModal(null);
                mutate((d) => { d.activeBastionId = id; }, false);
              }}
            />
          )}

          {game.activeDungeon && (
            <DungeonModal
              state={game}
              onChoose={(cid) => {
                soundEngine.playGold();
                mutate((d) => { resolveDungeonChoice(d, cid); });
              }}
              onClose={() => mutate((d) => { d.activeDungeon = null; })}
            />
          )}

          {game.activeRoyalDemand && (
            <RoyalDemandModal
              state={game}
              onDecide={(accept) => {
                soundEngine.playHorn();
                mutate((d) => { const r = resolveRoyalDemand(d, accept); flash(r.message); });
              }}
            />
          )}

          {game.activeVillageId && (
            <VillageModal
              state={game}
              onClose={() => mutate((d) => { d.activeVillageId = null; }, false)}
              onAction={(act) => {
                soundEngine.playGold();
                mutate((d) => { const r = interactNativeVillage(d, game.activeVillageId!, act); flash(r.message); });
              }}
            />
          )}

          {(game.phase === 'victory' || game.phase === 'defeat') && (
            <EndGameModal
              state={game}
              onReplay={() => setScreen('select')}
              onTitle={() => setScreen('title')}
            />
          )}
        </div>
      )}

      {modal === 'grimoire' && (
        <GrimoireModal
          onClose={() => setModal(null)}
          onRestartTutorial={screen === 'playing' && game ? () => {
            setModal(null);
            mutate((d) => {
              d.config.tutorialEnabled = true;
              d.tutorialStep = 0;
            });
          } : undefined}
        />
      )}

      {modal === 'install' && (
        <InstallModal
          canNativeInstall={Boolean(deferredPrompt)}
          onNativeInstall={() => { void triggerNativeInstall(); }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'save' && (
        <SaveLoadModal
          state={screen === 'playing' ? game : null}
          onClose={() => setModal(null)}
          onSaveSlot={(slot) => {
            if (!game) return;
            saveToSlot(slot, game);
            soundEngine.playParchment();
            flash(`Partie sauvegardée sur le Parchemin ${slot}.`);
            setModal(null);
          }}
          onLoadSlot={(slot) => {
            const loaded = loadFromSlot(slot);
            if (!loaded) return;
            soundEngine.playHorn();
            setGame(loaded);
            setScreen('playing');
            setModal(null);
            flash(`Parchemin ${slot} chargé.`);
          }}
          onExport={() => {
            if (game) exportSaveJson(game);
          }}
          onImport={(raw) => {
            const parsed = parseImportedSave(raw);
            if (!parsed) {
              flash('Fichier de sauvegarde invalide.');
              return;
            }
            setGame(parsed);
            autoSave(parsed);
            setHasAutoSave(true);
            setScreen('playing');
            setModal(null);
            flash('Partie importée avec succès !');
          }}
          onReturnTitle={screen === 'playing' ? () => { setModal(null); setScreen('title'); } : undefined}
        />
      )}
    </div>
  );
};
export default App;
