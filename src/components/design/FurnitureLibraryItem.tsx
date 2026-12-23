import { useDrag } from 'react-dnd';
import { Plus } from 'lucide-react';
import type { FurnitureItem } from '../../lib/design-context';
import { estimatePiece, formatEstimate } from '../../lib/estimate';
import { useMeasures } from '../../lib/units';
import { useMoney } from '../../lib/use-money';
import { FavouriteButton } from '../FavouriteButton';
import { ImageWithFallback } from '../ui/image-with-fallback';

export function FurnitureLibraryItem({ item, place, onAdd }: { item: FurnitureItem; /** Read out by screen readers */ place: string; onAdd: () => void }) {
  const money = useMoney();
  const { size } = useMeasures();
  const [{ isDragging }, dragRef] = useDrag(() => ({
    type: 'furniture',
    item: { ...item },
    collect: monitor => ({ isDragging: monitor.isDragging() }),
  }), [item]);
  const price = formatEstimate(estimatePiece(item, money), money);

  return (
    <div className={`flex items-center rounded-xl border border-white/15 bg-white/5 transition-colors hover:border-peach/60 hover:bg-white/10 ${isDragging ? 'opacity-50' : ''}`}>
      <button
        type="button"
        ref={node => { dragRef(node); }}
        aria-label={`Add ${item.name} ${place}`}
        onClick={onAdd}
        className="flex min-w-0 flex-1 items-center gap-3 p-2.5 pr-0 text-left"
      >
        {item.imageUrl ? (
          <ImageWithFallback src={item.imageUrl} alt="" loading="lazy" className={`size-14 shrink-0 rounded-lg ${item.imageUrl.startsWith('/library/thumbs/') ? 'bg-lichen object-contain p-0.5' : 'object-cover'}`} />
        ) : (
          <span className="size-14 shrink-0 rounded-lg border border-white/20" style={{ backgroundColor: item.color }} />
        )}
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-medium">{item.name}</span>
          <span className="block text-xs text-white/75">{size(item.width, item.depth, item.height)}</span>
          {price && <span className="block text-xs text-peach">{price}</span>}
        </span>
        <Plus className="size-5 shrink-0 text-white/80" aria-hidden />
      </button>
      <FavouriteButton item={item} />
    </div>
  );
}
