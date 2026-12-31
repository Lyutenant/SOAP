type Control = HTMLButtonElement | HTMLInputElement;

export class Navigation {
  constructor(
    readonly root: HTMLElement,
    private onMove: () => void,
  ) {
    root.addEventListener("pointermove", (event) => {
      if (
        event.pointerType !== "mouse" ||
        (!event.movementX && !event.movementY)
      )
        return;
      const target = (event.target as Element).closest<Control>("button,input");
      if (target && root.contains(target)) this.select(target);
    });
    root.addEventListener("focusin", (event) => {
      if (
        event.target instanceof HTMLButtonElement ||
        event.target instanceof HTMLInputElement
      )
        this.select(event.target);
    });
  }
  private select(target: Control) {
    const old = this.root.querySelector(".selected");
    if (old === target) return;
    this.onMove();
    old?.classList.remove("selected");
    target.classList.add("selected");
    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== target &&
      this.root.contains(document.activeElement)
    ) {
      document.activeElement.blur();
    }
  }
  show(content: string, initial?: string) {
    this.root.innerHTML = content;
    if (!initial) return;
    this.root.querySelector(".selected")?.classList.remove("selected");
    this.root.querySelector(initial)?.classList.add("selected");
  }
  key(code: string) {
    const current = this.root.querySelector<Control>(".selected");
    if (!current) return false;
    if (code === "Enter" || code === "NumpadEnter" || code === "Space") {
      if (current instanceof HTMLInputElement) return false;
      current.click();
      return true;
    }
    if (!code.startsWith("Arrow")) return false;
    if (
      current instanceof HTMLInputElement &&
      (code === "ArrowLeft" || code === "ArrowRight")
    ) {
      current.value = String(
        Number(current.value) + (code === "ArrowLeft" ? -5 : 5),
      );
      current.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    }
    const controls = Array.from(
      this.root.querySelectorAll<Control>("button:not(:disabled), input"),
    );
    if (
      current.matches(".mode") &&
      (code === "ArrowDown" || code === "ArrowUp")
    ) {
      const modes = controls.filter((b) => b.matches(".mode"));
      this.select(
        modes[
          (modes.indexOf(current) +
            (code === "ArrowDown" ? 1 : -1) +
            modes.length) %
            modes.length
        ]!,
      );
      return true;
    }
    // Spatial navigation works in the course grid, cup cards, toolbars and
    // stacked menus. Prefer neighbors in the same row or column. A wide control
    // is right above or below everything that it overlaps.
    const box = current.getBoundingClientRect();
    const horizontal = code === "ArrowRight" || code === "ArrowLeft";
    const sign = code === "ArrowRight" || code === "ArrowDown" ? 1 : -1;
    let best = Infinity;
    let next: Control | undefined;
    for (const control of controls) {
      if (control === current) continue;
      const b = control.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      const dx = b.left - box.left + (b.width - box.width) * 0.5;
      const dy = b.top - box.top + (b.height - box.height) * 0.5;
      const main = (horizontal ? dx : dy) * sign;
      const apart = Math.abs(dx) - (b.width + box.width) * 0.5;
      const secondary = horizontal
        ? Math.abs(dy)
        : Math.max(0, apart) + Math.abs(dx) * 0.01;
      const score = main + secondary * 2.7;
      if (
        main > Math.max(6, 0.11 * (horizontal ? box.width : box.height)) &&
        score < best
      ) {
        next = control;
        best = score;
      }
    }
    if (next) this.select(next);
    return true;
  }
}
