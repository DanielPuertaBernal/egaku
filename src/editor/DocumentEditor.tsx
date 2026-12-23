import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useRef } from "react";

import { addAsset } from "../format/api";
import { describeError, getI18n, useI18n } from "../i18n";
import type { OpenedDocument } from "../format/types";
import { createExtensions } from "./extensions";
import { imageFilesFrom } from "./imageFiles";
import { insertBlock } from "./insertBlock";

interface DocumentEditorProps {
  opened: OpenedDocument;
  onEditor(editor: Editor | null): void;
  onChange(): void;
  onError(message: string): void;
}

export function DocumentEditor({ opened, onEditor, onChange, onError }: DocumentEditorProps) {
  const { t, locale } = useI18n();
  const callbacks = useRef({ onChange, onError });
  callbacks.current = { onChange, onError };
  const editorRef = useRef<Editor | null>(null);

  async function insertImages(files: File[], position?: number) {
    const editor = editorRef.current;
    if (!editor) return;
    for (const file of files) {
      try {
        const assetId = await addAsset(opened.sessionId, file);
        const content = { type: "image", attrs: { assetId, alt: "", width: null } };
        insertBlock(editor, content, position);
      } catch (error) {
        const { t } = getI18n();
        callbacks.current.onError(
          t("app.couldNotAdd", { name: file.name || t("app.imageFallback"), detail: describeError(error, t) }),
        );
      }
    }
  }

  const editor = useEditor(
    {
      extensions: createExtensions(),
      content: opened.document,
      editable: !opened.readOnly,
      onUpdate: () => callbacks.current.onChange(),
      editorProps: {
        attributes: { role: "textbox", "aria-multiline": "true", "aria-label": t("app.documentLabel"), "aria-readonly": String(opened.readOnly) },
        handlePaste(_view, event) {
          const files = imageFilesFrom(event.clipboardData);
          if (files.length === 0 || opened.readOnly) return false;
          void insertImages(files);
          return true;
        },
        handleDrop(view, event, _slice, moved) {
          const files = imageFilesFrom(event.dataTransfer);
          if (moved || files.length === 0 || opened.readOnly) return false;
          const position = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
          void insertImages(files, position);
          return true;
        },
      },
    },
    [opened.sessionId],
  );

  // Language changes: refresh the accessible name and redraw the placeholder,
  // keeping the content and the undo history.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const props = editor.options.editorProps;
    editor.setOptions({
      editorProps: { ...props, attributes: { ...props.attributes, "aria-label": getI18n().t("app.documentLabel") } },
    });
    editor.view.dispatch(editor.state.tr.setMeta("addToHistory", false));
  }, [editor, locale]);

  useEffect(() => {
    editorRef.current = editor;
    onEditor(editor);
    return () => onEditor(null);
  }, [editor, onEditor]);

  return <EditorContent editor={editor} />;
}
