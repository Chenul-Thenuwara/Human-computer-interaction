import type { Jobs } from "./worker";

type Input<K extends keyof Jobs> = Parameters<Jobs[K]>[0];
type Result<K extends keyof Jobs> = Awaited<ReturnType<Jobs[K]>>;

/** Hands work to the plan reader beside the page. */
export function startPlanReader() {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, { resolve: (result: never) => void; reject: (error: Error) => void }>();
  let next = 0;
  worker.onmessage = ({ data }) => {
    const job = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.problem) job?.reject(new Error(data.problem)); else job?.resolve(data.result as never);
  };
  worker.onerror = () => { waiting.forEach(({ reject }) => reject(new Error("The plan reader stopped. Close this window and try again."))); waiting.clear(); };
  return {
    run: <K extends keyof Jobs>(job: K, input: Input<K>) => new Promise<Result<K>>((resolve, reject) => { const id = next++; waiting.set(id, { resolve, reject }); worker.postMessage({ id, job, input }); }),
    stop: () => worker.terminate(),
  };
}
export type PlanReader = ReturnType<typeof startPlanReader>;
