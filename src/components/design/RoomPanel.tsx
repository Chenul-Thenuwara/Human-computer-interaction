import { useState, type ReactNode } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useDesign, type Ceiling, type RoomData, type WallFeature, type WallSide } from '../../lib/design-context';
import { useSiteContent } from '../../lib/site-content-context';
import { MATERIALS, type MaterialId } from '../../lib/materials';
import { FEATURE_DEFAULTS, FEATURE_STYLES, STYLE_SIZES, MAX_WALL_THICKNESS, MIN_WALL_THICKNESS, fitFeature, newFeature, wallLength, wallSides, wallThickness } from '../../lib/walls';
import { floorArea, wallName } from '../../lib/shape';
import { Button } from '../ui/button';
import { ColorPicker } from './ColorPicker';
import { MaterialPicker } from './MaterialPicker';
import { MeasureSlider } from './MeasureSlider';
import { UnitChoice } from './UnitChoice';
import { useMeasures } from '../../lib/units';
import { RoofEditor } from './RoofEditor';
import { ShapeEditor } from './ShapeEditor';
import { ShadeSlider } from './ShadeSlider';

const FEATURE_NAMES: Record<WallFeature['type'], string> = { door: 'Door', window: 'Window', opening: 'Opening' };
const selectClass = 'h-10 w-full rounded-lg border border-white/20 bg-black/20 px-2 text-sm text-white disabled:opacity-50 [&>option]:bg-forest';

