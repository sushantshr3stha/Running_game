/**
 * Central keyboard bindings for SHEESH RUNNER.
 * All bindings use KeyboardEvent.code (physical key position) so controls work
 * consistently with any keyboard layout and when Caps Lock is enabled.
 */

export const CONTROLS = {
  // Movement actions (processed only while phase === 'playing')
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['ArrowUp', 'KeyW', 'Space'],
  slide: [
    'ArrowDown',
    'KeyS',
    'ShiftLeft',
    'ShiftRight',
    'ControlLeft',
    'ControlRight',
  ],

  // Game actions
  start: ['Enter', 'Space'],
  pause: ['KeyP', 'Escape'],
  restart: ['KeyR'],
  restartOnGameOver: ['Enter', 'Space'],
  mute: ['KeyM'],
  fullscreen: ['KeyF'],
};

/**
 * Keys whose default browser behavior (scrolling, button re-click, etc.)
 * should always be prevented by the game listener.
 */
export const PREVENT_DEFAULT_CODES = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
]);

/**
 * Returns true if the given KeyboardEvent.code matches a binding group.
 */
export function matchesKey(code, binding) {
  return Array.isArray(binding) && binding.includes(code);
}
