import React, { useState } from 'react';
import { Anchor, Coins, Compass, Crown, Ship, UserPlus, X } from 'lucide-react';
import {
  KINGDOMS,
  RESOURCE_LIST,
  RESOURCES,
  SPECIALTY_HIRE_COST,
  SPECIALTY_LABELS,
  UNIT_DEFS,
} from '../game/constants';
import { getPassengers, getShipSlotsUsed } from '../game/engine';
import { getResourceIconUrl, getSpecialtyPortraitUrl, getUnitSpriteUrl } from '../game/sprites';
import type { GameState, GoodId, SpecialtyId, UnitType } from '../game/types';

interface OldWorldModalProps {
  state: GameState;
  onClose: () => void;
  onTrade: (shipId: string, good: GoodId, action: 'sell' | 'buy') => void;
  onRecruit: (kind: 'dock' | 'specialist' | 'ship', value: number | SpecialtyId | UnitType, shipId?: string) => void;
  onDepart: (shipId: string) => void;
}

const HIRE_SPECS: SpecialtyId[] = ['farmer', 'lumberjack', 'miner', 'herbalist', 'carpenter', 'blacksmith', 'alchemist', 'tanner', 'bard'];

export const OldWorldModal: React.FC<OldWorldModalProps> = ({
  state,
  onClose,
  onTrade,
  onRecruit,
  onDepart,
}) => {
  const docked = state.units.filter((u) => u.owner === state.config.kingdomId && u.location === 'old_world');
  const sailing = state.units.filter(
    (u) => u.owner === state.config.kingdomId && (u.location === 'to_old_world' || u.location === 'to_new_world')
  );
  const [shipId, setShipId] = useState<string>(docked[0]?.id ?? '');
  const activeShip = docked.find((u) => u.id === shipId) ?? docked[0];
  const k = KINGDOMS[state.config.kingdomId];

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-shell parchment-panel" role="dialog" aria-label="Grand Port de l'Ancien Continent">
        <div className="modal-banner" style={{ backgroundImage: "url('./art/scenes/old-world-harbor.jpg')" }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, color: '#fff3d1', fontSize: 'clamp(1.15rem, 3vw, 1.6rem)' }}>
              Grand Port de l'Ancien Continent
            </h2>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4, fontSize: '0.8rem', color: '#f3e1b4' }}>
              <span><Coins size={13} style={{ verticalAlign: 'middle' }} /> {state.gold} or</span>
              <span><Crown size={13} style={{ verticalAlign: 'middle' }} /> Taxe royale : {state.oldWorld.taxRate}%</span>
              <span>Renommée : {state.oldWorld.renownProgress}/{state.oldWorld.renownNeeded}</span>
            </div>
          </div>
          <button className="btn-wood" style={{ minHeight: 38, minWidth: 38, padding: 0 }} onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {state.independenceDeclared && (
            <div className="card-soft" style={{ borderColor: 'var(--crimson)', background: 'rgba(125,30,36,0.12)', fontWeight: 600 }}>
              Le Haut-Roi a fermé ses ports à vos navires durant la Guerre d'Indépendance.
            </div>
          )}

          {/* Fleet */}
          <div className="card-soft">
            <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
              <Ship size={15} style={{ verticalAlign: 'middle', marginRight: 5 }} />
              Flotte au Port ({docked.length}) & En Mer ({sailing.length})
            </h3>
            {docked.length === 0 && sailing.length === 0 ? (
              <p className="font-serif" style={{ margin: 0, fontSize: '0.92rem' }}>
                Amenez un navire jusqu'à la Haute Mer (bord est de la carte) pour rallier les quais royaux.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {docked.map((u) => (
                  <div key={u.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, padding: 8, borderRadius: 8, background: activeShip?.id === u.id ? '#fff1cb' : 'rgba(255,255,255,0.55)', border: '1px solid rgba(140,98,32,0.4)' }}>
                    <button onClick={() => setShipId(u.id)} style={{ textAlign: 'left', flex: 1, display: 'flex', alignItems: 'center', gap: 10 }}>
                      <img src={getUnitSpriteUrl(u.type, k.color, k.accent)} alt="" width={44} height={44} />
                      <div>
                        <div className="font-display" style={{ fontWeight: 700, fontSize: '0.84rem' }}>{u.name}</div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--ink-soft)' }}>
                          Cales : {getShipSlotsUsed(state, u)}/{u.cargoCapacity} · {getPassengers(state, u.id).length} passager(s)
                        </div>
                      </div>
                    </button>
                    <button className="btn-emerald" style={{ minHeight: 38, fontSize: '0.76rem' }} onClick={() => onDepart(u.id)}>
                      <Compass size={14} /> Repartir (2 t)
                    </button>
                  </div>
                ))}
                {sailing.map((u) => (
                  <div key={u.id} style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', padding: '4px 8px' }}>
                    <Anchor size={12} style={{ verticalAlign: 'middle' }} /> {u.name} — {u.location === 'to_old_world' ? 'Vers le Grand Port' : 'Vers les Marches'} ({u.voyageTurns} tour(s))
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Illustrated Market */}
          <div>
            <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
              Marché Royal
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 8 }}>
              {RESOURCE_LIST.map((g) => {
                const r = RESOURCES[g];
                const price = state.oldWorld.marketPrices[g];
                const boycotted = state.oldWorld.boycottedGoods.includes(g);
                const aboard = activeShip?.cargo[g] ?? 0;
                return (
                  <div key={g} className="card-soft" style={{ padding: 9, opacity: boycotted ? 0.55 : 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', fontWeight: 700, gap: 6 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <img src={getResourceIconUrl(g)} alt="" width={24} height={24} />
                        {r.label}
                      </span>
                      <span style={{ color: 'var(--gold-dark)' }}>{price} or</span>
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--ink-soft)', margin: '3px 0 6px' }}>
                      {boycotted ? 'Boycotté par le Roi' : `À bord : ${aboard}`}
                    </div>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button
                        className="btn-gold"
                        style={{ flex: 1, minHeight: 32, padding: '4px 8px', fontSize: '0.72rem' }}
                        disabled={!activeShip || boycotted || aboard <= 0}
                        onClick={() => activeShip && onTrade(activeShip.id, g, 'sell')}
                      >
                        Vendre
                      </button>
                      <button
                        className="btn-wood"
                        style={{ flex: 1, minHeight: 32, padding: '4px 8px', fontSize: '0.72rem' }}
                        disabled={!activeShip || boycotted || g === 'relics' || state.gold < (price + 2) * 50}
                        onClick={() => activeShip && onTrade(activeShip.id, g, 'buy')}
                      >
                        Acheter 50
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quays & Specialists with Illustrated Portraits & Ships */}
          <div className="bastion-layout">
            <div className="card-soft">
              <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.86rem' }}>
                <UserPlus size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                Colons sur les Quais (Gratuits)
              </h3>
              {state.oldWorld.dockColonists.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                  Développez vos Sanctuaires pour attirer de nouveaux aventuriers.
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {state.oldWorld.dockColonists.map((spec, idx) => (
                    <button
                      key={`${spec}_${idx}`}
                      className="btn-emerald"
                      disabled={!activeShip}
                      style={{ minHeight: 40, fontSize: '0.74rem', gap: 6, paddingLeft: 6 }}
                      onClick={() => onRecruit('dock', idx, activeShip?.id)}
                    >
                      <img src={getSpecialtyPortraitUrl(spec)} alt="" width={26} height={26} style={{ borderRadius: '50%' }} />
                      {SPECIALTY_LABELS[spec]}
                    </button>
                  ))}
                </div>
              )}

              <h3 className="font-display" style={{ margin: '12px 0 8px', fontSize: '0.86rem' }}>
                Chantier Naval Royal
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {(['caravel', 'merchant_ship', 'galleon'] as UnitType[]).map((st) => {
                  const def = UNIT_DEFS[st];
                  return (
                    <button
                      key={st}
                      className="btn-wood"
                      disabled={state.gold < (def.costGold ?? 999)}
                      style={{ flexDirection: 'column', padding: '6px 4px', fontSize: '0.68rem', minHeight: 74, gap: 2 }}
                      onClick={() => onRecruit('ship', st)}
                    >
                      <img src={getUnitSpriteUrl(st, k.color, k.accent)} alt="" width={40} height={40} />
                      <span>{def.label.split(' ')[0]}</span>
                      <span style={{ color: 'var(--gold-bright)' }}>{def.costGold} or</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="card-soft">
              <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.86rem' }}>
                Engager un Maître Spécialiste
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6 }}>
                {HIRE_SPECS.map((spec) => {
                  const cost = SPECIALTY_HIRE_COST[spec] ?? 180;
                  return (
                    <button
                      key={spec}
                      className="btn-wood"
                      disabled={!activeShip || state.gold < cost}
                      style={{ minHeight: 42, padding: '4px 8px', fontSize: '0.72rem', justifyContent: 'space-between', gap: 6 }}
                      onClick={() => onRecruit('specialist', spec, activeShip?.id)}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <img src={getSpecialtyPortraitUrl(spec)} alt="" width={26} height={26} style={{ borderRadius: '50%' }} />
                        {SPECIALTY_LABELS[spec].replace('Maître ', '')}
                      </span>
                      <span style={{ color: 'var(--gold-bright)' }}>{cost}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
