// Colour and drawing for each subject. To give a new subject its own look, add a line to LOOK.
const LOOK = {
  'Physics': ['violet', 'atom'], 'Chemistry': ['pink', 'flask'], 'Biology': ['lime', 'leaf'], 'Mathematics': ['orange', 'maths'],
  'Computer Science': ['blue', 'laptop'], 'English': ['sky', 'letters'], 'Urdu': ['coral', 'pen'], 'Islamiat': ['teal', 'dome'],
  'Pakistan Studies': ['mint', 'flag'], 'Tarjuma-tul-Quran': ['yellow', 'book'], 'Statistics': ['coral', 'bars'], 'Economics': ['yellow', 'coins']
};
const SPARE = ['sky', 'orange', 'pink', 'mint', 'violet', 'yellow', 'teal', 'coral', 'lime', 'blue'];
const hash = t => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export const colour = name => LOOK[name]?.[0] || SPARE[hash(name) % SPARE.length];

// w = white part, a = accent part, no class = outline only
const D = {
  atom: '<ellipse cx="32" cy="32" rx="26" ry="10"/><ellipse cx="32" cy="32" rx="26" ry="10" transform="rotate(60 32 32)"/><ellipse cx="32" cy="32" rx="26" ry="10" transform="rotate(120 32 32)"/><circle class="w" cx="32" cy="32" r="6"/><circle class="a" cx="57" cy="29" r="4"/><circle class="a" cx="18" cy="11" r="4"/><circle class="a" cx="21" cy="55" r="4"/>',
  flask: '<path class="w" d="M25 7v17L10 50q-3 7 5 7h34q8 0 5-7L39 24V7"/><path class="a" d="M18 38L10 50q-3 7 5 7h34q8 0 5-7L46 38q-7 5-14 0t-14 0z"/><path d="M21 7h22"/><circle class="w" cx="27" cy="48" r="3"/><circle class="w" cx="38" cy="51" r="2"/>',
  leaf: '<path class="w" d="M10 50C4 22 26 6 56 8c2 30-14 52-42 46"/><path class="a" d="M12 54C26 52 46 30 56 8c2 30-14 52-44 46z"/><path d="M6 60C16 44 28 32 42 22M22 42l1-13M31 32l13 1"/>',
  maths: '<path class="w" d="M8 56V10l46 46z"/><path class="a" d="M18 46V33l13 13z"/><path d="M8 20h5M8 30h5M8 40h5M44 8v16M36 16h16"/>',
  laptop: '<rect class="w" x="11" y="12" width="42" height="30" rx="3"/><path class="a" d="M4 46h56l-4 8H8z"/><path d="M26 21l-6 6 6 6M38 21l6 6-6 6M34 19l-4 16"/>',
  letters: '<path class="w" d="M6 14q14-5 26 3 12-8 26-3v38q-14-5-26 3-12-8-26-3z"/><path d="M32 17v38"/><path d="M13 40l5-15 5 15M15 35h6"/><path class="a" d="M38 25q12-4 12 3 0 4-5 4 7 0 7 5 0 7-14 4z"/>',
  pen: '<path class="w" d="M44 6l14 14-26 28-18 4 4-18z"/><path class="a" d="M44 6l14 14-7 7-14-14z"/><path d="M14 52l12-12M6 59q12-5 22 0t30-3"/><circle class="w" cx="27" cy="38" r="3"/>',
  dome: '<path class="w" d="M16 36q-2-12 16-22 18 10 16 22z"/><rect class="w" x="12" y="36" width="40" height="20"/><path class="a" d="M26 56V47q6-8 12 0v9z"/><path class="w" d="M5 56V24l3-6 3 6v32zM53 56V24l3-6 3 6v32z"/><path d="M32 14V6M3 56h58"/>',
  flag: '<path d="M10 5v55"/><path class="w" d="M10 9h46v32H10z"/><path class="a" d="M22 9h34v32H22z"/><path class="w" stroke-width="1.6" d="M42 17a9 9 0 1 0 4 13 8 8 0 0 1-4-13z"/><path class="w" stroke-width="1.6" d="M46 16l1.6 3.200 3.500.5-2.500 2.500.6 3.500-3.200-1.700-3.100 1.700.6-3.500-2.500-2.500 3.500-.5z"/>',
  book: '<path class="w" d="M4 22q15-6 28 4 13-10 28-4v22q-15-5-28 4-13-9-28-4z"/><path class="a" d="M14 58l18-10 18 10"/><path d="M32 26v22M11 29q8-2 14 2M11 36q8-2 14 2M53 29q-8-2-14 2M53 36q-8-2-14 2M24 10l8-5 8 5-8 5z"/>',
  bars: '<path class="w" d="M10 36h11v20H10zM43 10h11v46H43z"/><path class="a" d="M26.500 24h11v32h-11z"/><path d="M4 56h56M10 24L26 12l10 4"/>',
  coins: '<ellipse class="a" cx="24" cy="48" rx="18" ry="8"/><path class="w" d="M6 38v10q18 14 36 0V38"/><ellipse class="w" cx="24" cy="38" rx="18" ry="8"/><circle class="w" cx="44" cy="20" r="14"/><path stroke-width="2" d="M38 26V14h4q4 0 4 3.500T42 21h-4M42 21l4 5M52 19q-4-2-4 .5t4 2.500-4 3"/>',
  pencil: '<path class="w" d="M42 8l14 14-32 32-18 4 4-18z"/><path class="a" d="M42 8l14 14-8 8-14-14z"/><path d="M10 40l14 14"/>'
};
export const icon = name => `<svg class="ico" viewBox="0 0 64 64" aria-hidden="true">${D[LOOK[name]?.[1] || (D[name] ? name : 'pencil')]}</svg>`;
export const person = name => SPARE[hash(name) % SPARE.length];
export const initials = name => name.split(/\s+/).filter(Boolean).slice(0, 2).map(x => [...x][0]).join('').toUpperCase();
