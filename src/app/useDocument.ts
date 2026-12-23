import type { Editor } from "@tiptap/core";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { useCallback, useEffect, useRef, useState } from "react";

import { describeError, getI18n } from "../i18n";
import { closeDocument, newDocument, openDocument, saveDocument } from "../format/api";
import type { OpenedDocument } from "../format/types";
import { displayName, withExtension } from "./paths";

const egakuFilter = () => ({ name: getI18n().t("app.documentFilter"), extensions: ["egaku"] });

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

  const fail = useCallback((message: "app.couldNotCreate" | "app.couldNotOpen" | "app.couldNotSave", error: unknown) => {
    const { t } = getI18n();
    setNotice({ kind: "error", text: t(message, { detail: describeError(error, t) }) });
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
    const { t } = getI18n();
    return ask(t("app.discardMessage"), {
      title: t("app.discardTitle"),
      kind: "warning",
      okLabel: t("app.discardConfirm"),
      cancelLabel: t("app.discardCancel"),
    });
  }, []);

  const createNew = useCallback(async () => {
    if (!(await confirmDiscard())) return;
    try {
      await replace(await newDocument(getI18n().t("app.untitled")));
    } catch (error) {
      fail("app.couldNotCreate", error);
    }
  }, [confirmDiscard, replace, fail]);

  const openFile = useCallback(async () => {
    if (!(await confirmDiscard())) return;
    const path = await open({ multiple: false, directory: false, filters: [egakuFilter()] });
    if (typeof path !== "string") return;
    try {
      const next = await openDocument(path);
      await replace(next);
      if (next.readOnly) {
        setNotice({
          kind: "info",
          text: getI18n().t("app.readOnlyOpened"),
        });
      }
    } catch (error) {
      fail("app.couldNotOpen", error);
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
        fail("app.couldNotSave", error);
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
      filters: [egakuFilter()],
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
    newDocument(getI18n().t("app.untitled")).then(replace, (error) => fail("app.couldNotCreate", error));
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
