import type { Icon } from '../ports/content.ts'

/** A pencil over something: around it the paper of the button, so that the two lines never touch. */
const TIP = 'M12.300 21.700l.9-3.600 6-6 2.700 2.700-6 6z', over = `<path class="under" d="${TIP}"/><path d="${TIP}"/>`

/** Our own drawings, 24 by 24, only lines, all here so that they stay of one hand. */
export const icons = {
  many: '<rect x="4" y="4.500" width="16" height="8.500" rx="2.500"/><rect x="4" y="16" width="6.500" height="4" rx="1.500"/><rect x="13.500" y="16" width="6.500" height="4" rx="1.500"/>',
  one: '<rect x="4.500" y="4.500" width="15" height="15" rx="3.500"/>',
  open: '<path d="M5 12h13M12.500 6.500L18 12l-5.500 5.500"/>',
  edit: '<path d="M5 6h14M5 12h14M5 18h8"/>',
  pin: '<path d="M9 4h6l-.8 6.200L17 13.500H7l2.800-3.300zM12 13.500V20"/>',
  pinned: '<path d="M9 4h6l-.8 6.200L17 13.500H7l2.800-3.300z" fill="currentColor"/><path d="M12 13.500V20"/>',
  pencil: '<path d="M4 20l1.500-5.500L15 5l4 4-9.500 9.500zM13 7l4 4"/>',
  // what the pencil will change: one thing, a space, several things, the map
  color: `<rect x="3" y="3" width="13.500" height="13.500" rx="2.500"/><path d="M6.500 7.500h6.500M6.500 11h4"/>${over}`,
  editSpace: `<path d="M2.800 10.500c-.3-4.500 3.400-8 8-7.200s7.300 3.800 6.300 8.200-5 6.600-8.700 5.700-5.400-3-5.600-6.700z"/>${over}`,
  editMany: `<rect x="3" y="6.500" width="11" height="11" rx="2.500"/><path d="M7 3h8a2.500 2.500 0 0 1 2.500 2.500v7"/>${over}`,
  editMap: `<circle cx="10" cy="10" r="7.200"/><path d="M2.800 10h14.400M10 2.800c-4.600 4.200-4.600 10.200 0 14.400M10 2.800c4.600 4.200 4.600 10.200 0 14.400"/>${over}`,
  copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M15.500 5.500v-1h-11v11h1"/>',
  save: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>',
  closer: '<circle cx="11" cy="11" r="6"/><path d="M15.500 15.500L20 20M11 8.500v5M8.500 11h5"/>',
  straight: '<path d="M4 19h16"/><rect x="6" y="6" width="12" height="9" rx="1.500"/>',
  play: '<path d="M8 5.500v13l10.500-6.500z"/>',
  again: '<path d="M19 12a7 7 0 1 1-2.200-5.100M19 4v4h-4"/>',
  today: '<rect x="4.500" y="6" width="15" height="13.500" rx="2.500"/><path d="M4.500 10.500h15M8.500 3.500V7M15.500 3.500V7M12 13.500v3"/>',
  move: '<path d="M12 4v16M4 12h16M9.500 6.500L12 4l2.500 2.500M9.500 17.500L12 20l2.500-2.500M6.500 9.500L4 12l2.500 2.500M17.500 9.500L20 12l-2.500 2.500"/>',
  remove: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5.500M13.500 11v5.500"/>',
  /** A space, less one: the bin is only for what is deleted. */
  takeOff: '<path d="M4 12c0-5 4-8 9-7s8 4 7 9-5 6-9 5-7-3-7-7z"/><path d="M9 12h6"/>',
  space: '<path d="M4 12c0-5 4-8 9-7s8 4 7 9-5 6-9 5-7-3-7-7z"/><path d="M12 9v6M9 12h6"/>',
  draw: '<path d="M3 17c3-8 6-10 7-7s-3 8 0 8 4-7 6-7 0 5 5 4"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.600"/><path d="M4 17l5-4 3 2 4-4 5 5"/>',
  paste: '<path d="M9 4H6.500A1.500 1.500 0 0 0 5 5.500v14A1.500 1.500 0 0 0 6.500 21h11a1.500 1.500 0 0 0 1.500-1.500v-14A1.500 1.500 0 0 0 17.500 4H15"/><rect x="9" y="2.500" width="6" height="4" rx="1.200"/>',
  dice: '<rect x="4.500" y="4.500" width="15" height="15" rx="4"/><circle cx="9" cy="9" r=".6"/><circle cx="15" cy="15" r=".6"/><circle cx="15" cy="9" r=".6"/><circle cx="9" cy="15" r=".6"/><circle cx="12" cy="12" r=".6"/>',
  // the page
  back: '<path d="M15 5l-7 7 7 7"/>',
  no: '<circle cx="12" cy="12" r="7.500"/><path d="M7 7l10 10"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  dump: '<path d="M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5h-5a3 3 0 0 1-6 0z"/><path d="M12 3v7M9 7.500l3 3 3-3"/>',
  share: '<circle cx="9" cy="9" r="3.500"/><path d="M3 19c.5-3.500 3-5 6-5s5.500 1.500 6 5M18 8v6M15 11h6"/>',
  agenda: '<path d="M10.500 6.500H20M10.500 12H20M10.500 17.500H20M3.800 6.500l1.400 1.400 2.400-2.800M3.800 12l1.400 1.400 2.400-2.800"/><circle cx="5.500" cy="17.500" r="1"/>',
  cloud: '<path d="M7 18.500a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.700 1A3.500 3.500 0 0 1 17 18.500M12 20v-7M9.500 15.500L12 13l2.500 2.500"/>',
  person: '<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20c.8-4 3.700-6 7.500-6s6.700 2 7.500 6"/>',
  resize: '<path d="M6 18L18 6M12 6h6v6M6 12v6h6"/>',
  turn: '<path d="M9.500 14.500L19 5M13.500 5H19v5.500M5 12.500a7 7 0 0 0 6.500 6.500M5 16v-3.500h3.500"/>',
} satisfies Record<Icon, string> & Record<string, string>
