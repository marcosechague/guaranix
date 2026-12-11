import { useState } from 'react';

const STORAGE_KEY = 'guaranix.entrance.doorId';

function readStored(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** The door this device opens, remembered on the device: each tablet stands at one entrance. */
export function useEntranceDoor() {
  const [doorId, setDoorId] = useState<string | null>(readStored);
  const choose = (next: string | null) => {
    setDoorId(next);
    try {
      if (next) window.localStorage.setItem(STORAGE_KEY, next);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
  };
  return [doorId, choose] as const;
}
