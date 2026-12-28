// Twenty built-in receipt designs. The user never picks one — every new
// receipt takes a random design, so each chai moment gets its own card.
// A design is only colours, a backdrop pattern, a photo frame shape and a
// header layout; the receipt size never changes between designs.

export const RECEIPT_DESIGNS = [
  { id: 'classic-tapri', name: 'Classic Tapri', bg: '#141c28', paper: '#fff8ec', ink: '#2b1d0e', muted: '#8a7458', accent: '#c97b12', accent2: '#c4622d', badge: '#fbeed3', pattern: 'dots', frame: 'arch', layout: 'hero' },
  { id: 'morning-cream', name: 'Morning Cream', bg: '#f3e3c2', paper: '#fffdf6', ink: '#3a2a16', muted: '#9a8262', accent: '#d98a1f', accent2: '#7a9a4e', badge: '#fdf0d5', pattern: 'rays', frame: 'circle', layout: 'badge' },
  { id: 'monsoon-slate', name: 'Monsoon Slate', bg: '#1d2b3a', paper: '#f4f1e8', ink: '#22303e', muted: '#7c8a94', accent: '#2e7d8c', accent2: '#d98a1f', badge: '#e2eef0', pattern: 'waves', frame: 'rounded', layout: 'hero' },
  { id: 'kulhad-clay', name: 'Kulhad Clay', bg: '#3a1f12', paper: '#fdf3e7', ink: '#3d2113', muted: '#a07a5f', accent: '#c4622d', accent2: '#e0a458', badge: '#f9e3d2', pattern: 'rings', frame: 'oval', layout: 'side' },
  { id: 'elaichi-garden', name: 'Elaichi Garden', bg: '#16281c', paper: '#f7fbf0', ink: '#21331f', muted: '#7d9276', accent: '#3f8a4f', accent2: '#d98a1f', badge: '#e4f2df', pattern: 'leaves', frame: 'arch', layout: 'hero' },
  { id: 'sunset-stall', name: 'Sunset Stall', bg: '#33182b', paper: '#fff6ec', ink: '#3c2030', muted: '#a07d8c', accent: '#e06a3b', accent2: '#f0a832', badge: '#fde8dc', pattern: 'rays', frame: 'squircle', layout: 'banner' },
  { id: 'midnight-chai', name: 'Midnight Chai', bg: '#0d1020', paper: '#f6f2e9', ink: '#23233d', muted: '#8888a3', accent: '#7a6fd0', accent2: '#f0a832', badge: '#e7e4f7', pattern: 'stars', frame: 'circle', layout: 'hero' },
  { id: 'ginger-spice', name: 'Ginger Spice', bg: '#2e1a08', paper: '#fff9ef', ink: '#38240e', muted: '#a5875f', accent: '#b96a12', accent2: '#8c3b1d', badge: '#f9ecd4', pattern: 'checks', frame: 'hex', layout: 'side' },
  { id: 'rose-sherbet', name: 'Rose Sherbet', bg: '#3d1d26', paper: '#fff7f4', ink: '#40222c', muted: '#a9838f', accent: '#c94f6d', accent2: '#e8a13c', badge: '#fbe3e8', pattern: 'dots', frame: 'blob', layout: 'badge' },
  { id: 'river-tea', name: 'River Tea', bg: '#0f2a30', paper: '#f2faf8', ink: '#17383d', muted: '#75949a', accent: '#1f8a8c', accent2: '#e0a458', badge: '#dcf0ee', pattern: 'waves', frame: 'arch', layout: 'banner' },
  { id: 'marigold', name: 'Marigold', bg: '#402a05', paper: '#fffaf0', ink: '#3d2c0c', muted: '#a68a55', accent: '#e09a00', accent2: '#c94f1d', badge: '#fdf0cf', pattern: 'confetti', frame: 'rounded', layout: 'hero' },
  { id: 'old-delhi', name: 'Old Delhi', bg: '#26221c', paper: '#faf3e3', ink: '#33291a', muted: '#96876c', accent: '#a8742c', accent2: '#6d7c4f', badge: '#f1e6cd', pattern: 'grid', frame: 'ticket', layout: 'side' },
  { id: 'peacock', name: 'Peacock', bg: '#0c2e2a', paper: '#f4fbf7', ink: '#14332e', muted: '#73948c', accent: '#12836f', accent2: '#2e6fb0', badge: '#ddf1e9', pattern: 'rings', frame: 'oval', layout: 'hero' },
  { id: 'strawberry-milk', name: 'Strawberry Milk', bg: '#f6d9de', paper: '#fffafb', ink: '#47262e', muted: '#a87e88', accent: '#d95f7e', accent2: '#e8a13c', badge: '#fbe4ea', pattern: 'dots', frame: 'circle', layout: 'badge' },
  { id: 'highway-dhaba', name: 'Highway Dhaba', bg: '#1c2733', paper: '#fdf8ec', ink: '#2c2415', muted: '#94876a', accent: '#d97316', accent2: '#2e7d8c', badge: '#fdeeda', pattern: 'stripes', frame: 'rounded', layout: 'banner' },
  { id: 'saffron-dawn', name: 'Saffron Dawn', bg: '#f7e8d0', paper: '#fffdf8', ink: '#3d2c14', muted: '#a68a63', accent: '#e07b1f', accent2: '#b03a2e', badge: '#fdeeda', pattern: 'rays', frame: 'arch', layout: 'side' },
  { id: 'forest-rain', name: 'Forest Rain', bg: '#12241c', paper: '#f5faf3', ink: '#1d3325', muted: '#7d9784', accent: '#2f7d4f', accent2: '#d9a441', badge: '#e0f0e2', pattern: 'leaves', frame: 'blob', layout: 'hero' },
  { id: 'royal-brass', name: 'Royal Brass', bg: '#201a10', paper: '#fbf5e6', ink: '#33270f', muted: '#9a885f', accent: '#b8860b', accent2: '#7a3b2e', badge: '#f5ead0', pattern: 'grid', frame: 'hex', layout: 'badge' },
  { id: 'sky-cutting', name: 'Sky Cutting', bg: '#dceef7', paper: '#ffffff', ink: '#1f3342', muted: '#7d97a8', accent: '#2e7fb8', accent2: '#e08a1f', badge: '#e2f0f9', pattern: 'stars', frame: 'squircle', layout: 'hero' },
  { id: 'festival-lights', name: 'Festival Lights', bg: '#2a1230', paper: '#fff8ee', ink: '#381d3d', muted: '#9d7fa5', accent: '#d94f8c', accent2: '#f0a832', badge: '#fbe4f0', pattern: 'confetti', frame: 'ticket', layout: 'banner' },
];

/**
 * Pick a random design. Pass the previous design id to avoid getting the
 * same card twice in a row; `random` is injectable for tests.
 */
export function pickRandomDesign(previousId = null, random = Math.random) {
  const pool = RECEIPT_DESIGNS.filter((d) => d.id !== previousId);
  const list = pool.length ? pool : RECEIPT_DESIGNS;
  const index = Math.min(list.length - 1, Math.floor(random() * list.length));
  return list[index];
}

export function designById(id) {
  return RECEIPT_DESIGNS.find((d) => d.id === id) || RECEIPT_DESIGNS[0];
}
