import type { GameState } from './types';

const AUTOSAVE_KEY = 'aethelgard_autosave_v1';
const SLOT_PREFIX = 'aethelgard_slot_v1_';

export interface SaveSummary {
  key: string;
  label: string;
  turn: number;
  year: number;
  kingdomId: GameState['config']['kingdomId'];
  bastions: number;
  savedAt: string;
}

function normalizeLoadedState(state: GameState): GameState {
  if ((state.config.mapSize as string) === 'large') {
    state.config.mapSize = 'epic';
  }
  if (!state.config.mapTheme) {
    state.config.mapTheme = 'aethelgard';
  }
  if (typeof state.tutorialStep !== 'number') {
    state.tutorialStep = 7;
  }
  return state;
}

export function autoSave(state: GameState): void {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota failures quietly
  }
}

export function loadAutoSave(): GameState | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    return parsed?.version ? normalizeLoadedState(parsed) : null;
  } catch {
    return null;
  }
}

export function saveToSlot(slot: 1 | 2 | 3, state: GameState): void {
  const payload = {
    savedAt: new Date().toLocaleString('fr-FR'),
    state,
  };
  localStorage.setItem(`${SLOT_PREFIX}${slot}`, JSON.stringify(payload));
}

export function loadFromSlot(slot: 1 | 2 | 3): GameState | null {
  try {
    const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: GameState };
    return parsed?.state?.version ? normalizeLoadedState(parsed.state) : null;
  } catch {
    return null;
  }
}

export function listSaveSlots(): Array<SaveSummary | null> {
  return [1, 2, 3].map((slot) => {
    try {
      const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { savedAt: string; state: GameState };
      if (!parsed?.state?.version) return null;
      const s = normalizeLoadedState(parsed.state);
      return {
        key: String(slot),
        label: `Parchemin ${slot}`,
        turn: s.turn,
        year: s.year,
        kingdomId: s.config.kingdomId,
        bastions: s.bastions.filter((b) => b.owner === s.config.kingdomId).length,
        savedAt: parsed.savedAt,
      };
    } catch {
      return null;
    }
  });
}

export function exportSaveJson(state: GameState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aethelgard-tour-${state.turn}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedSave(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || typeof parsed !== 'object' || !parsed.tiles || !parsed.units || !parsed.bastions || !parsed.config) {
      return null;
    }
    return normalizeLoadedState(parsed);
  } catch {
    return null;
  }
}
