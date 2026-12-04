/**
 * Shares one in-flight promise for a key. The entry is removed when it settles,
 * so this does not keep a response past the work that produced it.
 */
export function singleFlight<T>(
  flights: Map<string, Promise<T>>,
  key: string,
  work: () => Promise<T>
): Promise<T> {
  const pending = flights.get(key);
  if (pending) return pending;
  const job = work().finally(() => {
    if (flights.get(key) === job) flights.delete(key);
  });
  flights.set(key, job);
  return job;
}
