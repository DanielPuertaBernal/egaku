import { useEffect, useRef, type KeyboardEvent } from "react";

export interface MenuItem {
  label: string;
  run(): void;
  separatorBefore?: boolean;
}

/** A context menu opened by right-click or Shift+F10. Arrow keys move, Escape closes, Tab leaves. */
export function ContextMenu(props: { x: number; y: number; label: string; items: MenuItem[]; onClose(): void }) {
  const ref = useRef<HTMLDivElement>(null);
  const items = () => [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];

  useEffect(() => {
    items()[0]?.focus();
    const away = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) props.onClose();
    };
    document.addEventListener("mousedown", away, true);
    return () => document.removeEventListener("mousedown", away, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      e.preventDefault();
      list[(i + list.length) % list.length]?.focus();
    };
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(list.length - 1);
    else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      props.onClose();
    }
  };

  return (
    <div
      ref={ref}
      className="sheet__menu"
      data-export-hide=""
      role="menu"
      aria-label={props.label}
      style={{ left: Math.min(props.x, window.innerWidth - 200), top: Math.min(props.y, window.innerHeight - 320) }}
      onKeyDown={onKeyDown}
    >
      {props.items.map((item) => (
        <div key={item.label} role="none">
          {item.separatorBefore && <div className="sheet__menu-sep" role="separator" />}
          <button
            type="button"
            role="menuitem"
            className="sheet__menuitem"
            onClick={() => {
              props.onClose();
              item.run();
            }}
          >
            {item.label}
          </button>
        </div>
      ))}
    </div>
  );
}
