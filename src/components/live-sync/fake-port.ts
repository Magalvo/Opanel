// The test fake behind each view's API port (WS-162, WS-163): every call waits until the
// test answers or fails it, so the order of answers is the test's to choose. No timer and
// no `fetch`. A view's fake builds its port from `record`.

/** A port: calls that each answer a promise. */
export type Port<P> = { [N in keyof P]: (...args: never[]) => Promise<unknown> };

type Answer<P extends Port<P>, N extends keyof P> = Awaited<ReturnType<P[N]>>;

/** A call by its name, or by its name and its first argument (a column's or a task's id). */
export type CallRef<N extends string> = N | readonly [N, string];

interface Call {
  name: string;
  arg: string | null;
  args: unknown[];
  settled: boolean;
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

/** Lets the module's continuations run: a fixed number of microtask rounds, no timer. */
export async function settle(): Promise<void> {
  for (let round = 0; round < 50; round++) await Promise.resolve();
}

function written(call: Call): string {
  return call.arg === null ? call.name : `${call.name} ${call.arg}`;
}

export function fakeCalls<P extends Port<P>>() {
  type Name = keyof P & string;
  const all: Call[] = [];

  /** Records a call of the port, pending until the test answers or fails it. */
  function record<T>(name: Name, ...args: unknown[]): Promise<T> {
    const first = args[0];
    return new Promise<T>((resolve, reject) => {
      all.push({
        name,
        arg: typeof first === "string" ? first : null,
        args,
        settled: false,
        resolve: (value) => {
          resolve(value as T);
        },
        reject,
      });
    });
  }

  function matches(call: Call, ref: CallRef<Name>): boolean {
    if (typeof ref === "string") return call.name === ref;
    return call.name === ref[0] && call.arg === ref[1];
  }

  /** The oldest call that waits for its answer; a test error when there is none. */
  function oldest(ref: CallRef<Name>): Call {
    const call = all.find((item) => !item.settled && matches(item, ref));
    if (call === undefined) throw new Error(`No pending call: ${JSON.stringify(ref)}`);
    call.settled = true;
    return call;
  }

  const controls = {
    /** Answers the oldest pending call, then lets the module run. */
    async answer<N extends Name>(ref: CallRef<N>, value: Answer<P, N>): Promise<void> {
      oldest(ref).resolve(value);
      await settle();
    },
    /** Fails the oldest pending call, then lets the module run. */
    async fail(ref: CallRef<Name>, reason: unknown): Promise<void> {
      oldest(ref).reject(reason);
      await settle();
    },
    /** How many calls were made, pending or not. */
    count(ref: CallRef<Name>): number {
      return all.filter((call) => matches(call, ref)).length;
    },
    /** The arguments of the latest matching call. */
    argsOf(ref: CallRef<Name>): unknown[] {
      return all.filter((call) => matches(call, ref)).at(-1)?.args ?? [];
    },
    /** Every call made, in order, as "name" or "name arg". */
    calls(): string[] {
      return all.map(written);
    },
    /** The calls still waiting for an answer, as `calls()` writes them. */
    pending(): string[] {
      return all.filter((call) => !call.settled).map(written);
    },
  };

  return { record, controls };
}