/** A new surface starts in its own colour. */
const natural = (material: MaterialId | undefined, current: string) => (material ? MATERIALS[material].color : current);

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
  const styles = Object.entries(FEATURE_STYLES[feature.type]);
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
            update({ type, style: undefined, color: undefined, ...FEATURE_DEFAULTS[type] });
          }}>
          {Object.entries(FEATURE_NAMES).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
        </select>
        <select aria-label="Wall" value={feature.wall} disabled={disabled} className={selectClass}
          onChange={e => update({ wall: e.target.value as WallSide })}>
          {wallSides(room).map(side => <option key={side} value={side}>{wallName(side)}</option>)}
        </select>
        <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${name.toLowerCase()}`} disabled={disabled} onClick={() => removeWallFeature(feature.id)} className="size-10 text-red-300 hover:bg-red-500/10 hover:text-red-200">
          <Trash2 />
        </Button>
      </div>
      {styles.length > 0 && (
        <select aria-label={`${name} style`} value={feature.style ?? styles[0][0]} disabled={disabled} className={selectClass}
          onChange={e => update({ style: e.target.value, color: undefined, ...FEATURE_DEFAULTS[feature.type], ...STYLE_SIZES[e.target.value] })}>
          {styles.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      )}
      <MeasureSlider label={`${name} position`} value={fitted.position} min={fitted.width / 2} max={length - fitted.width / 2} onChange={position => update({ position })} disabled={disabled} />
      <MeasureSlider label={`${name} width`} value={fitted.width} min={0.5} max={Math.min(8, length)} onChange={width => update({ width })} disabled={disabled} />
      <MeasureSlider label={`${name} height`} value={fitted.height} min={0.4} max={room.height - fitted.elevation} onChange={height => update({ height })} disabled={disabled} />
      {feature.type === 'window' && (
        <MeasureSlider label="Height above floor" value={fitted.elevation} min={0} max={room.height - 0.4} onChange={elevation => update({ elevation })} disabled={disabled} />
      )}
      {styles.length > 0 && <ColorPicker label={feature.type === 'door' ? 'Door colour' : 'Frame colour'} value={feature.color ?? '#f4f1ea'} colors={[]} onChange={color => update({ color })} disabled={disabled} />}
    </li>
  );
}

/** Kept to itself while typing, so a name is one step to undo and can't be left empty. */
function RoomName({ data, disabled }: { data: RoomData; disabled?: boolean }) {
  const { renameRoom } = useDesign();
  const [name, setName] = useState(data.name);
  const store = () => {
    const wanted = name.trim();
    if (wanted && wanted !== data.name) renameRoom(data.id, wanted);
    setName(wanted || data.name);
  };
  return (
    <label className="block space-y-2 text-sm">
      <span className="text-white/80">Room name</span>
      <input
        value={name} maxLength={40} disabled={disabled}
        onChange={e => setName(e.target.value)} onBlur={store} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
        className="h-11 w-full rounded-lg border border-white/20 bg-black/20 px-3 text-base text-white disabled:opacity-50"
      />
    </label>
  );
}

export function RoomPanel({ data, locked, onSelectItem }: { data: RoomData; locked?: boolean; onSelectItem?: (id: string) => void }) {
  const { area } = useMeasures();
  const { currentDesign, updateDesign, updateDesignRoom, updateWallColor, addWallFeature } = useDesign();
  const { content } = useSiteContent();
  const [perWall, setPerWall] = useState(!!data.room.wallThicknesses || !!data.room.wallColors || !!data.room.wallMaterials);
  const { room } = data;
  const rooms = currentDesign?.rooms ?? [];
  const houseRoof = rooms.length > 1 ? currentDesign?.roof : undefined;
  const features = room.features ?? [];
  const ceiling: Ceiling = room.ceiling ?? { style: 'flat' };
  const paintWholeBuilding = () => {
    updateDesign({ rooms: rooms.map(other => ({ ...other, room: { ...other.room, facadeMaterial: room.facadeMaterial, facadeColor: room.facadeColor ?? room.wallColor } })) });
    toast.success('Every room now looks like this from outside');
  };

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

      <PanelSection title="Name and size" open>
        <RoomName key={data.name} data={data} disabled={locked} />
        <MeasureSlider label="Width" value={room.width} min={1} max={30} onChange={width => updateDesignRoom({ width })} disabled={locked} />
        <MeasureSlider label="Length" value={room.length} min={1} max={30} onChange={length => updateDesignRoom({ length })} disabled={locked} />
        <MeasureSlider label="Height" value={room.height} min={2} max={8} onChange={height => updateDesignRoom({ height })} disabled={locked} />
        <p className="text-sm text-white/70">Measured inside the walls.{room.outline && ` Floor area ${area(floorArea(room), 1)}.`}</p>
        <UnitChoice />
      </PanelSection>

      <PanelSection title="Room shape">
        <ShapeEditor data={data} disabled={locked} />
      </PanelSection>

      <PanelSection title="Walls" open>
        <MeasureSlider
          label={perWall ? 'Thickness, all walls' : 'Wall thickness'} unit="cm" step={0.01}
          value={room.wallThickness ?? wallThickness({ ...room, wallThicknesses: undefined }, 'front')}
          min={MIN_WALL_THICKNESS} max={MAX_WALL_THICKNESS}
          onChange={thickness => updateDesignRoom({ wallThickness: thickness, wallThicknesses: undefined })}
          disabled={locked}
        />
        <MaterialPicker label={perWall ? 'Surface, all walls' : 'Wall surface'} use="wall" value={room.wallMaterial} none="Paint" onChange={wallMaterial => updateDesignRoom({ wallMaterial, wallMaterials: undefined, wallColors: undefined, wallColor: natural(wallMaterial, room.wallColor) })} disabled={locked} />
        <ColorPicker label={perWall ? 'Colour, all walls' : 'Wall colour'} value={room.wallColor} colors={content.wallColors} onChange={color => updateWallColor('all', color)} disabled={locked} />
        <label className="flex min-h-10 items-center gap-3 text-sm">
          <input type="checkbox" checked={perWall} onChange={e => setPerWall(e.target.checked)} className="size-5 accent-peach" />
          Set each wall separately
        </label>
        {perWall && wallSides(room).map(side => (
          <fieldset key={side} className="space-y-4 rounded-xl border border-white/15 p-3">
            <legend className="px-1 text-sm font-medium">{wallName(side)}</legend>
            <MeasureSlider
              label={`${wallName(side)} thickness`} unit="cm" step={0.01}
              value={wallThickness(room, side)} min={MIN_WALL_THICKNESS} max={MAX_WALL_THICKNESS}
              onChange={thickness => updateDesignRoom({ wallThicknesses: { ...room.wallThicknesses, [side]: thickness } })}
              disabled={locked}
            />
            <MaterialPicker label={`${wallName(side)} surface`} use="wall" value={room.wallMaterials?.[side]} none="Same as the others"
              onChange={material => updateDesignRoom({ wallMaterials: { ...room.wallMaterials, [side]: material }, wallColors: { ...room.wallColors, [side]: material && MATERIALS[material].color } })} disabled={locked} />
            <ColorPicker label={`${wallName(side)} colour`} value={room.wallColors?.[side] ?? room.wallColor} colors={content.wallColors} onChange={color => updateWallColor(side, color)} disabled={locked} />
          </fieldset>
        ))}
        <p className="text-sm text-white/70">Where two rooms touch, they share one wall at the thicker setting.</p>
      </PanelSection>

      <PanelSection title="Outside of the walls">
        <MaterialPicker label="Outside surface" use="wall" value={room.facadeMaterial} none="Same as inside" onChange={facadeMaterial => updateDesignRoom({ facadeMaterial, facadeColor: facadeMaterial && MATERIALS[facadeMaterial].color })} disabled={locked} />
        <ColorPicker label="Outside colour" value={room.facadeColor ?? room.wallColor} colors={content.wallColors} onChange={facadeColor => updateDesignRoom({ facadeColor })} disabled={locked} />
        {rooms.length > 1 && (
          <Button type="button" variant="outline" className="h-10 w-full" onClick={paintWholeBuilding} disabled={locked}>
            Use this on the whole building
          </Button>
        )}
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
              type="checkbox" checked={!!houseRoof} className="size-5 accent-peach"
              onChange={e => updateDesign({ roof: e.target.checked ? room.roof ?? { style: 'gable' } : undefined })}
            />
            One roof over the whole house
          </label>
        )}
        <RoofEditor
          roof={houseRoof ?? room.roof}
          onChange={roof => (houseRoof ? updateDesign({ roof }) : updateDesignRoom({ roof }))}
        />
        <p className="text-sm text-white/70">{houseRoof ? rooms.some(other => other.room.outline) ? 'It follows the shape of all your rooms.' : 'It covers a rectangle around all your rooms.' : ''} To see it, open 3D view and choose “Outside”.</p>
      </PanelSection>

      <PanelSection title="Ceiling">
        <label className="block space-y-2 text-sm">
          <span className="text-white/80">Ceiling type</span>
          <select value={ceiling.style} disabled={locked} className={selectClass} onChange={e => updateDesignRoom({ ceiling: { ...ceiling, style: e.target.value as Ceiling['style'], glow: e.target.value === 'tray' ? '#ffd9a8' : undefined } })}>
            <option value="flat">Flat</option>
            <option value="tray">Raised middle with lowered edge</option>
          </select>
        </label>
        {ceiling.style === 'tray' && (
          <label className="flex min-h-10 items-center gap-3 text-sm">
            <input type="checkbox" checked={!!ceiling.glow} disabled={locked} onChange={e => updateDesignRoom({ ceiling: { ...ceiling, glow: e.target.checked ? '#ffd9a8' : undefined } })} className="size-5 accent-peach" />
            Hidden light around the edge
          </label>
        )}
        <MaterialPicker label="Ceiling surface" use="wall" value={ceiling.material} none="Paint" onChange={material => updateDesignRoom({ ceiling: { ...ceiling, material, color: material && MATERIALS[material].color } })} disabled={locked} />
        <ColorPicker label="Ceiling colour" value={ceiling.color ?? '#f7f5f0'} colors={content.wallColors} onChange={color => updateDesignRoom({ ceiling: { ...ceiling, color } })} disabled={locked} />
        <p className="text-sm text-white/70">To see it, open 3D view and choose “Walk”.</p>
      </PanelSection>

      <PanelSection title="Floor and shade">
        <MaterialPicker label="Floor surface" use="floor" value={room.floorMaterial} onChange={floorMaterial => updateDesignRoom({ floorMaterial, floorColor: natural(floorMaterial, room.floorColor) })} disabled={locked} />
        <ColorPicker label="Floor colour" value={room.floorColor} colors={content.floorColors} onChange={floorColor => updateDesignRoom({ floorColor })} disabled={locked} />
        <ShadeSlider label="Room shade" hint="Walls, floor and furniture" value={room.shade ?? 0} onChange={shade => updateDesignRoom({ shade })} disabled={locked} />
      </PanelSection>
    </>
  );
}

