type Listener = () => void;
const listeners = new Set<Listener>();

/** Lightweight signal: "something was written locally" → the sync engine schedules a push. */
export function onLocalChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notifyLocalChange(): void {
  for (const l of listeners) l();
}
