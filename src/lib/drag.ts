/** Picking things up: how far the pointer has moved, and at the end whether it was only a tap */
interface Hands {
  start?(event: PointerEvent): void;
  move(dx: number, dy: number, event: PointerEvent): void;
  end?(tapped: boolean): void;
}

export function drag(thing: HTMLElement, { start, move, end }: Hands) {
  let from: { x: number; y: number } | null = null;
  let moved = false;
  thing.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    thing.setPointerCapture(event.pointerId);
    from = { x: event.clientX, y: event.clientY };
    moved = false;
    start?.(event);
  });
  thing.addEventListener('pointermove', (event) => {
    if (!from) return;
    const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
    moved ||= Math.hypot(dx, dy) > 4;
    if (moved) move(dx, dy, event);
  });
  for (const done of ['pointerup', 'pointercancel'])
    thing.addEventListener(done, () => {
      if (!from) return;
      from = null;
      end?.(!moved);
    });
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
