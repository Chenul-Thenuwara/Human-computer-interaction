import { Slider } from '../ui/slider';

interface ShadeSliderProps {
  label: string;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function ShadeSlider({ label, hint, value, onChange, disabled }: ShadeSliderProps) {
  const percent = Math.round(value * 100);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-white/80">{label}</span>
        <span className="text-sm font-medium">
          {percent === 0 ? 'Original' : `${Math.abs(percent)}% ${percent < 0 ? 'darker' : 'lighter'}`}
        </span>
      </div>
      <Slider
        aria-label={label}
        min={-60} max={60} step={5}
        value={[percent]}
        onValueChange={([next]) => onChange(next / 100)}
        disabled={disabled}
        className="w-full"
      />
      {hint && <p className="text-sm text-white/70">{hint}</p>}
    </div>
  );
}
