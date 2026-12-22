import { useState } from 'react';
import { Check } from 'lucide-react';
import type { Swatch } from '../../lib/site-content';

const HEX = /^#[0-9a-f]{6}$/i;

interface ColorPickerProps {
  label: string;
  value: string;
  colors: Swatch[];
  onChange: (color: string) => void;
  disabled?: boolean;
}

/** The admin's ready-made colours, plus any other colour. */
export function ColorPicker({ label, value, colors, onChange, disabled }: ColorPickerProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="text-sm text-white/80">{label}</p>
      {colors.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {colors.map(({ name, color }, index) => {
            const chosen = value.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={`${name}-${index}`}
                type="button"
                aria-label={name}
                aria-pressed={chosen}
                title={name}
                disabled={disabled}
                onClick={() => onChange(color)}
                className={`grid size-9 place-items-center rounded-full border-2 transition-transform enabled:hover:scale-110 disabled:opacity-50 ${chosen ? 'border-[#f3b5a1]' : 'border-white/30'}`}
                style={{ backgroundColor: color }}
              >
                {chosen && <Check className="size-4 rounded-full bg-[#10251f] p-0.5 text-white" aria-hidden />}
              </button>
            );
          })}
        </div>
      )}
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`${label}: pick any colour`}
          value={HEX.test(value) ? value : '#808080'}
          onChange={e => onChange(e.target.value)}
          disabled={disabled}
          className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-white/20 bg-black/20 p-1 disabled:opacity-50"
        />
        <input
          type="text"
          aria-label={`${label}: colour code`}
          value={draft ?? value}
          maxLength={7}
          onChange={e => {
            setDraft(e.target.value);
            if (HEX.test(e.target.value)) onChange(e.target.value);
          }}
          onBlur={() => setDraft(null)}
          disabled={disabled}
          className="h-10 w-full min-w-0 rounded-lg border border-white/20 bg-black/20 px-3 font-mono text-sm text-white disabled:opacity-50"
        />
      </div>
    </div>
  );
}
