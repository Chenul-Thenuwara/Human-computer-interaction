import { Empty } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";

/** What stands in for a list while it loads, or when it can't. */
export function Loading({ what, failed, onRetry }: { what: string; failed: boolean; onRetry: () => void }) {
  if (!failed) return <Spinner label={`Loading ${what}`} />;
  return <Empty action={<Button variant="outline" className="h-11" onClick={onRetry}>Try again</Button>}>The {what} couldn&apos;t be loaded.</Empty>;
}

/** Choices next to each other, of which one is on. */
export function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string; count?: number }[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(option => (
        <button key={option.id} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}
          className={`min-h-11 rounded-full border px-4 text-sm transition-colors ${value === option.id ? "border-sage bg-sage font-medium text-night" : "border-white/20 text-white/85 hover:bg-white/10"}`}>
          {option.label}{option.count !== undefined && ` (${option.count})`}
        </button>
      ))}
    </div>
  );
}
