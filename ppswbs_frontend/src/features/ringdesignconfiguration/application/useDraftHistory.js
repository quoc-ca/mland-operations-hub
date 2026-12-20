import { useCallback, useEffect, useRef, useState } from 'react';

const NON_TEXT_INPUT_TYPES = new Set([
  'range',
  'checkbox',
  'radio',
  'file',
  'button',
  'submit',
  'reset',
  'color',
]);

export function cloneDraftSnapshot(value) {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      // Fallback to JSON clone
    }
  }
  return JSON.parse(JSON.stringify(value));
}

export function isTextEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  if (target.isContentEditable) return true;
  const tagName = String(target.tagName || '').toUpperCase();
  if (tagName === 'TEXTAREA') return true;
  if (tagName === 'INPUT') {
    const inputType = String(target.type || 'text').toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(inputType);
  }
  return false;
}

export function useDraftUndoHistory({ maxEntries = 50, coalesceMs = 600 } = {}) {
  const pastRef = useRef([]);
  const lastCommitMetaRef = useRef({ groupKey: null, timestamp: 0 });
  const [undoCount, setUndoCount] = useState(0);

  const recordSnapshot = useCallback(
    (snapshot, groupKey = null) => {
      const now = Date.now();
      const last = lastCommitMetaRef.current;
      if (
        groupKey
        && pastRef.current.length > 0
        && last.groupKey === groupKey
        && now - last.timestamp < coalesceMs
      ) {
        lastCommitMetaRef.current = { groupKey, timestamp: now };
        return;
      }

      const cloned = cloneDraftSnapshot(snapshot);
      const nextPast = [...pastRef.current, cloned];
      if (nextPast.length > maxEntries) {
        nextPast.splice(0, nextPast.length - maxEntries);
      }
      pastRef.current = nextPast;
      lastCommitMetaRef.current = { groupKey, timestamp: now };
      setUndoCount(nextPast.length);
    },
    [coalesceMs, maxEntries],
  );

  const popUndoSnapshot = useCallback(() => {
    if (pastRef.current.length === 0) return null;
    const nextPast = [...pastRef.current];
    const snapshot = nextPast.pop();
    pastRef.current = nextPast;
    lastCommitMetaRef.current = { groupKey: null, timestamp: 0 };
    setUndoCount(nextPast.length);
    return snapshot;
  }, []);

  const clearHistory = useCallback(() => {
    pastRef.current = [];
    lastCommitMetaRef.current = { groupKey: null, timestamp: 0 };
    setUndoCount(0);
  }, []);

  return {
    canUndo: undoCount > 0,
    undoCount,
    recordSnapshot,
    popUndoSnapshot,
    clearHistory,
  };
}

export function useCtrlZShortcut(onUndo, enabled = true) {
  const onUndoRef = useRef(onUndo);
  onUndoRef.current = onUndo;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;
    const handleKeyDown = (e) => {
      if (e.defaultPrevented) return;
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (!e.key || e.key.toLowerCase() !== 'z') return;
      if (isTextEditableTarget(e.target)) return;

      const didUndo = onUndoRef.current?.();
      if (didUndo !== false) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
