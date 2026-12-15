import { truncate } from '../lib/songs';
import { Icon } from './icons';

export interface SidebarItem {
  id: number;
  label: string;
  searching?: boolean;
}

export function Sidebar({
  open,
  onToggle,
  items,
  currentId,
  onSelect,
}: {
  open: boolean;
  onToggle: () => void;
  items: SidebarItem[];
  currentId?: number;
  onSelect: (id: number) => void;
}) {
  return (
    // On small screens the open sidebar lies over the page, so the page never gets squeezed.
    <div className={`w-14 shrink-0 ${open ? 'md:w-64' : ''}`}>
      {open && (
        <div
          aria-hidden="true"
          onClick={onToggle}
          className="fixed inset-0 z-30 bg-selah-primary/50 md:hidden"
        />
      )}
      <nav
        aria-label="Previous searches"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open && window.innerWidth < 768) onToggle();
        }}
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-selah-primary text-white transition-[width] duration-200 ${open ? 'w-64' : 'w-14'}`}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={open ? 'Collapse sidebar' : 'Expand sidebar'}
          title={open ? 'Collapse sidebar' : 'Expand sidebar'}
          className={`icon-btn m-1.5 hover:bg-white/10 focus-visible:outline-selah-accent ${open ? 'self-end' : ''}`}
        >
          <Icon name={open ? 'left' : 'right'} />
        </button>
        {open && (
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-4 pt-1">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-current={item.id === currentId ? 'page' : undefined}
                  title={truncate(item.label, 200)}
                  className="min-h-11 w-full truncate rounded-lg px-3 text-left text-sm hover:bg-white/10 focus-visible:outline-offset-0 focus-visible:outline-selah-accent aria-[current=page]:bg-white/15"
                >
                  {item.searching && <span className="text-white/75">Searching: </span>}
                  {truncate(item.label, 80)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </div>
  );
}
