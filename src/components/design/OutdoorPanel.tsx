import { useState, type ReactNode } from 'react';
import { Copy, Fence, Plus, RotateCw, Trash2, X } from 'lucide-react';
import { barrierLength, BARRIERS, GATES, OUTDOOR_LIBRARY, resizeBarrier, resizeModel, STRUCTURES, SURFACES, turnOutdoor, type BarrierStyle, type GateStyle, type LibraryItem, type OutdoorItem, type Railing, type Surface } from '../../lib/outdoor';
import { Button } from '../ui/button';
import { ColorPicker } from './ColorPicker';
import { MATERIALS } from '../../lib/materials';
import { MaterialPicker } from './MaterialPicker';
import { MeasureSlider } from './MeasureSlider';
import { PanelSection } from './RoomPanel';

const selectClass = 'h-10 w-full rounded-lg border border-white/20 bg-black/20 px-2 text-sm text-white [&>option]:bg-[#10251f]';
const RAILINGS: Record<Railing, string> = { glass: 'Glass', bars: 'Metal bars', solid: 'Solid wall', none: 'None' };
const barrierOptions = Object.entries(BARRIERS).map(([id, { label }]) => <option key={id} value={id}>{label}</option>);

const Choice = ({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) => (
  <label className="block space-y-2 text-sm">
    <span className="text-white/80">{label}</span>
    <select value={value} onChange={e => onChange(e.target.value)} className={selectClass}>{children}</select>
  </label>
);

/** Ready-made models (`children`) and the parts that are drawn to size. On upper floors only building parts and railings make sense. */
export function OutdoorLibrary({ upstairs, onAdd, onEnclose, children }: { upstairs: boolean; children: ReactNode; onAdd: (item: LibraryItem) => void; onEnclose: (style: BarrierStyle) => void }) {
  const [style, setStyle] = useState<BarrierStyle>('panel');
  const [tab, setTab] = useState<'parts' | 'models'>('parts');
  return (
    <>
      <div role="group" aria-label="What to add" className="grid grid-cols-2 gap-1 rounded-xl bg-black/25 p-1">
        {([['parts', 'Ground and parts'], ['models', '3D models']] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`min-h-11 rounded-lg px-2 text-sm transition-colors ${tab === id ? 'bg-white/15 font-medium' : 'text-white/80 hover:bg-white/10'}`}>{label}</button>
        ))}
      </div>
      {tab === 'models' ? children : <>
      {!upstairs && <section className="space-y-3 rounded-xl border border-white/15 bg-white/5 p-3">
        <Choice label="Close in the whole garden with" value={style} onChange={value => setStyle(value as BarrierStyle)}>{barrierOptions}</Choice>
        <Button type="button" className="h-10 w-full" onClick={() => onEnclose(style)}><Fence aria-hidden /> Add all four sides</Button>
      </section>}
      {OUTDOOR_LIBRARY.filter(({ label }) => !upstairs || label !== 'Ground').map(({ label, items }) => (
        <section key={label}>
          <h3 className="mb-2 text-sm font-medium text-[#f3b5a1]">{label}</h3>
          <div className="space-y-2">
            {items.map(item => (
              <button key={item.name} type="button" aria-label={`Add ${item.name}`} onClick={() => onAdd(item)} className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-3 text-left text-sm hover:border-[#f3b5a1]/60 hover:bg-white/10">
                <span className="size-6 shrink-0 rounded-md border border-white/30" style={{ backgroundColor: item.color }} aria-hidden />
                <span className="flex-1">{item.name}</span>
                <Plus className="size-5 text-white/80" aria-hidden />
              </button>
            ))}
          </div>
        </section>
      ))}
      </>}
    </>
  );
}

