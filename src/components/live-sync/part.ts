// A part of a view's Live sync (WS-205): a piece of the view's snapshot read on its own, at
// the view's open, fallback and reconnect, at once on the events it names, and at most once
// a second on the events it names as frequent; held with the view's hold; one read at a
// time. The core drives it; what it reads and how an answer lands are the part's own.
import type { ProjectEvent } from "@/lib/schemas/events";

/** At most one read a second after the events a part names as frequent (WS-148 question 1). */
export const PART_REFRESH_MS = 1_000;

/** What a part reads and how its answers land. */
export interface PartReader {
  /**
   * Reads the part. The answer is how to show it, applied once no hold is on; `asked` is the
   * read's tick on the part's clock, to order it against the page's own changes.
   */
  read: (asked: number) => Promise<() => void>;
  /** Shows that a read failed, once no hold is on, after any answer read before it. */
  failed: () => void;
  /** Whether an event asks for a read at once. */
  urgent: (event: ProjectEvent) => boolean;
  /** Whether an event asks for a read, at most one a second. */
  frequent: (event: ProjectEvent) => boolean;
  /** Drops everything shown and known: the part was turned on or off. */
  reset: () => void;
}

/** The commands a part's own rules reach. */
export interface PartControl {
  /** Reads now, or once more after the read that runs. */
  reload: () => Promise<void>;
  /** Asks for a read, at most one a second. */
  refresh: () => void;
  /** A change made by the page overtook the read that runs: one more follows it. */
  overtake: () => void;
  /** One more on the part's clock, for a change made by the page; answers it. */
  tick: () => number;
  /** Whether a read runs. */
  reading: () => boolean;
  /**
   * Turns the part on or off, as if the page had just opened: everything is dropped, and
   * once the view has had its first trigger it reads at once. Answers whether it changed.
   */
  setEnabled: (on: boolean) => boolean;
}

/** What the core drives. */
export interface Part {
  control: PartControl;
  /** The stream opened, or reconnected: reads. */
  opened: () => void;
  /** The first load's fallback timer fired: reads, unless a read started. */
  fallback: () => void;
  event: (event: ProjectEvent) => void;
  /** The view's hold began: a drag or a move. */
  held: () => void;
  /** The view's hold ended: what was read applies. */
  release: () => void;
  detach: () => void;
}

/** One set of reads, all of it dropped when the part is turned on or off. */
interface Reads {
  started: boolean;
  running: Promise<void> | null;
  /** Another read is due when the one running ends: at once, or within the limit. */
  again: boolean;
  due: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  lastStart: number;
  /** One more for each read asked and each change made by the page. */
  clock: number;
  /** The last answer and whether a read failed after it, until no hold is on. */
  answer: (() => void) | null;
  failed: boolean;
}

function freshReads(): Reads {
  return {
    started: false,
    running: null,
    again: false,
    due: false,
    timer: null,
    lastStart: 0,
    clock: 0,
    answer: null,
    failed: false,
  };
}

export function createPart(
  reader: PartReader,
  { isHeld, isAttached }: { isHeld: () => boolean; isAttached: () => boolean },
): Part {
  let enabled = false;
  // Whether the view has had its first trigger: an open, a fallback or a reconnect.
  let triggered = false;
  let reads = freshReads();
  // Whether the view's hold holds the part: from a drag's or a move's start until no hold is
  // on, and not once the part was turned on or off meanwhile, which drops it as the rest.
  let holding = false;

  /** Whether `state` is still the part's, read through a function after an `await`. */
  function isCurrent(state: Reads): boolean {
    return state === reads && isAttached();
  }

  function stopTimer(state: Reads) {
    if (state.timer !== null) clearTimeout(state.timer);
    state.timer = null;
  }

  /** Applies the last answer, and a failure after it, unless a hold is on. */
  function settle() {
    if (holding && isHeld()) return;
    holding = false;
    const { answer, failed } = reads;
    reads.answer = null;
    reads.failed = false;
    if (answer !== null) answer();
    if (failed) reader.failed();
  }

  /** One read, with the reasons that arrive during it left for the next one. */
  async function readOnce(state: Reads) {
    stopTimer(state);
    state.started = true;
    state.again = false;
    state.due = false;
    state.lastStart = Date.now();
    const asked = ++state.clock;
    let answer: (() => void) | null = null;
    try {
      answer = await reader.read(asked);
    } catch {
      answer = null;
    }
    // Of reads that were dropped meanwhile, nothing is left to apply.
    if (!isCurrent(state)) return;
    if (answer === null) {
      state.failed = true;
    } else {
      state.answer = answer;
      state.failed = false;
    }
    settle();
  }

  function reload(): Promise<void> {
    const state = reads;
    if (!enabled || !isAttached()) return Promise.resolve();
    if (state.running !== null) {
      state.again = true;
      return state.running;
    }
    const run = async () => {
      do await readOnce(state);
      while (isCurrent(state) && state.again);
      state.running = null;
      if (isCurrent(state) && state.due) refresh();
    };
    state.running = run();
    return state.running;
  }

  function refresh() {
    const state = reads;
    if (!enabled || !isAttached()) return;
    if (state.running !== null) {
      state.due = true;
      return;
    }
    if (state.timer !== null) return;
    const wait = Math.max(0, state.lastStart + PART_REFRESH_MS - Date.now());
    state.timer = setTimeout(() => {
      state.timer = null;
      if (isCurrent(state)) void reload();
    }, wait);
  }

  const control: PartControl = {
    reload,
    refresh,
    overtake: () => {
      if (reads.running !== null) reads.again = true;
    },
    tick: () => ++reads.clock,
    reading: () => reads.running !== null,
    setEnabled: (on) => {
      if (on === enabled) return false;
      enabled = on;
      stopTimer(reads);
      reads = freshReads();
      holding = false;
      reader.reset();
      if (on && triggered) void reload();
      return true;
    },
  };

  return {
    control,
    opened: () => {
      triggered = true;
      void reload();
    },
    fallback: () => {
      triggered = true;
      if (!reads.started) void reload();
    },
    event: (event) => {
      if (!enabled) return;
      if (reader.urgent(event)) void reload();
      else if (reader.frequent(event)) refresh();
    },
    held: () => {
      holding = true;
    },
    release: settle,
    detach: () => {
      stopTimer(reads);
    },
  };
}
