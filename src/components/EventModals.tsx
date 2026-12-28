import React, { useRef, useState } from 'react';
import { BookOpen, Castle, Check, Copy, Download, Flame, Monitor, RotateCcw, Save, Share, Shield, Smartphone, Trophy, Upload, Users, X } from 'lucide-react';
import { DUNGEON_EVENTS, KINGDOMS, SPECIALTY_LABELS, TRIBE_META } from '../game/constants';
import { getResourceIconUrl } from '../game/sprites';
import { listSaveSlots } from '../game/storage';
import type { GameState } from '../game/types';

export const DungeonModal: React.FC<{
  state: GameState;
  onChoose: (choiceId: string) => void;
  onClose: () => void;
}> = ({ state, onChoose, onClose }) => {
  const modal = state.activeDungeon;
  if (!modal) return null;
  const ev = DUNGEON_EVENTS.find((e) => e.id === modal.eventId);
  if (!ev) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-shell narrow parchment-panel" role="dialog" aria-label={ev.title}>
        <div className="modal-banner" style={{ backgroundImage: "url('./art/scenes/dungeon-ruins.jpg')" }}>
          <h2 className="font-display" style={{ margin: 0, color: '#fff3d1', fontSize: '1.3rem' }}>
            {ev.title}
          </h2>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="font-serif" style={{ margin: 0, fontSize: '1.05rem', lineHeight: 1.5 }}>
            {ev.description}
          </p>
          {modal.resolvedText ? (
            <>
              <div className="card-soft" style={{ borderColor: 'var(--emerald)', background: 'rgba(46,130,89,0.12)', fontWeight: 600 }}>
                {modal.resolvedText}
              </div>
              <button className="btn-gold" onClick={onClose}>
                Reprendre l'expédition
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ev.choices.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onChoose(c.id)}
                  className="card-soft"
                  style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 3, borderWidth: 1.5, borderColor: 'var(--gold-dark)' }}
                >
                  <span className="font-display" style={{ fontWeight: 700, fontSize: '0.9rem' }}>{c.label}</span>
                  <span className="font-serif" style={{ fontSize: '0.9rem', color: 'var(--ink-soft)' }}>{c.flavor}</span>
                  <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--emerald)' }}>{c.riskNote}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const RoyalDemandModal: React.FC<{
  state: GameState;
  onDecide: (accept: boolean) => void;
}> = ({ state, onDecide }) => {
  const demand = state.activeRoyalDemand;
  if (!demand) return null;
  return (
    <div className="modal-overlay">
      <div className="modal-shell narrow parchment-panel" role="dialog" aria-label={demand.title}>
        <div style={{ display: 'flex', gap: 14, padding: 18, alignItems: 'center', flexWrap: 'wrap' }}>
          <img
            src="./art/portraits/high-king.jpg"
            alt="Le Haut-Roi"
            style={{ width: 112, height: 148, objectFit: 'cover', objectPosition: 'center 20%', borderRadius: 10, border: '2px solid var(--gold-dark)', flexShrink: 0 }}
          />
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 className="font-display" style={{ margin: '0 0 6px', fontSize: '1.25rem', color: 'var(--crimson)' }}>
              {demand.title}
            </h2>
            <p className="font-serif" style={{ margin: 0, fontSize: '1rem', lineHeight: 1.45 }}>
              {demand.message}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, padding: '0 18px 18px', flexWrap: 'wrap' }}>
          <button className="btn-wood" style={{ flex: 1 }} onClick={() => onDecide(true)}>
            Accepter l'édit royal
          </button>
          <button className="btn-crimson" style={{ flex: 1 }} onClick={() => onDecide(false)}>
            <Flame size={16} /> Révolte du Port ! (+40 Liberté)
          </button>
        </div>
      </div>
    </div>
  );
};

