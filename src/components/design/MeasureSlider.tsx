import { LengthInput } from '../ui/length-input';
import { Slider } from '../ui/slider';

interface MeasureSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: 'm' | 'cm';
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** A labelled slider for a length in metres, with the exact number beside it to read or type. */
export function MeasureSlider({ label, value, min, max: limit, step = 0.1, unit = 'm', onChange, disabled }: MeasureSliderProps) {
  const max = Math.max(limit, min);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-white/80">{label}</span>
        <LengthInput label={`${label}, exact`} value={value} small={unit === 'cm'} disabled={disabled || limit <= min} onCommit={next => onChange(Math.min(max, Math.max(min, next)))} className="h-9 w-24 shrink-0 text-right font-medium" />
      </div>
      <Slider
        aria-label={label}
        min={min} max={max} step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
        disabled={disabled || limit <= min}
      />
    </div>
  );
}
