/**
 * The Menu as a small trail map: a dotted path down the hill through the seven
 * stops, an icon at each, and the stop the visitor is on marked.
 */

/** Where the path passes each stop, in px from the left of the map. */
const XS = [22, 48, 20, 50, 22, 48, 24];
/** Must match the row height of `.menu li a` in style.css. */
const ROW = 56;

/** 24px line icons, keyed by section id. */
const ICONS: Record<string, string> = {
  dome: '<path d="M4 20h16M6 20v-7a6 6 0 0 1 12 0v7M12 7v6l4-4"/>',
  cabin: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l5 5"/>',
  workshop: '<path d="M4 20l9-9M11 6l3-3 7 7-3 3z"/>',
  tools: '<path d="M15 4a5 5 0 0 0-5 7l-6 6 3 3 6-6a5 5 0 0 0 7-6l-3 3-3-1-1-3z"/>',
  camp: '<path d="M3 20h18M5 20l7-14 7 14M12 12v8M10 4l4 4M14 4l-4 4"/>',
  lookout: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8"/>',
  pitch: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M4 8l8 6 8-6"/>',
};

/** A smooth winding line through the stops. */
function trailPath(): string {
  const y = (i: number) => ROW * i + ROW / 2;
  return XS.slice(1).reduce(
    (d, x, i) => `${d} C${XS[i]} ${y(i) + ROW / 2} ${x} ${y(i) + ROW / 2} ${x} ${y(i + 1)}`,
    `M${XS[0]} ${y(0)}`,
  );
}

export function initMenu(): void {
  const header = document.querySelector<HTMLElement>('.menu')!;
  const button = header.querySelector<HTMLButtonElement>('#menu-button')!;
  const trail = header.querySelector<HTMLElement>('#trail')!;
  const links = [...trail.querySelectorAll<HTMLAnchorElement>('a')];
  const sections = links.map((a) => document.getElementById(a.hash.slice(1))!);

  trail.querySelector('ol')!.insertAdjacentHTML(
    'beforebegin',
    `<svg class="trail-line" width="72" height="${ROW * XS.length}" aria-hidden="true"><path d="${trailPath()}"/></svg>`,
  );
  links.forEach((link, i) => {
    link.insertAdjacentHTML(
      'afterbegin',
      `<span class="trail-node" style="left:${XS[i] - 16}px"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[link.hash.slice(1)] ?? ''}</svg></span>`,
    );
  });

  /** The last stop whose top has passed the middle of the window. */
  const current = () => Math.max(0, sections.findLastIndex((s) => s.getBoundingClientRect().top <= window.innerHeight / 2));
  const mark = () => {
    const here = current();
    links.forEach((link, i) => {
      if (i === here) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  const isOpen = () => !trail.hidden;
  const open = (focus: boolean) => {
    mark();
    trail.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    // A short window scrolls the map: show where the visitor is.
    links[current()].scrollIntoView({ block: 'nearest' });
    if (focus) links[current()].focus();
  };
  const close = (returnFocus: boolean) => {
    trail.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (returnFocus) button.focus({ preventScroll: true });
  };

  // A click from the keyboard has no click count.
  button.addEventListener('click', (e) => (isOpen() ? close(false) : open(e.detail === 0)));
  trail.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('a')) return;
    close(false);
    // Following the fragment moves focus after this handler, so take it back afterwards.
    window.setTimeout(() => button.focus({ preventScroll: true }));
  });
  window.addEventListener('scroll', () => { if (isOpen()) mark(); }, { passive: true });
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !header.contains(e.target as Node)) close(header.contains(document.activeElement));
  }, true);
  header.addEventListener('focusout', (e) => {
    if (isOpen() && e.relatedTarget && !header.contains(e.relatedTarget as Node)) close(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) {
      e.preventDefault();
      close(true);
      return;
    }
    if (!header.contains(e.target as Node) || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    if (!isOpen()) {
      open(true);
      return;
    }
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1
      : at < 0 ? current() : (at + step + links.length) % links.length;
    links[next].focus();
  });
}