export const VillageModal: React.FC<{
  state: GameState;
  onAction: (action: 'gift' | 'trade' | 'learn' | 'raid') => void;
  onClose: () => void;
}> = ({ state, onAction, onClose }) => {
  const v = state.villages.find((x) => x.id === state.activeVillageId);
  if (!v) return null;
  const meta = TRIBE_META[v.tribe];
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-shell narrow parchment-panel" role="dialog" aria-label={v.name}>
        <div className="modal-banner" style={{ backgroundImage: "url('./art/scenes/native-diplomacy.jpg')" }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, color: '#fff3d1', fontSize: '1.3rem' }}>{v.name}</h2>
            <div style={{ fontSize: '0.8rem', color: '#f3e1b4' }}>
              {meta.label} · Relations : {v.relation}/100
            </div>
          </div>
          <button className="btn-wood" style={{ minHeight: 38, minWidth: 38, padding: 0 }} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="font-serif" style={{ fontSize: '0.98rem' }}>
            Ce clan maîtrise le savoir de <strong>{SPECIALTY_LABELS[v.specialtyTaught]}</strong>. Entretenez de bonnes relations pour commercer ou instruire vos colons.
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button className="btn-emerald" disabled={state.gold < 75} onClick={() => onAction('gift')}>
              Offrir présent (75 or)
            </button>
            <button className="btn-gold" disabled={v.relation < 35 || v.tradedThisTurn} onClick={() => onAction('trade')}>
              Troquer (relations ≥ 35)
            </button>
            <button className="btn-wood" disabled={v.relation < 55} onClick={() => onAction('learn')}>
              Apprendre le métier (≥ 55)
            </button>
            <button className="btn-crimson" onClick={() => onAction('raid')}>
              Piller le village
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const BastionListModal: React.FC<{
  state: GameState;
  onOpenBastion: (id: string) => void;
  onClose: () => void;
}> = ({ state, onOpenBastion, onClose }) => {
  const mine = state.bastions.filter((b) => b.owner === state.config.kingdomId);
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-shell narrow parchment-panel">
        <div className="modal-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: '1.25rem' }}>
              <Castle size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Vos Bastions ({mine.length})
            </h2>
            <button className="btn-wood" style={{ minHeight: 38, minWidth: 38, padding: 0 }} onClick={onClose}>
              <X size={18} />
            </button>
          </div>
          {mine.length === 0 ? (
            <p className="font-serif">Aucun bastion fondé pour le moment. Débarquez sur la côte et appuyez sur « Fonder ».</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {mine.map((b) => (
                <button
                  key={b.id}
                  onClick={() => onOpenBastion(b.id)}
                  className="card-soft"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', gap: 10 }}
                >
                  <div>
                    <div className="font-display" style={{ fontWeight: 700 }}>{b.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 3 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Users size={13} /> {b.colonists.length}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Flame size={13} color="#a0601a" /> {b.libertyPercent}%
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <img src={getResourceIconUrl('planks')} alt="Planches" width={16} height={16} style={{ borderRadius: 3 }} /> {b.stock.planks}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <img src={getResourceIconUrl('weapons')} alt="Armes" width={16} height={16} style={{ borderRadius: 3 }} /> {b.stock.weapons}
                      </span>
                    </div>
                  </div>
                  <span className="btn-gold" style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.76rem' }}>Ouvrir</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const GrimoireModal: React.FC<{ onClose: () => void; onRestartTutorial?: () => void }> = ({ onClose, onRestartTutorial }) => {
  const [tab, setTab] = useState<'bases' | 'econ' | 'roi' | 'heros'>('bases');
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-shell narrow parchment-panel" role="dialog" aria-label="Grimoire des Règles">
        <div className="modal-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: '1.25rem' }}>
              <BookOpen size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Grimoire des Règles
            </h2>
            <button className="btn-wood" style={{ minHeight: 38, minWidth: 38, padding: 0 }} onClick={onClose}>
              <X size={18} />
            </button>
          </div>

          <div className="tabs-row">
            <button className={`tab-btn ${tab === 'bases' ? 'active' : ''}`} onClick={() => setTab('bases')}>Bases</button>
            <button className={`tab-btn ${tab === 'econ' ? 'active' : ''}`} onClick={() => setTab('econ')}>Bastions</button>
            <button className={`tab-btn ${tab === 'roi' ? 'active' : ''}`} onClick={() => setTab('roi')}>Commerce & Roi</button>
            <button className={`tab-btn ${tab === 'heros' ? 'active' : ''}`} onClick={() => setTab('heros')}>Donjons & Victoire</button>
          </div>

          <div className="font-serif" style={{ fontSize: '1rem', lineHeight: 1.55 }}>
            {tab === 'bases' && (
              <>
                <p><strong>Votre mission :</strong> Explorez les rivages d'Aethelgard, fondez des bastions prospères, commercez avec l'Ancien Continent puis proclamez l'indépendance pour vaincre l'Armada Royale.</p>
                <p><strong>Navigation :</strong> Glissez sur la carte pour l'explorer, pincez ou utilisez la molette pour zoomer. Touchez une unité puis une case dorée pour avancer. Sur PC : <em>Espace</em> (unité suivante), <em>B</em> (fonder), <em>F</em> (fortifier), <em>Entrée</em> (fin de tour).</p>
              </>
            )}
            {tab === 'econ' && (
              <>
                <p>Chaque colon produit soit sur l'une des <strong>8 cases</strong> entourant le bastion (Vivres, Bois, Fer, Herbes, Cuirs), soit dans un <strong>atelier</strong> (Planches, Armes, Potions, Capes, Flamme de Liberté, Renommée).</p>
                <p>Chaque habitant consomme <strong>2 vivres par tour</strong>. Un surplus remplit la jauge de croissance et fait naître un nouveau colon à 100.</p>
                <p>Sur téléphone, touchez un colon puis touchez une case ou un atelier ; sur ordinateur, le glisser-déposer fonctionne aussi. Le bouton <em>Conseillé</em> optimise tout en un geste.</p>
              </>
            )}
            {tab === 'roi' && (
              <>
                <p>Amenez vos navires à la bordure est (<em>Haute Mer</em>) et choisissez <strong>Vers Port</strong> pour rallier le Grand Port de l'Ancien Continent. Vendez-y vos productions (Potions, Capes, Armes, Reliques) et recrutez de nouveaux colons ou navires.</p>
                <p>Le Haut-Roi augmente régulièrement ses impôts. Vous pouvez céder… ou déclencher une <strong>Révolte du Port</strong> (+40 Flammes de Liberté, +8 % Indépendance) au prix d'un boycott sur une ressource.</p>
              </>
            )}
            {tab === 'heros' && (
              <>
                <p>Explorez les <strong>ruines lumineuses</strong> avec vos unités terrestres : chaque donjon propose un choix narratif offrant or, reliques, cartes, alliés ou bénédictions.</p>
                <p>Les <strong>Flammes de Liberté</strong> produites par vos bardes rallient les 12 Héros Légendaires du Conseil.</p>
                <p>Dès que votre sentiment d'indépendance atteint <strong>50 %</strong>, proclamez l'Indépendance et repoussez toutes les vagues de l'Armada Royale pour entrer dans la légende !</p>
              </>
            )}
          </div>

          {onRestartTutorial && (
            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn-gold" style={{ minHeight: 38, fontSize: '0.78rem' }} onClick={onRestartTutorial}>
                Relancer le tutoriel
              </button>
            </div>
          )}

          <div style={{ marginTop: 16, paddingTop: 10, borderTop: '1px solid rgba(140,98,32,0.32)', fontSize: '0.72rem', color: 'var(--ink-soft)', lineHeight: 1.4 }}>
            <strong>Crédits artistiques :</strong> Peintures de maîtres en libre accès (CC0 — Rijksmuseum Amsterdam, Cleveland Museum of Art, Victoria &amp; Albert Museum). Modèles et icônes médiévaux : FeudalWars (CC0), Bleed, Ravenmore &amp; J.W. Bjerk (CC-BY), Unknown Horizons (CC-BY-SA).
          </div>
        </div>
      </div>
    </div>
  );
};

export const SaveLoadModal: React.FC<{
  state: GameState | null;
  onSaveSlot: (slot: 1 | 2 | 3) => void;
  onLoadSlot: (slot: 1 | 2 | 3) => void;
  onExport: () => void;
  onImport: (raw: string) => void;
  onReturnTitle?: () => void;
  onClose: () => void;
}> = ({ state, onSaveSlot, onLoadSlot, onExport, onImport, onReturnTitle, onClose }) => {
  const slots = listSaveSlots();
  const fileRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-shell narrow parchment-panel" role="dialog" aria-label="Parchemins de sauvegarde">
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: '1.2rem' }}>
              <Save size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Parchemins de Sauvegarde
            </h2>
            <button className="btn-wood" style={{ minHeight: 38, minWidth: 38, padding: 0 }} onClick={onClose}>
              <X size={18} />
            </button>
          </div>

          {([1, 2, 3] as const).map((slot, i) => {
            const sum = slots[i];
            return (
              <div key={slot} className="card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div className="font-display" style={{ fontWeight: 700, fontSize: '0.86rem' }}>Parchemin {slot}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-soft)' }}>
                    {sum ? `${KINGDOMS[sum.kingdomId].name} · Tour ${sum.turn} (${sum.year}) · ${sum.bastions} bastion(s)` : 'Emplacement vierge'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {state && (
                    <button className="btn-gold" style={{ minHeight: 36, fontSize: '0.74rem' }} onClick={() => onSaveSlot(slot)}>
                      Sauver
                    </button>
                  )}
                  <button className="btn-wood" disabled={!sum} style={{ minHeight: 36, fontSize: '0.74rem' }} onClick={() => onLoadSlot(slot)}>
                    Charger
                  </button>
                </div>
              </div>
            );
          })}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            {state && (
              <button className="btn-wood" style={{ flex: 1 }} onClick={onExport}>
                <Download size={15} /> Exporter la partie
              </button>
            )}
            <button className="btn-wood" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>
              <Upload size={15} /> Importer un fichier
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                f.text().then(onImport);
              }}
            />
          </div>

          {onReturnTitle && (
            <button className="btn-crimson" onClick={onReturnTitle}>
              Retourner à l'écran titre
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const EndGameModal: React.FC<{
  state: GameState;
  onReplay: () => void;
  onTitle: () => void;
}> = ({ state, onReplay, onTitle }) => {
  const victory = state.phase === 'victory';
  return (
    <div className="modal-overlay">
      <div className="modal-shell narrow parchment-panel" role="dialog" aria-label={victory ? 'Victoire' : 'Défaite'}>
        <div
          className="modal-banner"
          style={{
            height: 150,
            backgroundImage: victory ? "url('./art/scenes/victory-banner.jpg')" : "url('./art/scenes/dungeon-ruins.jpg')",
          }}
        >
          <h2 className="font-display" style={{ margin: 0, color: '#fff3d1', fontSize: '1.6rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            {victory ? <Trophy size={24} color="#f2cf78" /> : <Shield size={24} />}
            {victory ? 'Gloire aux Terres Libres !' : 'L’Expédition s’éteint…'}
          </h2>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="font-serif" style={{ margin: 0, fontSize: '1.08rem' }}>{state.endReason}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, fontSize: '0.84rem' }}>
            <div className="card-soft"><strong>Score :</strong> {state.score}</div>
            <div className="card-soft"><strong>Tours joués :</strong> {state.turn}</div>
            <div className="card-soft"><strong>Donjons explorés :</strong> {state.stats.dungeonsExplored}</div>
            <div className="card-soft"><strong>Batailles gagnées :</strong> {state.stats.battlesWon}</div>
            <div className="card-soft"><strong>Or amassé :</strong> {state.stats.goldEarned}</div>
            <div className="card-soft"><strong>Héros ralliés :</strong> {state.recruitedHeroIds.length}/12</div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn-gold" style={{ flex: 1 }} onClick={onReplay}>
              <RotateCcw size={16} /> Nouvelle Expédition
            </button>
            <button className="btn-wood" style={{ flex: 1 }} onClick={onTitle}>
              Écran Titre
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const InstallModal: React.FC<{
  canNativeInstall: boolean;
  onNativeInstall: () => void;
  onClose: () => void;
}> = ({ canNativeInstall, onNativeInstall, onClose }) => {
  const [copied, setCopied] = useState(false);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const device: 'ios' | 'android' | 'desktop' =
    /iphone|ipad|ipod/.test(ua) ? 'ios' : /android/.test(ua) ? 'android' : 'desktop';
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopy = () => {
    if (navigator.clipboard && shareUrl) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2600);
      }).catch(() => undefined);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-shell narrow parchment-panel" role="dialog" aria-label="Installer le jeu">
        <div className="modal-banner" style={{ backgroundImage: "url('./art/scenes/title-hero.jpg')" }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, color: '#fff3d1', fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Download size={20} color="#f2cf78" />
              Installer le jeu
            </h2>
            <div style={{ fontSize: '0.8rem', color: '#f3e1b4', marginTop: 4 }}>
              Retrouvez l'icône des Marches d'Aethelgard en plein écran sur votre appareil.
            </div>
          </div>
          <button className="btn-wood" style={{ minHeight: 38, minWidth: 38, padding: 0 }} onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {canNativeInstall && (
            <button className="btn-gold pulse-gold" style={{ width: '100%' }} onClick={onNativeInstall}>
              <Download size={18} /> Installer maintenant
            </button>
          )}

          <div
            className="card-soft"
            style={{
              borderColor: device === 'ios' ? 'var(--crimson)' : undefined,
              borderWidth: device === 'ios' ? 2 : 1,
              background: device === 'ios' ? '#fff4d4' : undefined,
            }}
          >
            <div className="font-display" style={{ fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Smartphone size={15} /> iPhone & iPad (Safari) {device === 'ios' ? '· Votre appareil' : ''}
            </div>
            <div className="font-serif" style={{ fontSize: '0.96rem', lineHeight: 1.45 }}>
              1) Touchez le bouton <strong>Partager</strong> <Share size={13} style={{ verticalAlign: 'middle' }} /> en bas de Safari.<br />
              2) Choisissez <strong>Sur l'écran d'accueil</strong>, puis <strong>Ajouter</strong>.
            </div>
          </div>

          <div
            className="card-soft"
            style={{
              borderColor: device === 'android' ? 'var(--crimson)' : undefined,
              borderWidth: device === 'android' ? 2 : 1,
              background: device === 'android' ? '#fff4d4' : undefined,
            }}
          >
            <div className="font-display" style={{ fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Smartphone size={15} /> Android (Chrome) {device === 'android' ? '· Votre appareil' : ''}
            </div>
            <div className="font-serif" style={{ fontSize: '0.96rem', lineHeight: 1.45 }}>
              Touchez le menu <strong>⋮</strong> en haut à droite, puis <strong>Installer l'application</strong> (ou <strong>Ajouter à l'écran d'accueil</strong>).
            </div>
          </div>

          <div
            className="card-soft"
            style={{
              borderColor: device === 'desktop' ? 'var(--crimson)' : undefined,
              borderWidth: device === 'desktop' ? 2 : 1,
              background: device === 'desktop' ? '#fff4d4' : undefined,
            }}
          >
            <div className="font-display" style={{ fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Monitor size={15} /> Ordinateur (Chrome / Edge) {device === 'desktop' ? '· Votre appareil' : ''}
            </div>
            <div className="font-serif" style={{ fontSize: '0.96rem', lineHeight: 1.45 }}>
              Cliquez sur l'icône d'installation située à droite de la barre d'adresse.
            </div>
          </div>

          <div className="card-soft" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', wordBreak: 'break-all' }}>
              {shareUrl}
            </div>
            <button className={copied ? 'btn-emerald' : 'btn-wood'} onClick={handleCopy}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Lien copié !' : 'Copier le lien du jeu'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
