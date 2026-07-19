/**
 * iOS Safari ignores `user-scalable=no` and zooms on pinch and double-tap
 * regardless of `touch-action`. Once zoomed, a touch-action:none page gives
 * the player no way to zoom back out, so zoom must be blocked entirely by
 * cancelling WebKit's proprietary gesture events (no-ops elsewhere).
 */
export function installZoomGuards(doc: Document): void {
  const cancel = (event: Event) => {
    event.preventDefault();
  };
  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    doc.addEventListener(type, cancel, { passive: false });
  }
  doc.addEventListener("dblclick", cancel, { passive: false });
  doc.addEventListener(
    "touchmove",
    (event) => {
      if (event.touches.length > 1) {
        event.preventDefault();
      }
    },
    { passive: false },
  );
}
