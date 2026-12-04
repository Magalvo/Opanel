// The version rule of WT-04 decision 4, which every live view and the task page follow.

/**
 * An event is worth a refetch only when its version is newer than the one held. An equal
 * or older one is the echo of a write already shown. Nothing held, or an event without a
 * version, always counts as newer.
 */
export function isNewer(held: number | null, version: number | null): boolean {
  return held === null || version === null || version > held;
}
