// The 10-second coin-transfer celebration shown only after a real
// accepted claim. Pure decisions live here so they are unit-tested;
// the scene itself is CSS/SVG in TransferAnimation.jsx.

export const TRANSFER_MS = 10_000;

// Only a genuinely accepted claim earns the transfer scene. Already
// claimed / full / error must never show a fake transfer, and people
// who prefer reduced motion go straight to the final card.
export function transferPhaseFor(outcome, reducedMotion = false) {
  if (outcome?.kind !== 'accepted') return null;
  return reducedMotion ? 'done' : 'playing';
}

// Tapping the stage or the skip cross jumps to the final card.
export function skipTransfer(phase) {
  return phase === 'playing' ? 'done' : phase;
}

// Demo frames freeze the scene for screenshots: ?claimDemo=transfer
// &frame=rise|bank|final. Returns the CSS time offset to freeze at.
export const DEMO_FRAMES = { rise: 4.2, bank: 7.2, final: null };

export function demoFrameOffset(frame) {
  return Object.prototype.hasOwnProperty.call(DEMO_FRAMES, frame)
    ? DEMO_FRAMES[frame]
    : undefined;
}
