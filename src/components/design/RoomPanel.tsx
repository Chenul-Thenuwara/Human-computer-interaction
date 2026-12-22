import { useState, type ReactNode } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useDesign, type RoomData, type WallFeature, type WallSide } from '../../lib/design-context';
import { useSiteContent } from '../../lib/site-content-context';
import { FEATURE_DEFAULTS, MAX_WALL_THICKNESS, MIN_WALL_THICKNESS, WALL_SIDES, fitFeature, newFeature, wallLength, wallThickness } from '../../lib/walls';
import { Button } from '../ui/button';
import { ColorPicker } from './ColorPicker';
import { MeasureSlider } from './MeasureSlider';
import { RoofEditor } from './RoofEditor';
import { ShadeSlider } from './ShadeSlider';

const WALL_NAMES: Record<WallSide, string> = { front: 'Top wall', back: 'Bottom wall', left: 'Left wall', right: 'Right wall' };
const FEATURE_NAMES: Record<WallFeature['type'], string> = { door: 'Door', window: 'Window', opening: 'Opening' };
const selectClass = 'h-10 w-full rounded-lg border border-white/20 bg-black/20 px-2 text-sm text-white disabled:opacity-50 [&>option]:bg-[#10251f]';

export function PanelSection({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group border-b border-white/10">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-base font-medium hover:bg-white/5 [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-5 px-4 pb-5 pt-1">{children}</div>
    </details>
  );
}

