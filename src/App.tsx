import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BrowserRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { useUi } from './ui';
import { useAtlas, useSettings } from './store';
import { PagePanel, type Turn } from './components/PagePanel';
import { NavBar } from './components/NavBar';
import { HomeOverlay } from './components/HomeOverlay';
import { CountryPage } from './pages/CountryPage';
import { CityPage } from './pages/CityPage';
import { TripPage } from './pages/TripPage';
import { TripsPage } from './pages/TripsPage';
import { WishlistPage } from './pages/WishlistPage';
import { IndexPage } from './pages/IndexPage';
import { ComparePage } from './pages/ComparePage';
import { StatsPage } from './pages/StatsPage';
import { PassportPage } from './pages/PassportPage';
import { SettingsPage } from './pages/SettingsPage';
import { downloadJson } from './data/backup';
import { SaveStatus } from './components/SaveStatus';
import { AccountPanel } from './components/AccountPanel';
import { Sheet } from './components/Sheet';
import { NotFound } from './pages/NotFound';
import { AddPlaceDialog } from './editors/AddPlaceDialog';
import { preloadAlmanacIndex } from './almanac/data';
import { preloadFlagSprite } from './almanac/Flag';

const GlobeView = lazy(() => import('./globe/GlobeView'));

const depthOf = (path: string) => {
  if (path === '/') return 0;
  if (path.startsWith('/city/')) return 3;
  if (path.startsWith('/country/') || path.startsWith('/trip/') || path.startsWith('/compare')) return 2;
  return 1;
};

function Shell() {
  const location = useLocation();
  const navType = useNavigationType();
  const settings = useSettings();
  const status = useAtlas((s) => s.status);
  const error = useAtlas((s) => s.error);
  const init = useAtlas((s) => s.init);
  const until = useUi((s) => s.until);
  const onGlobe = location.pathname === '/';

  // Mount the (heavy) globe the first time it is needed, then keep it alive behind pages.
  const [globeWanted, setGlobeWanted] = useState(onGlobe);
  if (onGlobe && !globeWanted) setGlobeWanted(true);

  // Which way pages move when the route changes.
  const [nav, setNav] = useState<{ path: string; turn: Turn }>({ path: location.pathname, turn: 'forward' });
  if (nav.path !== location.pathname) {
    const back = navType === 'POP' || depthOf(location.pathname) < depthOf(nav.path);
    setNav({ path: location.pathname, turn: back ? 'back' : 'forward' });
  }

  // Each person's colour and hand, available to all CSS.
  useEffect(() => {
    const root = document.documentElement.style;
    const fonts = { caveat: 'var(--font-caveat)', kalam: 'var(--font-kalam)', pencil: 'var(--font-caveat)' };
    settings.people.forEach((p) => {
      root.setProperty(`--ink-${p.key}`, p.ink);
      root.setProperty(`--hand-${p.key}`, fonts[p.hand]);
    });
  }, [settings.people]);

  // The almanac index and flag sprite load once the app is idle, never blocking the globe.
  useEffect(() => {
    if (status !== 'ready') return;
    preloadAlmanacIndex();
    preloadFlagSprite();
  }, [status]);

  return (
    <>
      <a href="#main" className="sr-only-focusable fixed left-2 top-2 z-[100] rounded bg-white px-3 py-2 text-ink">
        Skip to content
      </a>
      <div className="sky" aria-hidden />
      <div
        className="globe-background fixed inset-0 transition-[opacity,filter,transform] duration-700"
        style={{ opacity: onGlobe ? 1 : 0.45, filter: onGlobe ? 'none' : 'blur(6px)', transform: onGlobe ? 'none' : 'scale(0.96)' }}
      >
        {globeWanted && status === 'ready' && (
          <Suspense fallback={<GlobeLoading />}>
            <GlobeView active={onGlobe} until={until ?? undefined} />
          </Suspense>
        )}
      </div>
      {onGlobe && status === 'ready' && <HomeOverlay />}

      <main id="main">
        {status !== 'ready' && (
          <Sheet>
            <h1 className="display text-4xl">{status === 'loading' ? 'Opening the atlas…' : 'Unable to open this atlas'}</h1>
            {error && (
              <p role="alert" className="my-4">
                {error}
              </p>
            )}
            {status === 'error' && (
              <>
                <AccountPanel />
                <button
                  className="btn btn-ghost mt-4"
                  onClick={() => {
                    const raw = localStorage.getItem('our-atlas:v1');
                    if (raw) downloadJson({ raw }, 'our-atlas-local-recovery.json');
                  }}
                >
                  Download local recovery file
                </button>
                <button className="btn btn-ghost mt-4" onClick={() => void init()}>
                  Try again
                </button>
              </>
            )}
          </Sheet>
        )}
        <AnimatePresence initial={false} custom={nav.turn}>
          {!onGlobe && status === 'ready' && (
            <PagePanel key={location.pathname} turn={nav.turn}>
              <Routes location={location}>
                <Route path="/index" element={<IndexPage />} />
                <Route path="/trips" element={<TripsPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/country/:iso3" element={<CountryPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/city/:id" element={<CityPage />} />
                <Route path="/trip/:id" element={<TripPage />} />
                <Route path="/stats" element={<StatsPage />} />
                <Route path="/passport" element={<PassportPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </PagePanel>
          )}
        </AnimatePresence>
      </main>
      <NavBar />
      {status === 'ready' && <AddPlaceDialog />}
      <SaveStatus />
    </>
  );
}

function GlobeLoading() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="h-[min(70vw,520px)] w-[min(70vw,520px)] animate-pulse rounded-full bg-[radial-gradient(circle_at_35%_30%,#22324d,#111a2e_70%)] shadow-[0_0_80px_rgba(45,212,191,0.12)]" />
    </div>
  );
}

export default function App() {
  const init = useAtlas((s) => s.init);
  useEffect(() => {
    init();
  }, [init]);
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
