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

/** A labelled slider for a length in metres. */
export function MeasureSlider({ label, value, min, max, step = 0.1, unit = 'm', onChange, disabled }: MeasureSliderProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-white/80">{label}</span>
        <span className="font-medium">{unit === 'cm' ? `${Math.round(value * 100)} cm` : `${value.toFixed(1)} m`}</span>
      </div>
      <Slider
        aria-label={label}
        min={min} max={Math.max(max, min)} step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
        disabled={disabled || max <= min}
      />
    </div>
  );
}
