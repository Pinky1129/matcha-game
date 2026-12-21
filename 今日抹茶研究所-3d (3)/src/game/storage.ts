import type { HotWaterEventId, SaveData } from './types';

const STORAGE_KEY = 'kyoto_matcha_lab_3d_save_v1';

export const DEFAULT_SAVE_DATA: SaveData = {
  unlockedDrinks: [],
  unlockedEvents: [],
  coins: 0,
  currentCombo: 0,
  bestCombo: 0,
  totalServed: 0,
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE_DATA };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlockedDrinks: Array.isArray(parsed.unlockedDrinks) ? parsed.unlockedDrinks : [],
      unlockedEvents: Array.isArray(parsed.unlockedEvents)
        ? (parsed.unlockedEvents as HotWaterEventId[])
        : [],
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      currentCombo: typeof parsed.currentCombo === 'number' ? parsed.currentCombo : 0,
      bestCombo: typeof parsed.bestCombo === 'number' ? parsed.bestCombo : 0,
      totalServed: typeof parsed.totalServed === 'number' ? parsed.totalServed : 0,
    };
  } catch {
    return { ...DEFAULT_SAVE_DATA };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
