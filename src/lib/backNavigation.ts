import { useEffect, useRef } from 'react';

type BackHandler = () => boolean;

const handlers: BackHandler[] = [];

/**
 * Registers a LIFO back-button/gesture handler. Returns true when the back event is consumed.
 */
export function registerBackHandler(handler: BackHandler): () => void {
  handlers.push(handler);
  return () => {
    const idx = handlers.lastIndexOf(handler);
    if (idx !== -1) {
      handlers.splice(idx, 1);
    }
  };
}

/**
 * Dispatches a hardware/gesture back press from newest handler to oldest.
 */
export function handleHardwareBack(): boolean {
  for (let i = handlers.length - 1; i >= 0; i -= 1) {
    try {
      if (handlers[i]()) {
        return true;
      }
    } catch {
      // Ignore handler errors and continue down the stack
    }
  }
  return false;
}

/**
 * Closes an open modal or drawer when the user swipes back or presses Escape.
 */
export function useBackHandler(active: boolean, onBack: () => void): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return undefined;
    return registerBackHandler(() => {
      onBackRef.current();
      return true;
    });
  }, [active]);
}
