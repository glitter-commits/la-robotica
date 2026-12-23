// Small inline SVG icons for the HUD (stroke uses currentColor, so CSS sets the colour).
const wrap = (body) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`

export const icons = {
  home: wrap('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>'),
  feed: wrap('<path d="M4 5.5h16v10H9l-4 3.5v-3.5H4z"/><path d="M8 9.5h8M8 12.5h5"/>'),
  cards: wrap('<rect x="4" y="6" width="10" height="14" rx="1.6"/><rect x="10" y="4" width="10" height="14" rx="1.6"/>'),
  close: wrap('<path d="M6 6l12 12M18 6 6 18"/>'),
  swap: wrap('<path d="M7 7h11l-3-3M17 17H6l3 3"/>'),
  reset: wrap('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>'),
  copy: wrap('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
  eye: wrap('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/>'),
  back: wrap('<path d="M14.5 6 8.5 12l6 6"/>'),
  check: wrap('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  pin: wrap('<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
}
