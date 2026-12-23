import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

const ITEM_SELECTOR = "[role=menuitem],[role=menuitemradio]";

/**
 * Keyboard and focus behavior of a menu button: arrows, Home and End move
 * between items, Escape closes and returns focus to the button, Tab closes,
 * clicking outside closes.
 */
export function useMenuButton() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef<"first" | "last" | "checked">("first");
  const menuId = useId();

  const items = () => Array.from(root.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? []);

  useEffect(() => {
    if (!open) return;
    const all = items();
    const checked = all.find((item) => item.getAttribute("aria-checked") === "true");
    const target = pending.current === "last" ? all[all.length - 1] : pending.current === "checked" && checked ? checked : all[0];
    target?.focus();
    const closeOutside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", closeOutside);
    return () => window.removeEventListener("mousedown", closeOutside);
  }, [open]);

  const openAt = (which: "first" | "last" | "checked") => {
    pending.current = which;
    setOpen(true);
  };

  const closeAndReturn = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const triggerProps = {
    ref: trigger,
    "aria-haspopup": "menu" as const,
    "aria-expanded": open,
    "aria-controls": open ? menuId : undefined,
    onClick: () => (open ? setOpen(false) : openAt("checked")),
    onKeyDown: (event: ReactKeyboardEvent) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      openAt(event.key === "ArrowUp" ? "last" : "first");
    },
  };

  const menuProps = {
    id: menuId,
    role: "menu" as const,
    onKeyDown: (event: ReactKeyboardEvent) => {
      const all = items();
      const index = all.indexOf(document.activeElement as HTMLElement);
      const move = (to: number) => {
        event.preventDefault();
        all[(to + all.length) % all.length]?.focus();
      };
      if (event.key === "ArrowDown") move(index + 1);
      else if (event.key === "ArrowUp") move(index - 1);
      else if (event.key === "Home") move(0);
      else if (event.key === "End") move(all.length - 1);
      else if (event.key === "Escape") {
        event.preventDefault();
        closeAndReturn();
      } else if (event.key === "Tab") setOpen(false);
    },
  };

  return { open, root, triggerProps, menuProps, closeAndReturn };
}
