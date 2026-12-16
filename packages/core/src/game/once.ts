/** Runs fn once per key at a time: a second call while it runs gets the same promise. */
export function once<T>(
  running: Map<string, Promise<unknown>>,
  key: string,
  fn: () => Promise<T>,
): Promise<T> {
  const live = running.get(key);
  if (live) return live as Promise<T>;
  const p = fn().finally(() => running.delete(key));
  running.set(key, p);
  return p;
}