function ItemEditor({ item, onChange, onDuplicate, onRemove, onClose }: { item: OutdoorItem; onChange: (item: OutdoorItem) => void; onDuplicate: () => void; onRemove: () => void; onClose: () => void }) {
  return (
    <section aria-label={`Selected: ${item.name}`} className="space-y-5 border-b-4 border-[#f3b5a1]/60 p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 break-words text-lg">{item.name}</h3>
        <Button type="button" variant="ghost" size="icon" aria-label="Stop editing this item" onClick={onClose} className="size-10"><X /></Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {item.kind !== 'prop' && <Button type="button" variant="outline" className="h-10" onClick={() => onChange(turnOutdoor(item))}><RotateCw aria-hidden /> Turn 90°</Button>}
        <Button type="button" variant="outline" className="h-10" onClick={onDuplicate}><Copy aria-hidden /> Duplicate</Button>
        <Button type="button" variant="outline" className="h-10 text-red-300 hover:bg-red-500/10 hover:text-red-200" onClick={onRemove}><Trash2 aria-hidden /> Remove</Button>
      </div>

      {item.kind === 'ground' && (
        <>
          <Choice label="Surface" value={item.surface} onChange={value => onChange({ ...item, surface: value as Surface, color: SURFACES[value as Surface].color })}>
            {Object.entries(SURFACES).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
          </Choice>
          <MeasureSlider label="Width" min={0.5} max={30} value={item.width} onChange={width => onChange({ ...item, width })} />
          <MeasureSlider label="Length" min={0.5} max={30} value={item.length} onChange={length => onChange({ ...item, length })} />
        </>
      )}

      {item.kind === 'barrier' && (
        <>
          <Choice label="Type" value={item.style} onChange={value => {
            const { label, color } = BARRIERS[value as BarrierStyle];
            onChange({ ...item, style: value as BarrierStyle, name: label, color });
          }}>{barrierOptions}</Choice>
          <MeasureSlider label="Length" min={0.5} max={40} value={barrierLength(item)} onChange={length => onChange(resizeBarrier(item, length))} />
          <MeasureSlider label="Height" min={0.3} max={3} value={item.height} onChange={height => onChange({ ...item, height })} />
          <div className="space-y-3">
            <p className="text-sm text-white/80">Gates</p>
            {item.gates.map(gate => {
              const update = (changes: Partial<typeof gate>) => onChange({ ...item, gates: item.gates.map(g => (g.id === gate.id ? { ...g, ...changes } : g)) });
              const length = barrierLength(item);
              return (
                <div key={gate.id} className="space-y-4 rounded-xl border border-white/15 bg-black/15 p-3">
                  <div className="flex gap-2">
                    <select aria-label="Gate type" value={gate.style} className={selectClass} onChange={e => update({ style: e.target.value as GateStyle, width: GATES[e.target.value as GateStyle].width })}>
                      {Object.entries(GATES).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove gate" className="size-10 text-red-300 hover:bg-red-500/10 hover:text-red-200" onClick={() => onChange({ ...item, gates: item.gates.filter(g => g.id !== gate.id) })}><Trash2 /></Button>
                  </div>
                  <MeasureSlider label="Gate position" min={0} max={length} value={Math.min(gate.position, length)} onChange={position => update({ position })} />
                  <MeasureSlider label="Gate width" min={0.7} max={Math.min(6, length)} value={Math.min(gate.width, length)} onChange={width => update({ width })} />
                </div>
              );
            })}
            <Button type="button" variant="outline" className="h-10 w-full" onClick={() => {
              const length = barrierLength(item);
              // Put it beyond the last gate when there is room, otherwise in the middle
              const last = Math.max(0, ...item.gates.map(gate => gate.position + gate.width / 2));
              const position = item.gates.length && last + 1.5 < length ? last + 1 : length / 2;
              onChange({ ...item, gates: [...item.gates, { id: crypto.randomUUID(), style: 'single', position, width: GATES.single.width }] });
            }}><Plus aria-hidden /> Add a gate</Button>
          </div>
        </>
      )}

      {item.kind === 'structure' && (
        <>
          <MeasureSlider label="Width" min={0.1} max={30} value={item.width} onChange={width => onChange({ ...item, width })} />
          <MeasureSlider label="Length" min={0.1} max={30} value={item.length} onChange={length => onChange({ ...item, length })} />
          <MeasureSlider label={item.style === 'slab' || item.style === 'balcony' ? 'Thickness' : 'Height'} min={0.1} max={STRUCTURES[item.style].maxHeight} step={0.05} value={item.height} onChange={height => onChange({ ...item, height })} />
          {['slab', 'column', 'block', 'screen'].includes(item.style) && <MeasureSlider label="Height above floor" min={0} max={12} value={item.base ?? 0} onChange={base => onChange({ ...item, base })} />}
          {(item.style === 'balcony' || item.style === 'slab') && (
            <Choice label="Railing" value={item.railing ?? 'none'} onChange={value => onChange({ ...item, railing: value as Railing })}>
              {Object.entries(RAILINGS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </Choice>
          )}
          <MaterialPicker label="Surface" use="wall" value={item.material} onChange={material => onChange({ ...item, material, color: material ? MATERIALS[material].color : item.color })} />
        </>
      )}

      {item.kind === 'model' && (
        <>
          <MeasureSlider label="Height" min={Math.max(0.05, item.height / 3)} max={item.height * 3} step={0.05} value={item.height} onChange={height => onChange(resizeModel(item, height))} />
          <MeasureSlider label="Height above ground" min={0} max={12} step={0.05} value={item.elevation ?? 0} onChange={elevation => onChange({ ...item, elevation })} />
          {item.originalColor && !item.natural && <Button type="button" variant="outline" className="h-10 w-full" onClick={() => onChange({ ...item, natural: true, color: item.originalColor! })}>Back to its real materials</Button>}
        </>
      )}

      {item.kind === 'prop' && <MeasureSlider label="Height" min={0.3} max={12} value={item.height} onChange={height => onChange({ ...item, height })} />}
      <ColorPicker label="Colour" value={item.color} colors={[]} onChange={color => onChange({ ...item, color, ...(item.kind === 'model' && { natural: false }) } as OutdoorItem)} />
    </section>
  );
}

interface OutdoorPanelProps {
  items: OutdoorItem[];
  selected: OutdoorItem | undefined;
  onSelect: (id: string | null) => void;
  onChange: (item: OutdoorItem) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
}

export function OutdoorPanel({ items, selected, onSelect, onChange, onDuplicate, onRemove }: OutdoorPanelProps) {
  return (
    <>
      {selected && <ItemEditor key={selected.id} item={selected} onChange={onChange} onDuplicate={() => onDuplicate(selected.id)} onRemove={() => onRemove(selected.id)} onClose={() => onSelect(null)} />}
      {items.length === 0 ? (
        <p className="p-4 text-sm text-white/80">Nothing here yet. Add stairs, a balcony, a driveway or a tree, then drag it into place on the plan.</p>
      ) : (
        <PanelSection title={`On this floor (${items.length})`} open>
          <ul className="space-y-1">
            {items.map(item => (
              <li key={item.id}>
                <button type="button" aria-pressed={item.id === selected?.id} onClick={() => onSelect(item.id)} className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-white/10 ${item.id === selected?.id ? 'bg-white/10' : ''}`}>
                  <span className="size-4 shrink-0 rounded border border-white/30" style={{ backgroundColor: item.color }} aria-hidden />
                  <span className="truncate">{item.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
    </>
  );
}