function FeatureEditor({ feature, data, disabled }: { feature: WallFeature; data: RoomData; disabled?: boolean }) {
  const { updateWallFeature, removeWallFeature } = useDesign();
  const { room } = data;
  const length = wallLength(room, feature.wall);
  const fitted = fitFeature(feature, length, room.height);
  const name = FEATURE_NAMES[feature.type];
  // Refit after every change so a wider or taller one can't stick out of the wall
  const update = (changes: Partial<WallFeature>) => {
    const next = { ...fitted, ...changes };
    updateWallFeature(feature.id, fitFeature(next, wallLength(room, next.wall), room.height));
  };

  return (
    <li className="space-y-4 rounded-xl border border-white/15 bg-black/15 p-3">
      <div className="flex gap-2">
        <select aria-label="Type" value={feature.type} disabled={disabled} className={selectClass}
          onChange={e => {
            const type = e.target.value as WallFeature['type'];
            update({ type, ...FEATURE_DEFAULTS[type] });
          }}>
          {Object.entries(FEATURE_NAMES).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
        </select>
        <select aria-label="Wall" value={feature.wall} disabled={disabled} className={selectClass}
          onChange={e => update({ wall: e.target.value as WallSide })}>
          {WALL_SIDES.map(side => <option key={side} value={side}>{WALL_NAMES[side]}</option>)}
        </select>
        <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${name.toLowerCase()}`} disabled={disabled} onClick={() => removeWallFeature(feature.id)} className="size-10 text-red-300 hover:bg-red-500/10 hover:text-red-200">
          <Trash2 />
        </Button>
      </div>
      <MeasureSlider label={`${name} position`} value={fitted.position} min={fitted.width / 2} max={length - fitted.width / 2} onChange={position => update({ position })} disabled={disabled} />
      <MeasureSlider label={`${name} width`} value={fitted.width} min={0.5} max={Math.min(4, length)} onChange={width => update({ width })} disabled={disabled} />
      <MeasureSlider label={`${name} height`} value={fitted.height} min={0.4} max={room.height - fitted.elevation} onChange={height => update({ height })} disabled={disabled} />
      {feature.type === 'window' && (
        <MeasureSlider label="Height above floor" value={fitted.elevation} min={0} max={room.height - 0.4} onChange={elevation => update({ elevation })} disabled={disabled} />
      )}
    </li>
  );
}

export function RoomPanel({ data, locked, onSelectItem }: { data: RoomData; locked?: boolean; onSelectItem?: (id: string) => void }) {
  const { currentDesign, updateDesign, updateDesignRoom, updateWallColor, addWallFeature } = useDesign();
  const { content } = useSiteContent();
  const [perWall, setPerWall] = useState(!!data.room.wallThicknesses || !!data.room.wallColors);
  const { room } = data;
  const rooms = currentDesign?.rooms ?? [];
  const houseRoof = rooms.length > 1 ? currentDesign?.roof : undefined;
  const features = room.features ?? [];

  return (
    <>
      {locked && (
        <p className="border-b border-white/10 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
          The customer set this room, so its size and colours are locked. You can still change the furniture and roof.
        </p>
      )}

      {onSelectItem && data.furniture.length > 0 && (
        <PanelSection title={`Furniture in this room (${data.furniture.length})`}>
          <ul className="space-y-1">
            {data.furniture.map(item => (
              <li key={item.id}>
                <button type="button" onClick={() => onSelectItem(item.id)} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-white/10">
                  <span className="size-4 shrink-0 rounded border border-white/30" style={{ backgroundColor: item.color }} aria-hidden />
                  <span className="truncate">{item.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}

      <PanelSection title="Room size" open>
        <MeasureSlider label="Width" value={room.width} min={2} max={10} onChange={width => updateDesignRoom({ width })} disabled={locked} />
        <MeasureSlider label="Length" value={room.length} min={2} max={10} onChange={length => updateDesignRoom({ length })} disabled={locked} />
        <MeasureSlider label="Height" value={room.height} min={2} max={4} onChange={height => updateDesignRoom({ height })} disabled={locked} />
        <p className="text-sm text-white/70">Measured inside the walls.</p>
      </PanelSection>

      <PanelSection title="Walls" open>
        <MeasureSlider
          label={perWall ? 'Thickness, all walls' : 'Wall thickness'} unit="cm" step={0.01}
          value={room.wallThickness ?? wallThickness({ ...room, wallThicknesses: undefined }, 'front')}
          min={MIN_WALL_THICKNESS} max={MAX_WALL_THICKNESS}
          onChange={thickness => updateDesignRoom({ wallThickness: thickness, wallThicknesses: undefined })}
          disabled={locked}
        />
        <ColorPicker label={perWall ? 'Colour, all walls' : 'Wall colour'} value={room.wallColor} colors={content.wallColors} onChange={color => updateWallColor('all', color)} disabled={locked} />
        <label className="flex min-h-10 items-center gap-3 text-sm">
          <input type="checkbox" checked={perWall} onChange={e => setPerWall(e.target.checked)} className="size-5 accent-[#f3b5a1]" />
          Set each wall separately
        </label>
        {perWall && WALL_SIDES.map(side => (
          <fieldset key={side} className="space-y-4 rounded-xl border border-white/15 p-3">
            <legend className="px-1 text-sm font-medium">{WALL_NAMES[side]}</legend>
            <MeasureSlider
              label={`${WALL_NAMES[side]} thickness`} unit="cm" step={0.01}
              value={wallThickness(room, side)} min={MIN_WALL_THICKNESS} max={MAX_WALL_THICKNESS}
              onChange={thickness => updateDesignRoom({ wallThicknesses: { ...room.wallThicknesses, [side]: thickness } })}
              disabled={locked}
            />
            <ColorPicker label={`${WALL_NAMES[side]} colour`} value={room.wallColors?.[side] ?? room.wallColor} colors={content.wallColors} onChange={color => updateWallColor(side, color)} disabled={locked} />
          </fieldset>
        ))}
        <p className="text-sm text-white/70">Where two rooms touch, they share one wall at the thicker setting.</p>
      </PanelSection>

      <PanelSection title={`Doors and windows${features.length ? ` (${features.length})` : ''}`} open>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(FEATURE_NAMES) as WallFeature['type'][]).map(type => (
            <Button key={type} type="button" variant="outline" disabled={locked} onClick={() => addWallFeature(newFeature(room, type))} aria-label={`Add ${FEATURE_NAMES[type].toLowerCase()}`} className="h-10 px-1 has-[>svg]:px-1">
              <Plus aria-hidden /> {FEATURE_NAMES[type]}
            </Button>
          ))}
        </div>
        {features.length > 0 && (
          <ul className="space-y-3">
            {features.map(feature => <FeatureEditor key={feature.id} feature={feature} data={data} disabled={locked} />)}
          </ul>
        )}
      </PanelSection>

      <PanelSection title="Roof">
        {rooms.length > 1 && (
          <label className="flex min-h-10 items-center gap-3 text-sm">
            <input
              type="checkbox" checked={!!houseRoof} className="size-5 accent-[#f3b5a1]"
              onChange={e => updateDesign({ roof: e.target.checked ? room.roof ?? { style: 'gable' } : undefined })}
            />
            One roof over the whole house
          </label>
        )}
        <RoofEditor
          roof={houseRoof ?? room.roof}
          onChange={roof => (houseRoof ? updateDesign({ roof }) : updateDesignRoom({ roof }))}
        />
        <p className="text-sm text-white/70">{houseRoof ? 'It covers a rectangle around all your rooms.' : ''} To see it, open 3D view and choose “Outside”.</p>
      </PanelSection>

      <PanelSection title="Floor and shade">
        <ColorPicker label="Floor colour" value={room.floorColor} colors={content.floorColors} onChange={floorColor => updateDesignRoom({ floorColor })} disabled={locked} />
        <ShadeSlider label="Room shade" hint="Walls, floor and furniture" value={room.shade ?? 0} onChange={shade => updateDesignRoom({ shade })} disabled={locked} />
      </PanelSection>
    </>
  );
}

