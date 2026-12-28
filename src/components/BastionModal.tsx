import React, { useState } from 'react';
import { Anchor, Check, Hammer, Shield, Sparkles, Swords, X, Zap } from 'lucide-react';
import { getBiomeArtUrl, getBuildingArtUrl, getWorkshopArtUrl } from '../game/buildingArt';
import {
  BUILDING_LIST,
  BUILDINGS,
  JOB_LABELS,
  KINGDOMS,
  RESOURCE_LIST,
  RESOURCES,
  SPECIALTY_LABELS,
  TERRAIN_META,
  TILE_OFFSETS,
  UNIT_DEFS,
} from '../game/constants';
import { getBastionRates, getShipSlotsUsed, getTileYield } from '../game/engine';
import {
  getCastleSpriteUrl,
  getResourceIconUrl,
  getSpecialtyPortraitUrl,
  getUnitSpriteUrl,
} from '../game/sprites';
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

const GRID_SLOTS = [0, 1, 2, 3, -1, 4, 5, 6, 7];
const WORKSHOPS: Array<{
  job: NonNullable<BastionColonist['assignment']['job']>;
  input?: GoodId;
  output?: GoodId;
  bonusBuilding?: BuildingId;
}> = [
  { job: 'carpenter', input: 'wood', output: 'planks', bonusBuilding: 'carpentry' },
  { job: 'blacksmith', input: 'ore', output: 'weapons', bonusBuilding: 'forge' },
  { job: 'alchemist', input: 'herbs', output: 'potions', bonusBuilding: 'alchemy_tower' },
  { job: 'tanner', input: 'hides', output: 'cloaks', bonusBuilding: 'tannery' },
  { job: 'bard', bonusBuilding: 'council_hall' },
  { job: 'cleric', bonusBuilding: 'sanctuary' },
  { job: 'student', bonusBuilding: 'academy' },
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
  const k = KINGDOMS[state.config.kingdomId];
  const tier: 1 | 2 | 3 =
    bastion.buildings.includes('ramparts') || bastion.colonists.length >= 5 || bastion.buildings.length >= 4
      ? 3
      : bastion.buildings.includes('palisade') || bastion.colonists.length >= 3 || bastion.buildings.length >= 2
        ? 2
        : 1;
  const castleUrl = getCastleSpriteUrl(tier);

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
        {/* Vaulted Gothic Hall Banner + 3D Stone Castle */}
        <div className="modal-banner" style={{ backgroundImage: "url('./art/scenes/bastion-interior.jpg')" }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <img
              src={castleUrl}
              alt={bastion.name}
              style={{
                width: 78,
                height: 74,
                objectFit: 'contain',
                filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.8))',
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0 }}>
              <h2 className="font-display" style={{ margin: 0, color: '#fff3d1', fontSize: 'clamp(1.15rem, 3vw, 1.65rem)', textShadow: '0 2px 6px rgba(0,0,0,0.7)' }}>
                {bastion.name} {bastion.isCoastal ? '· Port' : ''}
              </h2>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4, fontSize: '0.78rem', color: '#f3e1b4' }}>
                <span>{bastion.colonists.length} {bastion.colonists.length > 1 ? 'habitants' : 'habitant'}</span>
                <span>Liberté : {bastion.libertyPercent}% (+{rates.libertyPerTurn}/t)</span>
                <span><Shield size={12} style={{ verticalAlign: 'middle' }} /> Défense +{rates.defenseBonus}%</span>
                <span>Croissance : {bastion.foodGrowth}/100 ({rates.netFood >= 0 ? `+${rates.netFood}` : rates.netFood}/t)</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button className="btn-gold" style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.76rem' }} onClick={onAutoAssign}>
              <Sparkles size={14} /> Conseillé
            </button>
            <button className="btn-wood" style={{ minHeight: 38, minWidth: 38, padding: 0 }} onClick={onClose} aria-label="Fermer">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {/* Framed Painted 10-Resource Stock Strip */}
          <div className="stock-strip" style={{ marginBottom: 14 }}>
            {RESOURCE_LIST.map((g) => {
              const r = RESOURCES[g];
              const delta = g === 'food' ? rates.netFood : rates.production[g];
              return (
                <div key={g} className="stock-box" title={r.label}>
                  <img
                    src={getResourceIconUrl(g)}
                    alt={r.label}
                    width={30}
                    height={30}
                    style={{ display: 'block', margin: '0 auto 3px', borderRadius: 5 }}
                  />
                  <div style={{ fontWeight: 700, fontSize: '0.78rem' }}>{bastion.stock[g]}</div>
                  <div style={{ fontSize: '0.64rem', fontWeight: 600, color: delta > 0 ? '#1f5c42' : delta < 0 ? '#8c2020' : '#6c5a45' }}>
                    {delta > 0 ? `+${delta}` : delta}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="tabs-row">
            <button className={`tab-btn ${tab === 'work' ? 'active' : ''}`} onClick={() => setTab('work')}>
              Terres &amp; Ateliers
            </button>
            <button className={`tab-btn ${tab === 'build' ? 'active' : ''}`} onClick={() => setTab('build')}>
              <Hammer size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Chantier ({bastion.buildings.length}/13)
            </button>
            <button className={`tab-btn ${tab === 'cargo' ? 'active' : ''}`} onClick={() => setTab('cargo')}>
              <Anchor size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Quais &amp; Troupes ({carriersHere.length})
            </button>
          </div>

          {tab === 'work' && (
            <>
              {/* Visual Showcase Strip of Constructed Bastion Buildings */}
              {bastion.buildings.length > 0 && (
                <div className="card-soft" style={{ marginBottom: 12, padding: '8px 10px' }}>
                  <div className="font-display" style={{ fontSize: '0.74rem', fontWeight: 700, marginBottom: 6, color: 'var(--ink)' }}>
                    Édifices du Bastion ({bastion.buildings.length}/13)
                  </div>
                  <div className="built-strip">
                    {bastion.buildings.map((bid) => (
                      <button
                        key={bid}
                        onClick={() => setTab('build')}
                        className="built-mini-card"
                        title={BUILDINGS[bid].description}
                      >
                        <img src={getBuildingArtUrl(bid)} alt={BUILDINGS[bid].label} />
                        <span>{BUILDINGS[bid].label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Oil-Painted Colonist Roster */}
              <div className="card-soft" style={{ marginBottom: 12 }}>
                <div className="font-display" style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 6 }}>
                  Colons du Bastion (touchez ou glissez un habitant vers une terre ou un atelier)
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {bastion.colonists.map((col) => {
                    const active = selectedColId === col.id;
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
                        <img
                          src={getSpecialtyPortraitUrl(col.specialty)}
                          alt={SPECIALTY_LABELS[col.specialty]}
                          width={30}
                          height={30}
                          style={{ borderRadius: '50%', objectFit: 'cover', objectPosition: 'center 20%', border: '1.5px solid #8c6220', flexShrink: 0 }}
                        />
                        <span>{SPECIALTY_LABELS[col.specialty]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bastion-layout">
                {/* Oil-Painted 3x3 Terrain Grid */}
                <div>
                  <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
                    8 Terres Environnantes
                  </h3>
                  <div className="tile-grid-3x3">
                    {GRID_SLOTS.map((offsetIdx, idx) => {
                      if (offsetIdx === -1) {
                        return (
                          <div key={idx} className="bastion-cell center citadel-plinth">
                            <img src={castleUrl} alt={bastion.name} style={{ width: 64, height: 60, objectFit: 'contain', filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.65))' }} />
                            <div className="font-display" style={{ fontWeight: 700, fontSize: '0.68rem', color: '#f8e6be' }}>
                              {bastion.name}
                            </div>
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
                      const biomeUrl = getBiomeArtUrl(tile.terrain);

                      return (
                        <button
                          key={idx}
                          className={`bastion-cell biome-card ${selectedColId ? 'targetable' : ''}`}
                          style={{ padding: 0, overflow: 'hidden', position: 'relative' }}
                          onClick={() => handleAssignTile(offsetIdx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleAssignTile(offsetIdx, e.dataTransfer.getData('text/plain'));
                          }}
                        >
                          <img
                            src={biomeUrl}
                            alt={TERRAIN_META[tile.terrain].label}
                            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <div className="biome-card-scrim">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
                              <span style={{ fontWeight: 700, fontSize: '0.65rem', textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}>
                                {TERRAIN_META[tile.terrain].label.split(' ')[0]}
                              </span>
                              <span className="yield-pill">
                                <img src={getResourceIconUrl(bestGood)} alt="" width={14} height={14} style={{ borderRadius: 3 }} />
                                +{bestYield}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              {worker ? (
                                <>
                                  <img
                                    src={getSpecialtyPortraitUrl(worker.specialty)}
                                    alt=""
                                    width={24}
                                    height={24}
                                    style={{ borderRadius: '50%', objectFit: 'cover', objectPosition: 'center 20%', border: '1.5px solid #f2cf78' }}
                                  />
                                  <span style={{ fontSize: '0.64rem', fontWeight: 700, color: '#ffe58f', textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}>
                                    {SPECIALTY_LABELS[worker.specialty].split(' ')[0]}
                                  </span>
                                </>
                              ) : (
                                <span style={{ fontSize: '0.62rem', opacity: 0.85, textShadow: '0 1px 2px rgba(0,0,0,0.9)' }}>Libre</span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Candlelit Oil-Painted Interior Workshops */}
                <div>
                  <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
                    Ateliers Intérieurs
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 7 }}>
                    {WORKSHOPS.map((w) => {
                      const locked = w.job === 'student' && !bastion.buildings.includes('academy');
                      const upgraded = Boolean(w.bonusBuilding && bastion.buildings.includes(w.bonusBuilding));
                      const workers = bastion.colonists.filter(
                        (c) => c.assignment.kind === 'building' && c.assignment.job === w.job
                      );
                      return (
                        <button
                          key={w.job}
                          disabled={locked}
                          className={`bastion-cell workshop-card ${upgraded ? 'upgraded' : ''} ${selectedColId && !locked ? 'targetable' : ''}`}
                          style={{
                            padding: 5,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 10,
                            opacity: locked ? 0.52 : 1,
                          }}
                          onClick={() => handleAssignJob(w.job)}
                          onDragOver={(e) => { if (!locked) e.preventDefault(); }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (!locked) handleAssignJob(w.job, e.dataTransfer.getData('text/plain'));
                          }}
                        >
                          <img
                            src={getWorkshopArtUrl(w.job, upgraded)}
                            alt={JOB_LABELS[w.job]}
                            style={{
                              width: 84,
                              height: 54,
                              borderRadius: 6,
                              objectFit: 'cover',
                              border: upgraded ? '1.5px solid #d4a64a' : '1px solid rgba(92,64,30,0.65)',
                              flexShrink: 0,
                              boxShadow: 'inset 0 0 8px rgba(0,0,0,0.5)',
                            }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="font-display" style={{ fontWeight: 700, fontSize: '0.75rem', color: 'var(--ink)' }}>
                              {JOB_LABELS[w.job].split(' (')[0]}
                              {upgraded ? ' ★' : ''}
                              {locked ? ' · requis' : ''}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.68rem', color: 'var(--ink-soft)', marginTop: 3 }}>
                              {w.input && w.output ? (
                                <>
                                  <img src={getResourceIconUrl(w.input)} alt="" width={17} height={17} style={{ borderRadius: 3 }} />
                                  <span>→</span>
                                  <img src={getResourceIconUrl(w.output)} alt="" width={17} height={17} style={{ borderRadius: 3 }} />
                                  <span style={{ fontWeight: 700 }}>{upgraded ? '×2' : '×1'}</span>
                                </>
                              ) : (
                                <span>{w.job === 'bard' ? 'Flamme de Liberté' : w.job === 'cleric' ? 'Renommée des quais' : 'Formation maître (6 t)'}</span>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0, paddingRight: 4 }}>
                            {workers.length > 0 ? (
                              workers.slice(0, 3).map((col) => (
                                <img
                                  key={col.id}
                                  src={getSpecialtyPortraitUrl(col.specialty)}
                                  alt=""
                                  width={28}
                                  height={28}
                                  style={{ borderRadius: '50%', objectFit: 'cover', objectPosition: 'center 20%', border: '1.5px solid #2e8259', marginLeft: -5 }}
                                />
                              ))
                            ) : (
                              <span style={{ fontSize: '0.72rem', opacity: 0.55 }}>—</span>
                            )}
                          </div>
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
                    <img
                      src={
                        bastion.construction.targetType === 'building'
                          ? getBuildingArtUrl(bastion.construction.targetId as BuildingId)
                          : getUnitSpriteUrl(bastion.construction.targetId as UnitType)
                      }
                      alt=""
                      style={{ width: 80, height: 52, borderRadius: 6, objectFit: 'cover', border: '1.5px solid var(--gold-dark)' }}
                    />
                    <div style={{ flex: 1, minWidth: 150 }}>
                      <div className="font-display" style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                        En cours :{' '}
                        {bastion.construction.targetType === 'building'
                          ? BUILDINGS[bastion.construction.targetId as BuildingId].label
                          : UNIT_DEFS[bastion.construction.targetId as UnitType].label}
                      </div>
                      <div style={{ height: 7, background: 'rgba(60,40,18,0.25)', borderRadius: 99, marginTop: 4, overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${Math.min(100, Math.round((bastion.construction.progress / Math.max(1, bastion.construction.costPlanks)) * 100))}%`,
                            background: 'linear-gradient(90deg, #b87e22, #f2cf78)',
                          }}
                        />
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--ink-soft)', marginTop: 2 }}>
                        {bastion.construction.progress} / {bastion.construction.costPlanks} planches
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="font-serif" style={{ fontSize: '0.96rem' }}>
                    Aucun chantier actif. Sélectionnez un édifice ou un navire ci-dessous.
                  </div>
                )}
                {bastion.construction && (
                  <button
                    className="btn-gold"
                    disabled={state.gold < rushCost}
                    onClick={onRushConstruction}
                    style={{ minHeight: 40, fontSize: '0.78rem' }}
                  >
                    <Zap size={15} /> Achever ({rushCost} or)
                  </button>
                )}
              </div>

              {/* 13 Museum-Grade Oil-Painted Buildings Gallery */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(202px, 1fr))', gap: 11 }}>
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
                      className={`gallery-card ${built ? 'is-built' : ''} ${active ? 'is-active' : ''}`}
                      style={{ opacity: reqMissing ? 0.56 : 1 }}
                    >
                      <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 10', background: '#1c120a' }}>
                        <img src={getBuildingArtUrl(bid)} alt={def.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        <div className="gallery-scrim" />
                        {built && (
                          <span style={{ position: 'absolute', top: 7, right: 7, background: '#1f5c42', color: '#fff', borderRadius: 99, padding: '2px 8px', fontSize: '0.66rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3, border: '1px solid #c9d999' }}>
                            <Check size={12} /> Construit
                          </span>
                        )}
                        {active && (
                          <span style={{ position: 'absolute', top: 7, right: 7, background: '#7d1e24', color: '#fff3d1', borderRadius: 99, padding: '2px 8px', fontSize: '0.66rem', fontWeight: 700, border: '1px solid #e8b86a' }}>
                            En cours
                          </span>
                        )}
                      </div>
                      <div style={{ padding: '8px 10px 10px', flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                          <span className="font-display" style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--ink)' }}>{def.label}</span>
                          {!built && !active && (
                            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--gold-dark)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              {def.costPlanks} <img src={getResourceIconUrl('planks')} alt="" width={15} height={15} style={{ borderRadius: 3 }} />
                            </span>
                          )}
                        </div>
                        <p style={{ margin: '3px 0 0', fontSize: '0.7rem', color: 'var(--ink-soft)', lineHeight: 1.3 }}>
                          {def.description}
                          {reqMissing ? ` (Requiert ${BUILDINGS[def.requires!].label})` : ''}
                        </p>
                      </div>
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
                      className="gallery-card"
                      style={{ opacity: locked ? 0.54 : 1 }}
                    >
                      <div
                        style={{
                          position: 'relative',
                          width: '100%',
                          aspectRatio: '16 / 10',
                          backgroundImage: ut === 'wagon' ? "url('./art/biomes/plains.jpg')" : "url('./art/biomes/ocean.jpg')",
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <div style={{ position: 'absolute', inset: 0, background: 'rgba(14, 10, 6, 0.42)' }} />
                        <img
                          src={getUnitSpriteUrl(ut)}
                          alt={def.label}
                          style={{ position: 'relative', zIndex: 2, width: ut === 'wagon' ? 76 : 96, height: ut === 'wagon' ? 76 : 96, objectFit: 'contain', filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.75))' }}
                        />
                      </div>
                      <div style={{ padding: '8px 10px 10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="font-display" style={{ fontWeight: 700, fontSize: '0.78rem' }}>{def.label}</span>
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--gold-dark)' }}>
                            {def.costPlanks} <img src={getResourceIconUrl('planks')} alt="" width={15} height={15} style={{ borderRadius: 3 }} />
                          </span>
                        </div>
                        <p style={{ margin: '3px 0 0', fontSize: '0.7rem', color: 'var(--ink-soft)' }}>
                          {def.description} {locked ? '(Chantier Naval requis)' : ''}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'cargo' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card-soft">
                <h3 className="font-display" style={{ margin: '0 0 10px', fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Swords size={15} />
                  Mobiliser un Colon (Armes : {bastion.stock.weapons})
                </h3>
                {selectedCol ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))', gap: 8 }}>
                    {([
                      { type: 'colonist' as const, label: 'Colon', cost: 0 },
                      { type: 'pioneer' as const, label: 'Pionnier', cost: 0 },
                      { type: 'scout' as const, label: 'Éclaireur', cost: 0 },
                      { type: 'guard' as const, label: 'Garde', cost: 25 },
                      { type: 'paladin' as const, label: 'Paladin', cost: 50 },
                    ]).map((opt) => (
                      <button
                        key={opt.type}
                        disabled={bastion.stock.weapons < opt.cost}
                        onClick={() => onMobilize(selectedCol.id, opt.type)}
                        className="card-soft"
                        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, padding: 9, opacity: bastion.stock.weapons < opt.cost ? 0.45 : 1 }}
                      >
                        <img src={getUnitSpriteUrl(opt.type)} alt={opt.label} width={60} height={60} style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.45))' }} />
                        <span className="font-display" style={{ fontSize: '0.76rem', fontWeight: 700 }}>{opt.label}</span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--ink-soft)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          {opt.cost > 0 ? <>{opt.cost} <img src={getResourceIconUrl('weapons')} alt="" width={14} height={14} style={{ borderRadius: 3 }} /></> : 'Gratuit'}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.8rem' }}>Sélectionnez un colon dans l'onglet Terres &amp; Ateliers.</div>
                )}
              </div>

              {carriersHere.length === 0 ? (
                <div className="card-soft font-serif" style={{ fontSize: '0.94rem' }}>
                  Aucun navire ou chariot n'est actuellement à quai dans ce bastion. Amenez un vaisseau ou chariot sur cette case pour charger vos cargaisons.
                </div>
              ) : (
                carriersHere.map((u) => (
                  <div key={u.id} className="card-soft">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <img src={getUnitSpriteUrl(u.type, k.color, k.accent)} alt="" width={46} height={46} style={{ objectFit: 'contain' }} />
                        <span className="font-display" style={{ fontWeight: 700, fontSize: '0.86rem' }}>{u.name}</span>
                      </div>
                      <span style={{ fontSize: '0.76rem' }}>
                        Cales : {getShipSlotsUsed(state, u)} / {u.cargoCapacity}
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 6 }}>
                      {RESOURCE_LIST.map((g) => {
                        const aboard = u.cargo[g] ?? 0;
                        const stock = bastion.stock[g];
                        if (aboard === 0 && stock < 10) return null;
                        return (
                          <div key={g} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, padding: '4px 6px', borderRadius: 6, background: 'rgba(255,255,255,0.6)', fontSize: '0.72rem' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <img src={getResourceIconUrl(g)} alt="" width={20} height={20} style={{ borderRadius: 4 }} />
                              {stock}/{aboard}
                            </span>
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
