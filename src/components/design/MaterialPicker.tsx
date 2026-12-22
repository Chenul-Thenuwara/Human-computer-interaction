import { Check } from 'lucide-react';
import { MATERIALS, materialsFor, type MaterialId } from '../../lib/materials';

interface MaterialPickerProps {
  label: string;
  value: MaterialId | undefined;
  use: 'floor' | 'wall';
  onChange: (material: MaterialId | undefined) => void;
  disabled?: boolean;
  /** What having no material means here */
  none?: string;
}

/** Photographed surfaces to choose from, or none for plain paint. */
export function MaterialPicker({ label, value, use, onChange, disabled, none = 'Plain colour' }: MaterialPickerProps) {
  const button = (chosen: boolean) =>
    `relative aspect-square overflow-hidden rounded-lg border-2 transition-colors disabled:opacity-50 ${chosen ? 'border-[#f3b5a1]' : 'border-white/20 enabled:hover:border-white/60'}`;
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <div className="flex justify-between gap-3 text-sm">
        <span className="text-white/80">{label}</span>
        <span className="text-right font-medium">{value ? MATERIALS[value].label : none}</span>
      </div>
      <div className="grid max-h-56 grid-cols-5 gap-2 overflow-y-auto pr-1">
        <button type="button" title={none} aria-label={none} aria-pressed={!value} disabled={disabled} onClick={() => onChange(undefined)} className={`${button(!value)} bg-white/10 text-xs`}>None</button>
        {materialsFor(use).map(id => (
          <button key={id} type="button" title={MATERIALS[id].label} aria-label={MATERIALS[id].label} aria-pressed={value === id} disabled={disabled} onClick={() => onChange(id)} className={button(value === id)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- already the exact size needed */}
            <img src={`/library/materials/${id}_t.webp`} alt="" loading="lazy" className="size-full object-cover" />
            {value === id && <Check className="absolute bottom-0.5 right-0.5 size-4 rounded-full bg-[#10251f] p-0.5 text-white" aria-hidden />}
          </button>
        ))}
      </div>
    </div>
  );
}
