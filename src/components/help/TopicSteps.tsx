import type { GuideTopic } from "@/lib/guide";
import { CONTROLS } from "@/lib/guide";
import { Strong } from "./Strong";

/** What to do, and what is good to know. */
export function TopicSteps({ topic }: { topic: GuideTopic }) {
  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-2 pl-5 marker:text-peach">
        {topic.steps.map(step => <li key={step} className="pl-1"><Strong text={step} /></li>)}
      </ol>
      {topic.tips && (
        <ul className="space-y-2 border-l-2 border-sage/60 pl-4 text-white/80">
          {topic.tips.map(tip => <li key={tip}><Strong text={tip} /></li>)}
        </ul>
      )}
    </div>
  );
}

export function Controls() {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      {CONTROLS.map(({ title, keys }) => (
        <section key={title}>
          <h3 className="mb-2 text-lg">{title}</h3>
          <dl className="space-y-1.5 text-sm">
            {keys.map(([key, action]) => (
              <div key={key} className="flex items-baseline justify-between gap-4">
                <dt><kbd className="whitespace-nowrap rounded-md border border-white/20 bg-black/25 px-2 py-0.5 font-sans">{key}</kbd></dt>
                <dd className="text-right text-white/80">{action}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
