import { RotateCw } from 'lucide-react';
import { MAX_OVERHANG, MIN_PITCH, ROOF_EDGES, ROOF_MATERIALS, ROOF_STYLES, roofSettings, type Roof, type RoofEdge, type RoofMaterial, type RoofStyle } from '../../lib/roofs';
import { Slider } from '../ui/slider';
import { Button } from '../ui/button';
import { ColorPicker } from './ColorPicker';
import { MeasureSlider } from './MeasureSlider';

/** Outline of each roof on a 32 × 20 drawing. */
const OUTLINES: Record<RoofStyle, string> = {
  gable: 'M2 14 16 4 30 14', hip: 'M2 14 10 5h12l8 9', shed: 'M2 14 30 5v9', gambrel: 'M2 14 7 7 16 3l9 4 5 7',
  mansard: 'M3 14 7 6l9-2 9 2 4 8', saltbox: 'M4 10 12 4 30 14', butterfly: 'M2 5 16 11 30 5v9H2V5', flat: 'M1 12h30', none: 'M6 14V8M26 14V8',
};

export function RoofEditor({ roof, onChange }: { roof: Roof | undefined; onChange: (roof: Roof) => void }) {
  const settings = roofSettings(roof);
  const { maxPitch, turns } = ROOF_STYLES[settings.style];
  const update = (changes: Partial<Roof>) => onChange({ ...roof, style: settings.style, ...changes });

  return (
    <div className="space-y-5">
      <div role="group" aria-label="Roof type" className="grid grid-cols-3 gap-2">
        {(Object.keys(ROOF_STYLES) as RoofStyle[]).map(style => (
          <button
            key={style}
            type="button"
            aria-pressed={settings.style === style}
            // A new type starts at its usual slope, but keeps the covering and colour
            onClick={() => onChange({ style, overhang: roof?.overhang, material: roof?.material, color: roof?.color })}
            className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-sm transition-colors ${settings.style === style ? 'border-[#f3b5a1] bg-[#f3b5a1]/15' : 'border-white/20 hover:bg-white/10'}`}
          >
            <svg viewBox="0 0 32 20" className="h-6 w-10 fill-none stroke-current stroke-[1.5]" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
              <path d={OUTLINES[style]} /><path d="M6 14v5h20v-5" className="opacity-50" />
            </svg>
            {ROOF_STYLES[style].label}
          </button>
        ))}
      </div>
      {settings.style !== 'none' && (
        <>
          {turns && <Button type="button" variant="outline" className="h-10 w-full" onClick={() => update({ turn: (settings.turn + 1) % 4 })}><RotateCw aria-hidden /> Turn the roof</Button>}
          {maxPitch && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span className="text-white/80">Slope</span><span className="font-medium">{settings.pitch}°</span></div>
              <Slider aria-label="Roof slope in degrees" min={MIN_PITCH} max={maxPitch} step={1} value={[settings.pitch]} onValueChange={([pitch]) => update({ pitch })} />
            </div>
          )}
          <MeasureSlider label="Overhang" unit="cm" min={0} max={MAX_OVERHANG} step={0.05} value={settings.overhang} onChange={overhang => update({ overhang })} />
          {settings.style === 'flat' && (
            <label className="block space-y-2 text-sm">
              <span className="text-white/80">Around the edge</span>
              <select value={settings.edge} onChange={e => update({ edge: e.target.value as RoofEdge })} className="h-10 w-full rounded-lg border border-white/20 bg-black/20 px-2 text-sm text-white [&>option]:bg-[#10251f]">
                {Object.entries(ROOF_EDGES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
          )}
          <label className="block space-y-2 text-sm">
            <span className="text-white/80">Covering</span>
            <select value={settings.material} onChange={e => update({ material: e.target.value as RoofMaterial })} className="h-10 w-full rounded-lg border border-white/20 bg-black/20 px-2 text-sm text-white [&>option]:bg-[#10251f]">
              {Object.entries(ROOF_MATERIALS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <ColorPicker label="Roof colour" value={settings.color} colors={[]} onChange={color => update({ color })} />
        </>
      )}
    </div>
  );
}
