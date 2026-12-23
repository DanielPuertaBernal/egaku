import { useEffect, type RefObject } from "react";

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Controls inside `root` that Tab can reach right now. */
export function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) =>
      !(el as HTMLButtonElement).disabled &&
      el.tabIndex >= 0 &&
      !el.closest("[inert], [hidden]") &&
      el.getAttribute("aria-hidden") !== "true",
  );
}

/**
 * Where Tab (or Shift+Tab) must jump to keep focus inside a dialog, or null when the
 * browser's own move stays inside it.
 */
export function tabTarget(items: HTMLElement[], active: Element | null, shift: boolean): HTMLElement | null {
  if (items.length === 0) return null;
  const first = items[0];
  const last = items[items.length - 1];
  const at = active ? items.indexOf(active as HTMLElement) : -1;
  if (at === -1) return shift ? last : first;
  if (shift && active === first) return last;
  if (!shift && active === last) return first;
  return null;
}

/**
 * Modal dialog focus handling: focus moves in on open, Tab stays inside, the page behind is
 * inert, and focus goes back to where it was when the dialog closes.
 */
export function useModalFocus(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!root.contains(document.activeElement)) root.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || e.defaultPrevented) return;
      const target = tabTarget(focusableIn(root), document.activeElement, e.shiftKey);
      if (target) {
        e.preventDefault();
        target.focus();
      }
    };
    root.addEventListener("keydown", onKeyDown);

    const silenced: Element[] = [];
    for (const el of Array.from(document.body.children)) {
      if (el === root || el.contains(root) || el.hasAttribute("inert")) continue;
      el.setAttribute("inert", "");
      silenced.push(el);
    }

    return () => {
      root.removeEventListener("keydown", onKeyDown);
      for (const el of silenced) el.removeAttribute("inert");
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [ref]);
}
