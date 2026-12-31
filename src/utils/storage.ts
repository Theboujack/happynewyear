const STORAGE_NAME_KEY = 'jogja_2027_nama';
const STORAGE_WISH_KEY = 'jogja_2027_harapan';
const STORAGE_MUTED_KEY = 'jogja_2027_muted';

export const MAX_NAME_LENGTH = 24;
export const MAX_WISH_LENGTH = 80;

export function sanitizeName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trimStart().slice(0, MAX_NAME_LENGTH);
}

export function sanitizeWish(raw: string): string {
  return raw.replace(/\s+/g, ' ').trimStart().slice(0, MAX_WISH_LENGTH);
}

export function loadSavedProfile(): { nama: string; harapan: string } {
  try {
    const nama = localStorage.getItem(STORAGE_NAME_KEY) ?? '';
    const harapan = localStorage.getItem(STORAGE_WISH_KEY) ?? '';
    return {
      nama: sanitizeName(nama).trim(),
      harapan: sanitizeWish(harapan).trim(),
    };
  } catch {
    return { nama: '', harapan: '' };
  }
}

export function saveProfile(nama: string, harapan: string): void {
  try {
    localStorage.setItem(STORAGE_NAME_KEY, sanitizeName(nama).trim());
    localStorage.setItem(STORAGE_WISH_KEY, sanitizeWish(harapan).trim());
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

export function loadMutedPreference(): boolean {
  try {
    return localStorage.getItem(STORAGE_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  try {
    localStorage.setItem(STORAGE_MUTED_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}
