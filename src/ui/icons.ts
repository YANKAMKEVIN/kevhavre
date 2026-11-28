/** Pictogrammes SVG maison (trait arrondi, 24×24). */
const svg = (body: string): string =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON = {
  inspect: svg('<path d="M5 4l13 7-6 1.5L9.5 19z"/>'),
  road: svg('<path d="M8 3L5 21M16 3l3 18M12 4v3M12 10.5v3M12 17v3"/>'),
  res: svg('<path d="M4 11l8-6 8 6M6 10v9h12v-9M10 19v-5h4v5"/>'),
  com: svg('<path d="M4 9l1.5-4h13L20 9M4 9v10h16V9M4 9c0 1.5 1.3 2.5 2.7 2.5S9.3 10.5 9.3 9c0 1.5 1.3 2.5 2.7 2.5s2.7-1 2.7-2.5c0 1.5 1.3 2.5 2.7 2.5S20 10.5 20 9M10 19v-4h4v4"/>'),
  ind: svg('<path d="M3 20V11l5 3v-3l5 3v-3l5 3V5h3v15zM7 17h2M12 17h2M17 17h1"/>'),
  build: svg('<path d="M4 20h16M6 20V9l6-5 6 5v11M10 20v-6h4v6M12 4V2"/>'),
  bulldoze: svg('<path d="M3 17h11l2-5h4v5h1M5 17v-4h7l2-3M6.5 20a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM12.5 20a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM20 17l1 3"/>'),
  views: svg('<path d="M12 4l9 5-9 5-9-5zM3 14l9 5 9-5"/>'),
  budget: svg('<path d="M4 7h16v12H4zM4 7l2-3h12l2 3M15 13h3M8 11v4M10 12c0-1-1-1.5-2-1.5S6 11 6 12s1 1 2 1.3 2 .7 2 1.7-1 1.5-2 1.5-2-.5-2-1.5"/>'),
  goals: svg('<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  pause: svg('<path d="M9 5v14M15 5v14"/>'),
  play: svg('<path d="M7 5l12 7-12 7z"/>'),
  fast: svg('<path d="M4 6l8 6-8 6zM12 6l8 6-8 6z"/>'),
  faster: svg('<path d="M2 6l6 6-6 6zM9 6l6 6-6 6zM16 6l6 6-6 6z"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  people: svg('<path d="M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.3 3.3 0 010 6.3M18 14.8c1.8.8 3 2.5 3.5 5.2"/>'),
  coin: svg('<circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.4-1-1.4-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.1 0-2.1-.5-2.5-1.5M12 6.5V8M12 16v1.5"/>'),
  smile: svg('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c.8 1.3 2 2 3.5 2s2.7-.7 3.5-2M9 9.5h.01M15 9.5h.01"/>'),
  bolt: svg('<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>'),
  drop: svg('<path d="M12 3c3 4 6 7.5 6 11a6 6 0 01-12 0c0-3.5 3-7 6-11z"/>'),
  journal: svg('<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11M9 8h6"/>'),
  center: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
};
