import { useState } from 'react';
import { ArrowLeftRight, Copy, RotateCw, Trash2, X } from 'lucide-react';
import { findAlternatives } from '../../lib/catalog';
import type { FurnitureItem } from '../../lib/design-context';
import { estimatePiece, formatEstimate } from '../../lib/estimate';
import { useMeasures } from '../../lib/units';
import { useMoney } from '../../lib/use-money';
import { FavouriteButton } from '../FavouriteButton';
import { useSiteContent } from '../../lib/site-content-context';
import { Button } from '../ui/button';
import { ImageWithFallback } from '../ui/image-with-fallback';
import { ColorPicker } from './ColorPicker';
import { MeasureSlider } from './MeasureSlider';
import { ShadeSlider } from './ShadeSlider';

interface ItemPanelProps {
  item: FurnitureItem;
  /** Everything it could be swapped for */
  catalog: FurnitureItem[];
  /** The highest its base can go */
  maxElevation: number;
  onChange: (changes: Partial<FurnitureItem>) => void;
  onRotate: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onSwap: (replacement: FurnitureItem) => void;
  onClose: () => void;
}

export function ItemPanel({ item, catalog, maxElevation, onChange, onRotate, onDuplicate, onRemove, onSwap, onClose }: ItemPanelProps) {
  const { content } = useSiteContent();
  const money = useMoney();
  const { size } = useMeasures();
  const [swapping, setSwapping] = useState(false);
  const alternatives = swapping ? findAlternatives(item, catalog, 6) : [];
  return (
    <section aria-label={`Selected: ${item.name}`} className="space-y-5 border-b-4 border-peach/60 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-lg">{item.name}</h3>
          <p className="text-sm text-white/75">{size(item.width, item.depth, item.height)}</p>
          <p className="text-sm text-peach">{formatEstimate(estimatePiece(item, money), money)}</p>
        </div>
        {item.catalogId && <FavouriteButton item={item} className="-mr-2 size-10" />}
        <Button type="button" variant="ghost" size="icon" aria-label="Stop editing this item" onClick={onClose} className="size-10"><X /></Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" onClick={onRotate} className="h-10"><RotateCw aria-hidden /> Turn 90°</Button>
        <Button type="button" variant="outline" onClick={onDuplicate} className="h-10"><Copy aria-hidden /> Duplicate</Button>
        <Button type="button" variant="outline" onClick={onRemove} className="col-span-2 h-10 text-red-300 hover:bg-red-500/10 hover:text-red-200"><Trash2 aria-hidden /> Remove</Button>
      </div>
      <div className="rounded-xl border border-white/15">
        <button type="button" aria-expanded={swapping} onClick={() => setSwapping(!swapping)} className="flex min-h-11 w-full items-center gap-2 px-3 text-sm hover:bg-white/5"><ArrowLeftRight className="size-4" aria-hidden /> Swap for something similar</button>
        {swapping && (
          <div className="space-y-2 p-3 pt-1">
            {alternatives.length === 0 && <p className="text-sm text-white/80">There is nothing similar in the library.</p>}
            {alternatives.map(alternative => (
              <button key={alternative.id} type="button" onClick={() => onSwap(alternative)} className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-white/20 px-2 py-1.5 text-left text-sm hover:bg-white/10">
                {alternative.imageUrl && <ImageWithFallback src={alternative.imageUrl} alt="" className="size-10 shrink-0 rounded-md bg-lichen object-contain" />}
                <span className="line-clamp-2 min-w-0 flex-1">{alternative.name}</span>
                <span className="whitespace-nowrap text-white/75">{size(alternative.width, alternative.depth)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {item.mount !== 'ceiling' && <MeasureSlider label="Height above floor" min={0} max={maxElevation} step={0.05} unit="cm" value={item.elevation ?? 0} onChange={elevation => onChange({ elevation })} />}
      <ColorPicker label="Furniture colour" value={item.color} colors={content.furnitureColors} onChange={color => onChange({ color, natural: false })} />
      {item.originalColor && !item.natural && <Button type="button" variant="outline" className="h-10 w-full" onClick={() => onChange({ natural: true, color: item.originalColor })}>Back to its real materials</Button>}
      <ShadeSlider label="Shade" value={item.shade ?? 0} onChange={shade => onChange({ shade })} />
    </section>
  );
}
