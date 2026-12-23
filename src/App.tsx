import type { Editor } from "@tiptap/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";

import { displayName } from "./app/paths";
import { SessionContext, type SessionInfo } from "./app/session";
import { Notices } from "./app/Notices";
import { Toolbar } from "./app/Toolbar";
import { UpdatesProvider } from "./app/updates/UpdatesProvider";
import { useDocument } from "./app/useDocument";
import { DocumentEditor } from "./editor/DocumentEditor";
import { insertBlock } from "./editor/insertBlock";
import { addAsset } from "./format/api";
import { describeError, useI18n } from "./i18n";
import type { ExportContext } from "./export";
import "./styles/app.css";

type ExportKind = "markdown" | "pdf" | "png";

// The exporters pull in PDF and image libraries, so they load on first use.
async function runExporter(kind: ExportKind, context: ExportContext) {
  const exporters = await import("./export");
  const run = { markdown: exporters.exportMarkdown, pdf: exporters.exportPdf, png: exporters.exportPng }[kind];
  return run(context);
}

export default function App() {
  const doc = useDocument();
  const { t } = useI18n();
  const { opened, dirty, notice, setNotice } = doc;
  const [editor, setEditorState] = useState<Editor | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const name = opened ? displayName(opened.path, opened.manifest.title) : "";

  const onEditor = useCallback(
    (next: Editor | null) => {
      doc.setEditor(next);
      setEditorState(next);
    },
    [doc.setEditor],
  );

  const session = useMemo<SessionInfo | null>(
    () => opened && { sessionId: opened.sessionId, readOnly: opened.readOnly, markDirty: doc.markDirty },
    [opened?.sessionId, opened?.readOnly, doc.markDirty],
  );

  const runExport = useCallback(
    async (kind: ExportKind) => {
      if (!opened || !editor || !sheetRef.current) return;
      const context: ExportContext = {
        sessionId: opened.sessionId,
        title: name,
        document: editor.getJSON(),
        sheet: sheetRef.current,
      };
      try {
        const path = await runExporter(kind, context);
        if (path) setNotice({ kind: "info", text: t("app.exported", { path }) });
      } catch (error) {
        setNotice({ kind: "error", text: t("app.exportFailed", { detail: describeError(error, t) }) });
      }
    },
    [opened, editor, name, setNotice, t],
  );

  // Window title: document name, with a dot while there are unsaved changes.
  useEffect(() => {
    if (!opened) return;
    getCurrentWindow()
      .setTitle(`${dirty ? "• " : ""}${name} - Egaku`)
      .catch(() => undefined);
  }, [opened, name, dirty]);

  // Ask before closing the window with unsaved changes.
  const confirmDiscard = useRef(doc.confirmDiscard);
  confirmDiscard.current = doc.confirmDiscard;
  useEffect(() => {
    const window = getCurrentWindow();
    const unlisten = window.onCloseRequested(async (event) => {
      event.preventDefault();
      if (await confirmDiscard.current()) await window.destroy();
    });
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, []);

  // Keyboard shortcuts for the document lifecycle.
  const actions = useRef(doc);
  actions.current = doc;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const action =
        key === "n" ? actions.current.createNew
        : key === "o" ? actions.current.openFile
        : key === "s" && event.shiftKey ? actions.current.saveAs
        : key === "s" ? actions.current.saveCurrent
        : null;
      if (!action) return;
      event.preventDefault();
      void action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Clear informational notices after a while; errors stay until dismissed.
  useEffect(() => {
    if (notice?.kind !== "info") return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);

  const insertImageFromFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!opened || !editor) return;
    for (const file of files) {
      try {
        const assetId = await addAsset(opened.sessionId, file);
        insertBlock(editor, { type: "image", attrs: { assetId, alt: "", width: null } });
      } catch (error) {
        setNotice({ kind: "error", text: t("app.couldNotAdd", { name: file.name, detail: describeError(error, t) }) });
      }
    }
  };

  return (
    <UpdatesProvider confirmDiscard={doc.confirmDiscard}>
      <div className="app">
        <a
          className="skip-link"
          href="#document"
          onClick={(event) => {
            event.preventDefault();
            editor?.commands.focus();
          }}
        >
          {t("app.skipToDocument")}
        </a>
        <Toolbar
          editor={editor}
          name={name}
          dirty={dirty}
          readOnly={!!opened?.readOnly}
          onNew={doc.createNew}
          onOpen={doc.openFile}
          onSave={doc.saveCurrent}
          onInsertImage={() => imageInput.current?.click()}
          onExport={runExport}
        />
        <input
          ref={imageInput}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          multiple
          hidden
          tabIndex={-1}
          aria-label={t("app.chooseImages")}
          onChange={insertImageFromFile}
        />
        <main className="desk" id="document">
          {opened?.readOnly && (
            <p className="banner" role="note">{t("app.readOnlyBanner")}</p>
          )}
          <div className="sheet" ref={sheetRef}>
            {opened && session && (
              <SessionContext.Provider value={session}>
                <DocumentEditor
                  key={opened.sessionId}
                  opened={opened}
                  onEditor={onEditor}
                  onChange={doc.markDirty}
                  onError={(text) => setNotice({ kind: "error", text })}
                />
              </SessionContext.Provider>
            )}
          </div>
        </main>
        <Notices notice={notice} onDismiss={() => setNotice(null)} />
      </div>
    </UpdatesProvider>
  );
}
