import { useDeferredValue, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { categoriesIn, categoryLabel } from '../../lib/catalog';
import type { FurnitureItem } from '../../lib/design-context';
import { isBuiltIn, searchItems } from '../../lib/library';
import type { Category } from '../../lib/site-content';
import { Button } from '../ui/button';
import { FurnitureLibraryItem } from './FurnitureLibraryItem';

const PAGE = 40;
const fieldClass = 'h-11 w-full rounded-lg border border-white/20 bg-black/20 text-sm text-white placeholder:text-white/60';

/** Search and browse everything that can go in a room. The store's own items come first. */
export function FurnitureLibrary({ items, categories, onAdd }: { items: FurnitureItem[]; categories: Category[]; onAdd: (item: FurnitureItem) => void }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [shown, setShown] = useState(PAGE);
  const search = useDeferredValue(query);
  const groups = useMemo(() => categoriesIn(items, categories), [items, categories]);
  const found = useMemo(
    () => searchItems(items, search, id => categoryLabel(id, categories)).filter(item => !type || item.type === type),
    [items, categories, search, type],
  );
  const own = items.some(item => !isBuiltIn(item));

  return (
    <div className="space-y-4">
      <div className="sticky -top-4 z-10 -mx-4 -mt-4 space-y-2 border-b border-white/10 bg-[#10251f] p-4">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-white/70" aria-hidden />
          <input type="search" aria-label="Search furniture" placeholder="Search furniture" value={query} onChange={e => { setQuery(e.target.value); setShown(PAGE); }} className={`${fieldClass} pl-9 pr-3`} />
        </label>
        <select aria-label="Category" value={type} onChange={e => { setType(e.target.value); setShown(PAGE); }} className={`${fieldClass} px-3 [&>option]:bg-[#10251f]`}>
          <option value="">All categories</option>
          {groups.map(group => <option key={group.type} value={group.type}>{group.label} ({group.count})</option>)}
        </select>
        <p role="status" className="text-sm text-white/75">{found.length.toLocaleString('en-GB')} {found.length === 1 ? 'item' : 'items'}</p>
      </div>
      {found.length === 0 && <p className="text-sm text-white/80">Nothing matches. Try a shorter word or another category.</p>}
      <div className="space-y-2">
        {found.slice(0, shown).map((item, index) => (
          <div key={item.id}>
            {own && (index === 0 || isBuiltIn(found[index - 1]) !== isBuiltIn(item)) && (
              <h3 className="mb-2 mt-3 text-sm font-medium text-[#f3b5a1]">{isBuiltIn(item) ? 'Built-in library' : 'From our store'}</h3>
            )}
            <FurnitureLibraryItem item={item} onAdd={() => onAdd(item)} />
          </div>
        ))}
      </div>
      {found.length > shown && <Button type="button" variant="outline" className="h-11 w-full" onClick={() => setShown(count => count + PAGE)}>Show more</Button>}
      <p className="text-xs text-white/70">Built-in models are from free collections. <a href="/credits" target="_blank" className="underline">See the credits</a></p>
    </div>
  );
}
