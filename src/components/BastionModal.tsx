import React, { useState } from 'react';
import { Anchor, Hammer, Shield, Sparkles, Swords, X, Zap } from 'lucide-react';
import {
  BUILDING_LIST,
  BUILDINGS,
  JOB_LABELS,
  RESOURCE_LIST,
  RESOURCES,
  SPECIALTY_LABELS,
  TERRAIN_META,
  TILE_OFFSETS,
  UNIT_DEFS,
} from '../game/constants';
import { getBastionRates, getShipSlotsUsed, getTileYield } from '../game/engine';
import type { Bastion, BastionColonist, BuildingId, GameState, GoodId, UnitType } from '../game/types';

interface BastionModalProps {
  state: GameState;
  bastion: Bastion;
  onClose: () => void;
  onAssign: (colonistId: string, assignment: BastionColonist['assignment']) => void;
  onAutoAssign: () => void;
  onSetConstruction: (targetType: 'building' | 'unit', targetId: BuildingId | UnitType) => void;
  onRushConstruction: () => void;
  onMobilize: (colonistId: string, asType: 'colonist' | 'pioneer' | 'scout' | 'guard' | 'paladin') => void;
  onTransferCargo: (unitId: string, good: GoodId, dir: 'to_unit' | 'to_bastion') => void;
}

const GRID_SLOTS = [0, 1, 2, 3, -1, 4, 5, 6, 7]; // maps 3x3 around center
const WORKSHOPS: Array<NonNullable<BastionColonist['assignment']['job']>> = [
  'carpenter',
  'blacksmith',
  'alchemist',
  'tanner',
  'bard',
  'cleric',
  'student',
];

