// Wat de app op het toestel bewaart (localStorage), zodat ze ook zonder internet werkt.
// Nooit een wachtwoord of een JWT: die staan enkel op de server en in een HttpOnly cookie.
import { deviceStorage } from '../platform/platform';

const PREFIX = 'geldwijs-';
const memory = new Map<string, string>();   // enkel als localStorage geblokkeerd is

export function readDevice<T>(key: string, fallback: T): T {
  try {
    const text = deviceStorage().getItem(PREFIX + key) ?? memory.get(key);
    return text === undefined || text === null ? fallback : (JSON.parse(text) as T);
  } catch {
    const text = memory.get(key);
    return text === undefined ? fallback : (JSON.parse(text) as T);
  }
}

// Gooit een fout als de opslag vol is, zodat de app kan zeggen dat er niets bewaard is
export function writeDevice(key: string, value: unknown) {
  const text = JSON.stringify(value);
  try {
    deviceStorage().setItem(PREFIX + key, text);
  } catch (error) {
    if ((error as Error).name === 'QuotaExceededError') {
      throw error;
    }
    memory.set(key, text);
  }
}

export function removeDevice(...keys: string[]) {
  for (const key of keys) {
    memory.delete(key);
    try {
      deviceStorage().removeItem(PREFIX + key);
    } catch { /* opslag geblokkeerd */ }
  }
}
