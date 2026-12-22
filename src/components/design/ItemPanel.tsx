import { Copy, RotateCw, Trash2, X } from 'lucide-react';
import type { FurnitureItem } from '../../lib/design-context';
import { useSiteContent } from '../../lib/site-content-context';
import { Button } from '../ui/button';
import { ColorPicker } from './ColorPicker';
import { MeasureSlider } from './MeasureSlider';
import { ShadeSlider } from './ShadeSlider';

interface ItemPanelProps {
  item: FurnitureItem;
  stock: 'available' | 'out-of-stock' | 'removed';
  alternatives: FurnitureItem[];
  /** The highest its base can go */
  maxElevation: number;
  onChange: (changes: Partial<FurnitureItem>) => void;
  onRotate: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onSwap: (replacement: FurnitureItem) => void;
  onClose: () => void;
}

export function ItemPanel({ item, stock, alternatives, maxElevation, onChange, onRotate, onDuplicate, onRemove, onSwap, onClose }: ItemPanelProps) {
  const { content } = useSiteContent();
  return (
    <section aria-label={`Selected: ${item.name}`} className="space-y-5 border-b-4 border-[#f3b5a1]/60 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-lg">{item.name}</h3>
          <p className="text-sm text-white/75">{item.width} × {item.depth} × {item.height} m</p>
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label="Stop editing this item" onClick={onClose} className="size-10"><X /></Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" onClick={onRotate} className="h-10"><RotateCw aria-hidden /> Turn 90°</Button>
        <Button type="button" variant="outline" onClick={onDuplicate} className="h-10"><Copy aria-hidden /> Duplicate</Button>
        <Button type="button" variant="outline" onClick={onRemove} className="col-span-2 h-10 text-red-300 hover:bg-red-500/10 hover:text-red-200"><Trash2 aria-hidden /> Remove</Button>
      </div>
      {stock !== 'available' && (
        <div role="status" className="space-y-2 rounded-xl border border-amber-300/40 p-3">
          <p className="font-medium text-amber-300">{stock === 'removed' ? 'No longer in the catalogue' : 'Out of stock'}</p>
          <p className="text-sm text-white/80">{alternatives.length > 0 ? 'Swap for something similar that is in stock:' : 'Nothing similar is in stock right now.'}</p>
          {alternatives.map(alternative => (
            <button key={alternative.id} type="button" onClick={() => onSwap(alternative)} className="flex min-h-10 w-full items-center justify-between gap-3 rounded-lg border border-white/20 px-3 py-2 text-left text-sm hover:bg-white/10">
              <span>{alternative.name}</span>
              <span className="whitespace-nowrap text-white/75">{alternative.width} × {alternative.depth} m</span>
            </button>
          ))}
        </div>
      )}
      {item.mount !== 'ceiling' && <MeasureSlider label="Height above floor" min={0} max={maxElevation} step={0.05} unit="cm" value={item.elevation ?? 0} onChange={elevation => onChange({ elevation })} />}
      <ColorPicker label="Furniture colour" value={item.color} colors={content.furnitureColors} onChange={color => onChange({ color, natural: false })} />
      {item.originalColor && !item.natural && <Button type="button" variant="outline" className="h-10 w-full" onClick={() => onChange({ natural: true, color: item.originalColor })}>Back to its real materials</Button>}
      <ShadeSlider label="Shade" value={item.shade ?? 0} onChange={shade => onChange({ shade })} />
    </section>
  );
}
