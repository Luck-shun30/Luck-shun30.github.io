/**
 * Keeps the visitor's place when the page changes shape under them: the switch
 * from the plain page to the 3D world, a reload or a return to the page, and a
 * lost 3D context. A place is a section and how far into it the window top is.
 */
export interface Place { id: string; f: number }

const KEY = 'place';
const sections = () => [...document.querySelectorAll<HTMLElement>('main > .stop')];

/** What the visitor last did to say where they want to be, before the world was up. */
let intent: 'scroll' | 'link' | null = null;

export function placeNow(): Place | null {
  if (window.scrollY < 8) return null;
  const el = sections().findLast((s) => s.getBoundingClientRect().top <= window.innerHeight / 2);
  return el ? { id: el.id, f: -el.getBoundingClientRect().top / Math.max(1, el.offsetHeight) } : null;
}

export function goTo(place: Place): void {
  const el = document.getElementById(place.id);
  if (!el) return;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + place.f * el.offsetHeight + 1, behavior: 'instant' });
  // Held off only while the place was being set: back and forward need it again.
  history.scrollRestoration = 'auto';
}

export function initPlace(): void {
  const scrolled = () => { intent = 'scroll'; };
  window.addEventListener('wheel', scrolled, { passive: true });
  window.addEventListener('touchmove', scrolled, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) scrolled();
  });
  document.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a[href^="#"]')) intent = 'link';
  });
  // Only the world needs this: the browser restores the plain page by itself.
  const save = () => {
    if (!document.documentElement.classList.contains('world')) return;
    remember(placeNow());
  };
  window.addEventListener('pagehide', save);
}

export function remember(place: Place | null): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(place));
  } catch { /* storage is blocked: a reload starts from the hash */ }
}

/** Where to put the visitor now that the sections have grown. Read before they do. */
export function wanted(): Place | null {
  const hash = location.hash ? { id: location.hash.slice(1), f: 0 } : null;
  // Scrolled about the plain page: land at the start of the stop they were reading.
  if (intent === 'scroll') {
    const at = placeNow();
    return at && { id: at.id, f: 0 };
  }
  if (intent === 'link') return hash;
  const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
  if (how === 'reload' || how === 'back_forward') {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Place | null;
      if (saved) {
        history.scrollRestoration = 'manual';
        return saved;
      }
    } catch { /* as above */ }
  }
  return hash;
}