export const BastionModal: React.FC<BastionModalProps> = ({
  state,
  bastion,
  onClose,
  onAssign,
  onAutoAssign,
  onSetConstruction,
  onRushConstruction,
  onMobilize,
  onTransferCargo,
}) => {
  const [selectedColId, setSelectedColId] = useState<string | null>(
    bastion.colonists[0]?.id ?? null
  );
  const [tab, setTab] = useState<'work' | 'build' | 'cargo'>('work');
  const rates = getBastionRates(state, bastion);
  const hasDocks = bastion.buildings.includes('docks');
  const carriersHere = state.units.filter(
    (u) =>
      u.owner === state.config.kingdomId &&
      u.location === 'map' &&
      !u.aboardShipId &&
      u.x === bastion.x &&
      u.y === bastion.y &&
      u.cargoCapacity > 0
  );

  const selectedCol = bastion.colonists.find((c) => c.id === selectedColId) ?? null;

  const pickBestTileGood = (offsetIdx: number): GoodId => {
    const off = TILE_OFFSETS[offsetIdx];
    const tx = bastion.x + off.dx;
    const ty = bastion.y + off.dy;
    const tile = state.tiles[ty]?.[tx];
    if (!tile) return 'food';
    const raw: GoodId[] = ['food', 'wood', 'ore', 'herbs', 'hides'];
    let best: GoodId = 'food';
    let bestVal = -1;
    for (const g of raw) {
      const y = getTileYield(tile, g, selectedCol?.specialty ?? 'free', hasDocks);
      if (y > bestVal) {
        bestVal = y;
        best = g;
      }
    }
    return best;
  };

  const handleAssignTile = (offsetIdx: number, colId = selectedColId) => {
    if (!colId) return;
    onAssign(colId, { kind: 'tile', tileOffsetIndex: offsetIdx, tileGood: pickBestTileGood(offsetIdx) });
  };

  const handleAssignJob = (job: NonNullable<BastionColonist['assignment']['job']>, colId = selectedColId) => {
    if (!colId) return;
    if (job === 'student' && !bastion.buildings.includes('academy')) return;
    onAssign(colId, { kind: 'building', job });
  };

  const rushCost = bastion.construction
    ? Math.max(1, bastion.construction.costPlanks - bastion.construction.progress) * 5
    : 0;

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-shell parchment-panel" role="dialog" aria-label={`Bastion ${bastion.name}`}>
        <div className="modal-banner" style={{ backgroundImage: "url('./art/bastion-interior.webp')" }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, color: '#fff3d1', fontSize: 'clamp(1.2rem, 3vw, 1.65rem)' }}>
              {bastion.name} {bastion.isCoastal ? '· Port' : ''}
            </h2>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4, fontSize: '0.8rem', color: '#f3e1b4' }}>
              <span>👥 {bastion.colonists.length} {bastion.colonists.length > 1 ? 'habitants' : 'habitant'}</span>
              <span>🔥 Liberté : {bastion.libertyPercent}% (+{rates.libertyPerTurn}/t)</span>
              <span><Shield size={13} style={{ verticalAlign: 'middle' }} /> Défense +{rates.defenseBonus}%</span>
              <span>🌾 Croissance : {bastion.foodGrowth}/100 ({rates.netFood >= 0 ? `+${rates.netFood}` : rates.netFood}/t)</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn-gold" style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.76rem' }} onClick={onAutoAssign}>
              <Sparkles size={14} /> Conseillé
            </button>
            <button className="btn-wood" style={{ minHeight: 38, minWidth: 38, padding: 0 }} onClick={onClose} aria-label="Fermer">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {/* Resource stock strip */}
          <div className="stock-strip" style={{ marginBottom: 14 }}>
            {RESOURCE_LIST.map((g) => {
              const r = RESOURCES[g];
              const delta = g === 'food' ? rates.netFood : rates.production[g];
              return (
                <div key={g} className="stock-box" title={r.label}>
                  <div style={{ fontSize: '0.92rem' }}>{r.symbol}</div>
                  <div style={{ fontWeight: 700, fontSize: '0.78rem' }}>{bastion.stock[g]}</div>
                  <div style={{ fontSize: '0.64rem', color: delta > 0 ? '#1f5c42' : delta < 0 ? '#8c2020' : '#6c5a45' }}>
                    {delta > 0 ? `+${delta}` : delta}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="tabs-row">
            <button className={`tab-btn ${tab === 'work' ? 'active' : ''}`} onClick={() => setTab('work')}>
              Terres & Ateliers
            </button>
            <button className={`tab-btn ${tab === 'build' ? 'active' : ''}`} onClick={() => setTab('build')}>
              <Hammer size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Chantier ({bastion.buildings.length})
            </button>
            <button className={`tab-btn ${tab === 'cargo' ? 'active' : ''}`} onClick={() => setTab('cargo')}>
              <Anchor size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Quais & Troupes ({carriersHere.length})
            </button>
          </div>

          {tab === 'work' && (
            <>
              <div className="card-soft" style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                  <span className="font-display" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                    Colons du Bastion (glissez ou touchez un colon puis une case/atelier)
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {bastion.colonists.map((col) => {
                    const active = selectedColId === col.id;
                    const taskLabel =
                      col.assignment.kind === 'tile' && col.assignment.tileGood
                        ? RESOURCES[col.assignment.tileGood].symbol
                        : col.assignment.kind === 'building' && col.assignment.job
                          ? col.assignment.job.slice(0, 4)
                          : 'libre';
                    return (
                      <button
                        key={col.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', col.id);
                          setSelectedColId(col.id);
                        }}
                        onClick={() => setSelectedColId(col.id)}
                        className={`colonist-chip ${active ? 'selected' : ''}`}
                      >
                        <span>👤</span>
                        <span>{SPECIALTY_LABELS[col.specialty]}</span>
                        <span style={{ fontSize: '0.66rem', opacity: 0.72 }}>({taskLabel})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bastion-layout">
                <div>
                  <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
                    8 Cases Environnantes
                  </h3>
                  <div className="tile-grid-3x3">
                    {GRID_SLOTS.map((offsetIdx, idx) => {
                      if (offsetIdx === -1) {
                        return (
                          <div key={idx} className="bastion-cell center">
                            <div className="font-display" style={{ fontWeight: 700, fontSize: '0.72rem' }}>
                              {bastion.name}
                            </div>
                            <div style={{ fontSize: '0.68rem' }}>🌾+3 🪵+2</div>
                            <div style={{ fontSize: '0.64rem', opacity: 0.75 }}>Cœur</div>
                          </div>
                        );
                      }
                      const off = TILE_OFFSETS[offsetIdx];
                      const tx = bastion.x + off.dx;
                      const ty = bastion.y + off.dy;
                      const tile = state.tiles[ty]?.[tx];
                      if (!tile) return <div key={idx} className="bastion-cell" />;
                      const worker = bastion.colonists.find(
                        (c) => c.assignment.kind === 'tile' && c.assignment.tileOffsetIndex === offsetIdx
                      );
                      const bestGood = pickBestTileGood(offsetIdx);
                      const bestYield = getTileYield(tile, bestGood, worker?.specialty ?? selectedCol?.specialty ?? 'free', hasDocks);

                      return (
                        <button
                          key={idx}
                          className={`bastion-cell ${selectedColId ? 'targetable' : ''}`}
                          onClick={() => handleAssignTile(offsetIdx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleAssignTile(offsetIdx, e.dataTransfer.getData('text/plain'));
                          }}
                        >
                          <div style={{ fontWeight: 700, fontSize: '0.68rem', color: 'var(--ink)' }}>
                            {TERRAIN_META[tile.terrain].label.split(' ')[0]}
                          </div>
                          <div style={{ fontSize: '0.72rem' }}>
                            {RESOURCES[bestGood].symbol} +{bestYield}
                          </div>
                          <div style={{ fontSize: '0.65rem', color: worker ? 'var(--emerald)' : 'var(--ink-soft)', fontWeight: worker ? 700 : 400 }}>
                            {worker ? `👤 ${SPECIALTY_LABELS[worker.specialty].split(' ')[0]}` : 'Libre'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
                    Ateliers Intérieurs
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
                    {WORKSHOPS.map((job) => {
                      const locked = job === 'student' && !bastion.buildings.includes('academy');
                      const workers = bastion.colonists.filter(
                        (c) => c.assignment.kind === 'building' && c.assignment.job === job
                      );
                      return (
                        <button
                          key={job}
                          disabled={locked}
                          className={`bastion-cell ${selectedColId && !locked ? 'targetable' : ''}`}
                          style={{
                            minHeight: 46,
                            flexDirection: 'row',
                            alignItems: 'center',
                            opacity: locked ? 0.5 : 1,
                          }}
                          onClick={() => handleAssignJob(job)}
                          onDragOver={(e) => { if (!locked) e.preventDefault(); }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (!locked) handleAssignJob(job, e.dataTransfer.getData('text/plain'));
                          }}
                        >
                          <span style={{ fontWeight: 600, fontSize: '0.76rem' }}>
                            {JOB_LABELS[job]} {locked ? '· requis' : ''}
                          </span>
                          <span style={{ fontWeight: 700, color: 'var(--emerald)', fontSize: '0.74rem', whiteSpace: 'nowrap', marginLeft: 8 }}>
                            {workers.length > 0 ? `👤 ×${workers.length}` : '—'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'build' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card-soft" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                {bastion.construction ? (
                  <>
                    <div>
                      <div className="font-display" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                        En cours :{' '}
                        {bastion.construction.targetType === 'building'
                          ? BUILDINGS[bastion.construction.targetId as BuildingId].label
                          : UNIT_DEFS[bastion.construction.targetId as UnitType].label}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                        Progression : {bastion.construction.progress} / {bastion.construction.costPlanks} planches
                      </div>
                    </div>
                    <button
                      className="btn-gold"
                      disabled={state.gold < rushCost}
                      onClick={onRushConstruction}
                      style={{ minHeight: 40, fontSize: '0.78rem' }}
                    >
                      <Zap size={15} /> Achever ({rushCost} or)
                    </button>
                  </>
                ) : (
                  <div className="font-serif" style={{ fontSize: '0.95rem' }}>
                    Aucun chantier actif. Choisissez un édifice ou un navire ci-dessous.
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                {BUILDING_LIST.map((bid) => {
                  const def = BUILDINGS[bid];
                  const built = bastion.buildings.includes(bid);
                  const reqMissing = def.requires && !bastion.buildings.includes(def.requires);
                  const active = bastion.construction?.targetId === bid;
                  return (
                    <button
                      key={bid}
                      disabled={built || Boolean(reqMissing) || active}
                      onClick={() => onSetConstruction('building', bid)}
                      className="card-soft"
                      style={{
                        textAlign: 'left',
                        opacity: built ? 0.65 : reqMissing ? 0.5 : 1,
                        borderColor: active ? 'var(--crimson)' : built ? 'var(--emerald)' : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="font-display" style={{ fontWeight: 700, fontSize: '0.8rem' }}>{def.label}</span>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: built ? 'var(--emerald)' : 'var(--gold-dark)' }}>
                          {built ? 'Construit' : active ? 'En cours' : `${def.costPlanks} 📐`}
                        </span>
                      </div>
                      <p style={{ margin: '4px 0 0', fontSize: '0.72rem', color: 'var(--ink-soft)' }}>
                        {def.description}
                        {reqMissing ? ` (Requiert ${BUILDINGS[def.requires!].label})` : ''}
                      </p>
                    </button>
                  );
                })}
                {(['wagon', 'caravel', 'merchant_ship', 'galleon'] as UnitType[]).map((ut) => {
                  const def = UNIT_DEFS[ut];
                  const locked = def.isShip && !bastion.buildings.includes('shipyard');
                  return (
                    <button
                      key={ut}
                      disabled={locked}
                      onClick={() => onSetConstruction('unit', ut)}
                      className="card-soft"
                      style={{ textAlign: 'left', opacity: locked ? 0.5 : 1 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span className="font-display" style={{ fontWeight: 700, fontSize: '0.8rem' }}>{def.label}</span>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700 }}>{def.costPlanks} 📐</span>
                      </div>
                      <p style={{ margin: '4px 0 0', fontSize: '0.72rem', color: 'var(--ink-soft)' }}>
                        {def.description} {locked ? '(Chantier Naval requis)' : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'cargo' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card-soft">
                <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.86rem' }}>
                  <Swords size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Mobiliser un Colon (Armes en stock : {bastion.stock.weapons})
                </h3>
                {selectedCol ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                      {SPECIALTY_LABELS[selectedCol.specialty]} →
                    </span>
                    <button className="btn-wood" style={{ minHeight: 38, fontSize: '0.74rem' }} onClick={() => onMobilize(selectedCol.id, 'colonist')}>
                      Colon
                    </button>
                    <button className="btn-wood" style={{ minHeight: 38, fontSize: '0.74rem' }} onClick={() => onMobilize(selectedCol.id, 'pioneer')}>
                      Pionnier
                    </button>
                    <button className="btn-wood" style={{ minHeight: 38, fontSize: '0.74rem' }} onClick={() => onMobilize(selectedCol.id, 'scout')}>
                      Éclaireur
                    </button>
                    <button
                      className="btn-wood"
                      disabled={bastion.stock.weapons < 25}
                      style={{ minHeight: 38, fontSize: '0.74rem' }}
                      onClick={() => onMobilize(selectedCol.id, 'guard')}
                    >
                      Garde (25 ⚔)
                    </button>
                    <button
                      className="btn-gold"
                      disabled={bastion.stock.weapons < 50}
                      style={{ minHeight: 38, fontSize: '0.74rem' }}
                      onClick={() => onMobilize(selectedCol.id, 'paladin')}
                    >
                      Paladin (50 ⚔)
                    </button>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.8rem' }}>Sélectionnez un colon dans l'onglet Terres & Ateliers.</div>
                )}
              </div>

              {carriersHere.length === 0 ? (
                <div className="card-soft font-serif" style={{ fontSize: '0.94rem' }}>
                  Aucun navire ou chariot n'est actuellement à quai dans ce bastion. Amenez une Caravelle, Nef Marchande ou un Chariot sur cette case pour charger des marchandises.
                </div>
              ) : (
                carriersHere.map((u) => (
                  <div key={u.id} className="card-soft">
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="font-display" style={{ fontWeight: 700, fontSize: '0.86rem' }}>{u.name}</span>
                      <span style={{ fontSize: '0.76rem' }}>
                        Cales : {getShipSlotsUsed(state, u)} / {u.cargoCapacity}
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 6 }}>
                      {RESOURCE_LIST.map((g) => {
                        const aboard = u.cargo[g] ?? 0;
                        const stock = bastion.stock[g];
                        if (aboard === 0 && stock < 10) return null;
                        return (
                          <div key={g} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, padding: '4px 6px', borderRadius: 6, background: 'rgba(255,255,255,0.55)', fontSize: '0.72rem' }}>
                            <span>{RESOURCES[g].symbol} {stock}/{aboard}</span>
                            <div style={{ display: 'flex', gap: 3 }}>
                              <button className="btn-wood" style={{ minHeight: 28, padding: '2px 7px', fontSize: '0.68rem' }} disabled={stock <= 0} onClick={() => onTransferCargo(u.id, g, 'to_unit')}>
                                +50
                              </button>
                              <button className="btn-wood" style={{ minHeight: 28, padding: '2px 7px', fontSize: '0.68rem' }} disabled={aboard <= 0} onClick={() => onTransferCargo(u.id, g, 'to_bastion')}>
                                −50
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
