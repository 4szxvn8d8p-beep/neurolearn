/**
 * Browser version: did the service worker manage to save the last changes?
 * It marks its answers while changes exist only in memory (e.g. storage full).
 */
let unsaved = false;
const listeners = new Set<() => void>();

export function reportSaveState(header: string | null) {
  const next = header === "1";
  if (next === unsaved) return;
  unsaved = next;
  for (const l of listeners) l();
}

export function subscribeSaveState(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export const hasUnsavedChanges = () => unsaved;

/** Asks the browser not to clear the data when the device runs low on space. true = granted. */
export async function protectStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export type StorageInfo = { usage: number | null; protected: boolean };

export async function storageInfo(): Promise<StorageInfo> {
  try {
    const [estimate, persisted] = await Promise.all([navigator.storage?.estimate?.(), navigator.storage?.persisted?.()]);
    return { usage: estimate?.usage ?? null, protected: persisted ?? false };
  } catch {
    return { usage: null, protected: false };
  }
}
