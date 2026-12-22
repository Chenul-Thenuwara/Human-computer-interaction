import { Label } from '../ui/label';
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
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <span className="text-xs font-medium text-foreground">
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
      {hint && <p className="text-xs text-muted-foreground/70">{hint}</p>}
    </div>
  );
}
