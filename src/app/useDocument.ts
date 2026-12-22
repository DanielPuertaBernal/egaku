import type { Editor } from "@tiptap/core";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { useCallback, useEffect, useRef, useState } from "react";

import { closeDocument, newDocument, openDocument, saveDocument } from "../format/api";
import type { OpenedDocument } from "../format/types";
import { displayName, withExtension } from "./paths";

const EGAKU_FILTER = { name: "Egaku document", extensions: ["egaku"] };

export interface Notice {
  kind: "info" | "error";
  text: string;
}

/** Lifecycle of the open document: new, open, save, save as, and unsaved changes. */
export function useDocument() {
  const [opened, setOpened] = useState<OpenedDocument | null>(null);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const state = useRef({ opened, dirty });
  state.current = { opened, dirty };

  const fail = useCallback((action: string, error: unknown) => {
    setNotice({ kind: "error", text: `${action}: ${String(error)}` });
  }, []);

  const replace = useCallback(async (next: OpenedDocument) => {
    const previous = state.current.opened;
    setOpened(next);
    setDirty(false);
    if (previous) await closeDocument(previous.sessionId).catch(() => undefined);
  }, []);

  /** True when there is nothing to lose or the person agrees to discard it. */
  const confirmDiscard = useCallback(async () => {
    if (!state.current.dirty) return true;
    return ask("This document has unsaved changes. Discard them?", {
      title: "Unsaved changes",
      kind: "warning",
      okLabel: "Discard changes",
      cancelLabel: "Keep editing",
    });
  }, []);

  const createNew = useCallback(async () => {
    if (!(await confirmDiscard())) return;
    try {
      await replace(await newDocument("Untitled"));
    } catch (error) {
      fail("Could not create a document", error);
    }
  }, [confirmDiscard, replace, fail]);

  const openFile = useCallback(async () => {
    if (!(await confirmDiscard())) return;
    const path = await open({ multiple: false, directory: false, filters: [EGAKU_FILTER] });
    if (typeof path !== "string") return;
    try {
      const next = await openDocument(path);
      await replace(next);
      if (next.readOnly) {
        setNotice({
          kind: "info",
          text: "This document was made with a newer version of Egaku, so it opens read-only.",
        });
      }
    } catch (error) {
      fail("Could not open the document", error);
    }
  }, [confirmDiscard, replace, fail]);

  const saveTo = useCallback(
    async (path: string | undefined) => {
      const current = state.current.opened;
      const editor = editorRef.current;
      if (!current || !editor) return false;
      try {
        const manifest = await saveDocument(current.sessionId, editor.getJSON(), path);
        setOpened({ ...current, manifest, path: path ?? current.path });
        setDirty(false);
        return true;
      } catch (error) {
        fail("Could not save", error);
        return false;
      }
    },
    [fail],
  );

  const saveAs = useCallback(async () => {
    const current = state.current.opened;
    if (!current || current.readOnly) return false;
    const chosen = await save({
      defaultPath: `${displayName(current.path, current.manifest.title)}.egaku`,
      filters: [EGAKU_FILTER],
    });
    if (!chosen) return false;
    return saveTo(withExtension(chosen, "egaku"));
  }, [saveTo]);

  const saveCurrent = useCallback(async () => {
    const current = state.current.opened;
    if (!current || current.readOnly) return false;
    return current.path ? saveTo(undefined) : saveAs();
  }, [saveTo, saveAs]);

  const markDirty = useCallback(() => setDirty(true), []);
  const setEditor = useCallback((editor: Editor | null) => {
    editorRef.current = editor;
  }, []);

  useEffect(() => {
    newDocument("Untitled").then(replace, (error) => fail("Could not create a document", error));
  }, [replace, fail]);

  return {
    opened,
    dirty,
    notice,
    setNotice,
    editorRef,
    setEditor,
    markDirty,
    confirmDiscard,
    createNew,
    openFile,
    saveCurrent,
    saveAs,
  };
}
