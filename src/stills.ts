/**
 * One still image per stop for the page without 3D. They are added only when 3D
 * is off, so a visitor who gets the scene never downloads them. Without script
 * the same markup comes from the <noscript> blocks in index.html.
 */
export function showStills(): void {
  document.documentElement.classList.add('no3d');
  for (const section of document.querySelectorAll('main > .stop')) {
    if (section.querySelector('.still')) continue;
    const path = `${import.meta.env.BASE_URL}stills/${section.id}`;
    section.insertAdjacentHTML(
      'afterbegin',
      `<picture class="still"><source media="(max-width: 759.98px)" srcset="${path}-800.webp" width="800" height="1000">`
        + `<img src="${path}-1600.webp" width="1600" height="1000" alt="" loading="lazy" decoding="async"></picture>`,
    );
  }
}
