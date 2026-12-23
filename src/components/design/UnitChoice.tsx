import { UNITS, useMeasures } from "@/lib/units";

/** Metres, or feet and inches. It counts everywhere, and is remembered. */
export function UnitChoice() {
  const { units, setUnits } = useMeasures();
  return (
    <div role="group" aria-label="Show sizes in" className="grid grid-cols-2 gap-1 rounded-xl border border-white/20 p-1 text-sm">
      {UNITS.map(({ id, label }) => (
        <button key={id} type="button" aria-pressed={units === id} onClick={() => setUnits(id)} className={`min-h-10 rounded-lg px-2 ${units === id ? "bg-white/15 font-medium text-white" : "text-white/80 hover:bg-white/10"}`}>{label}</button>
      ))}
    </div>
  );
}
