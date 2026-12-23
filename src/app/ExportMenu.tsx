import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

export type ExportKind = "markdown" | "pdf" | "png";

const CHOICES: { kind: ExportKind; label: string; hint: string }[] = [
  { kind: "markdown", label: "Markdown", hint: "A .md file plus an assets folder" },
  { kind: "pdf", label: "PDF", hint: "The whole document, in A4 pages" },
  { kind: "png", label: "Image (PNG)", hint: "The whole document as one long image" },
];

/** A menu button: arrows, Home and End move, Escape and Tab close, focus returns to the button. */
export function ExportMenu({ disabled, onExport }: { disabled: boolean; onExport(kind: ExportKind): void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef<"first" | "last">("first");
  const menuId = useId();

  const itemButtons = () => Array.from(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);

  useEffect(() => {
    if (!open) return;
    const items = itemButtons();
    (pending.current === "last" ? items[items.length - 1] : items[0])?.focus();
    const closeOutside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", closeOutside);
    return () => window.removeEventListener("mousedown", closeOutside);
  }, [open]);

  const openAt = (which: "first" | "last") => {
    pending.current = which;
    setOpen(true);
  };

  const closeAndReturn = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const onTriggerKey = (event: ReactKeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    openAt(event.key === "ArrowUp" ? "last" : "first");
  };

  const onMenuKey = (event: ReactKeyboardEvent) => {
    const items = itemButtons();
    const index = items.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      event.preventDefault();
      items[(to + items.length) % items.length]?.focus();
    };
    if (event.key === "ArrowDown") move(index + 1);
    else if (event.key === "ArrowUp") move(index - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(items.length - 1);
    else if (event.key === "Escape") {
      event.preventDefault();
      closeAndReturn();
    } else if (event.key === "Tab") setOpen(false);
  };

  const choose = (kind: ExportKind) => {
    closeAndReturn();
    onExport(kind);
  };

  return (
    <div className="menu" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="tool"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openAt("first"))}
        onKeyDown={onTriggerKey}
      >
        Export
      </button>
      {open && (
        <ul id={menuId} className="menu__list" role="menu" aria-label="Export" onKeyDown={onMenuKey}>
          {CHOICES.map((choice) => (
            <li key={choice.kind} role="none">
              <button type="button" role="menuitem" tabIndex={-1} className="menu__item" onClick={() => choose(choice.kind)}>
                {choice.label}
                <span className="menu__hint">{choice.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
