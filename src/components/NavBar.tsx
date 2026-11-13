import { Link, NavLink, useLocation } from 'react-router-dom';
import { useSettings } from '../store';
import { useUi } from '../ui';
import { useCanEdit } from '../lib/permissions';

const I = {
  globe: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm0 0c-2 2-2 11 0 13m0-13c2 2 2 11 0 13M1.8 6h12.4M1.8 10h12.4',
  index: 'M3 3.5h10M3 8h10M3 12.5h6',
  ship: 'M2 11h12l-2 3H4Zm6-9v9M8 3l4 6H8',
  wish: 'M8 2.2l1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11l-3.5 1.9.8-3.9-2.9-2.7 3.9-.5Z',
  settings: 'M3 4.5h6M12 4.5h1M3 11.5h1M7 11.5h6M10.5 3v3M5.5 10v3',
};

export const NAV = [
  { to: '/', label: 'Globe', icon: I.globe },
  { to: '/index', label: 'Index', icon: I.index },
  { to: '/trips', label: 'Trips', icon: I.ship },
  { to: '/wishlist', label: 'Wishlist', icon: I.wish },
  { to: '/stats', label: 'Stats', icon: I.index },
  { to: '/passport', label: 'Passport', icon: I.ship },
  { to: '/settings', label: 'Settings', icon: I.settings },
];

const Icon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

/** A slim glass bar on top (desktop) and a tab bar at the bottom (phones). */
export function NavBar() {
  const { pathname } = useLocation();
  const settings = useSettings();
  const openAddPlace = useUi((s) => s.openAddPlace);
  const canEdit = useCanEdit();
  const isActive = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to));
  return (
    <>
      <header
        className={`pointer-events-none fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-4 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] transition-colors md:px-6 print:hidden ${
          pathname === '/' ? '' : 'bg-night/85 backdrop-blur-md'
        }`}
      >
        <Link to="/" className="pointer-events-auto flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 text-slate-100">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-teal-400/15 ring-1 ring-teal-300/30">
            <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden>
              <circle cx="8" cy="8" r="6" fill="none" stroke="#5eead4" strokeWidth="1.4" />
              <path d="M8 1.2 9.4 5 8 4.3 6.6 5Z" fill="#f8fafc" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="display block text-[1.35rem]">{settings.title}</span>
            <span className="block text-[10px] font-medium tracking-wide text-slate-400">
              {settings.people[0].name} &amp; {settings.people[1].name}
            </span>
          </span>
        </Link>
        <nav aria-label="Atlas sections" className="glass pointer-events-auto hidden items-center gap-1 rounded-full p-1 md:flex">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              aria-current={isActive(n.to) ? 'page' : undefined}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors ${
                isActive(n.to) ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon d={n.icon} size={15} />
              {n.label}
            </NavLink>
          ))}
          {canEdit && (
            <button type="button" onClick={() => openAddPlace()} className="ml-1 flex items-center gap-1.5 rounded-full bg-teal-400 px-3.5 py-1.5 text-sm font-semibold text-slate-950 hover:bg-teal-300">
              <Icon d="M8 3v10M3 8h10" size={15} />
              Add place
            </button>
          )}
        </nav>
      </header>
      {canEdit && !['/settings','/stats','/passport'].includes(pathname) && (
        <button
          type="button"
          onClick={() => openAddPlace()}
          aria-label="Add a place"
          className="fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] right-4 z-50 grid h-14 w-14 place-items-center rounded-full bg-teal-400 text-slate-950 shadow-[0_10px_30px_-6px_rgba(45,212,191,0.6)] md:hidden print:hidden"
        >
          <Icon d="M8 3v10M3 8h10" size={24} />
        </button>
      )}
      <nav
        aria-label="Atlas sections"
        style={{ background: 'rgba(11,17,32,0.96)' }}
        className="glass fixed inset-x-0 bottom-0 z-50 flex justify-around rounded-none border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            aria-current={isActive(n.to) ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${isActive(n.to) ? 'text-teal-300' : 'text-slate-400'}`}
          >
            <Icon d={n.icon} size={18} />
            {n.label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
