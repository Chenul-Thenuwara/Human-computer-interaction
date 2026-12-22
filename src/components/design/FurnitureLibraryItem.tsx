import { useDrag } from 'react-dnd';
import { Plus } from 'lucide-react';
import type { FurnitureItem } from '../../lib/design-context';
import { isInStock } from '../../lib/catalog';
import { isBuiltIn } from '../../lib/library';
import { formatPrice } from '../../lib/site-content';
import { useSiteContent } from '../../lib/site-content-context';
import { ImageWithFallback } from '../ui/image-with-fallback';

export function FurnitureLibraryItem({ item, place, onAdd }: { item: FurnitureItem; /** Read out by screen readers */ place: string; onAdd: () => void }) {
  const { content } = useSiteContent();
  const [{ isDragging }, dragRef] = useDrag(() => ({
    type: 'furniture',
    item: { ...item },
    collect: monitor => ({ isDragging: monitor.isDragging() }),
  }), [item]);
  const price = formatPrice(item.price, content.currency);

  return (
    <button
      type="button"
      ref={node => { dragRef(node); }}
      aria-label={`Add ${item.name} ${place}`}
      onClick={onAdd}
      className={`flex w-full items-center gap-3 rounded-xl border border-white/15 bg-white/5 p-2.5 text-left transition-colors hover:border-[#f3b5a1]/60 hover:bg-white/10 ${isDragging ? 'opacity-50' : ''}`}
    >
      {item.imageUrl ? (
        <ImageWithFallback src={item.imageUrl} alt="" loading="lazy" className={`size-14 shrink-0 rounded-lg ${isBuiltIn(item) ? 'bg-[#efece5] object-contain p-0.5' : 'object-cover'}`} />
      ) : (
        <span className="size-14 shrink-0 rounded-lg border border-white/20" style={{ backgroundColor: item.color }} />
      )}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-medium">{item.name}</span>
        <span className="block text-xs text-white/75">{item.width} × {item.depth} × {item.height} m</span>
        {price && <span className="block text-xs text-[#f3b5a1]">{price}</span>}
        {!isInStock(item) && <span className="block text-xs font-medium text-amber-300">Out of stock</span>}
      </span>
      <Plus className="size-5 shrink-0 text-white/80" aria-hidden />
    </button>
  );
}
