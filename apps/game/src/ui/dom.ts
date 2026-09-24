/**
 * Tiny DOM builders. Text always goes through textContent — track data
 * is untrusted — and `icon` only accepts the constant SVG strings from
 * icons.ts.
 */

export type Child = Node | string | null | undefined | false;

/** Drop the empty slots of a conditional child list. */
export function nodes(children: readonly Child[]): (Node | string)[] {
  return children.filter(
    (child): child is Node | string =>
      child !== null && child !== undefined && child !== false,
  );
}

export interface Props {
  id?: string;
  className?: string;
  text?: string;
  attrs?: Record<string, string>;
  style?: Record<string, string>;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  children: readonly Child[] = [],
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (props.id !== undefined) element.id = props.id;
  if (props.className !== undefined) element.className = props.className;
  if (props.text !== undefined) element.textContent = props.text;
  for (const [name, value] of Object.entries(props.attrs ?? {})) {
    element.setAttribute(name, value);
  }
  for (const [name, value] of Object.entries(props.style ?? {})) {
    element.style.setProperty(name, value);
  }
  for (const child of children) {
    if (child !== null && child !== undefined && child !== false) {
      element.append(child);
    }
  }
  return element;
}

/** An inline icon from a trusted constant (see icons.ts). */
export function icon(svg: string, className = "icon"): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = className;
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = svg;
  return span;
}

/** A button with an optional leading icon and a text label. */
export function button(
  label: string,
  options: {
    id?: string;
    className?: string;
    icon?: string;
    ariaLabel?: string;
    onClick?: () => void;
  } = {},
): HTMLButtonElement {
  const element = h(
    "button",
    {
      id: options.id,
      className: options.className ?? "btn",
      attrs: { type: "button" },
    },
    [
      options.icon === undefined ? null : icon(options.icon),
      label === "" ? null : h("span", { text: label }),
    ],
  );
  if (options.ariaLabel !== undefined) {
    element.setAttribute("aria-label", options.ariaLabel);
  }
  if (options.onClick !== undefined) {
    const onClick = options.onClick;
    element.addEventListener("click", () => onClick());
  }
  return element;
}

export function show(element: HTMLElement, visible: boolean): void {
  element.classList.toggle("hidden", !visible);
}

/** Restart a CSS animation class on an element. */
export function replay(element: HTMLElement, className: string): void {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Touch layout (coarse pointer, or forced with ?touch=1 in tests). */
export function isTouchLayout(): boolean {
  return (
    document.body.classList.contains("force-touch") ||
    window.matchMedia("(pointer: coarse)").matches
  );
}
