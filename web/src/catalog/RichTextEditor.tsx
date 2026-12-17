import { useEffect, useRef } from "react";
import Quill from "quill";
import type Toolbar from "quill/modules/toolbar";
import { opsToBlocks } from "./formattedText";
import type { TextBlock } from "./formattedText";

interface RichTextEditorProps {
  label: string;
  initialHtml: string;
  lists?: boolean;
  onChange: (blocks: TextBlock[]) => void;
}

const INLINE = ["bold", "italic", "underline", "strike"];
const BUTTON_LABELS = {
  ".ql-bold": "Negrito", ".ql-italic": "Itálico", ".ql-underline": "Sublinhado", ".ql-strike": "Tachado",
  ".ql-list[value=bullet]": "Lista com marcadores", ".ql-list[value=ordered]": "Lista numerada", ".ql-clean": "Limpar formatação",
};
const NATIVE_TAB = { tab: null, indent: null, outdent: null, "remove tab": null };

function RichTextEditor({ label, initialHtml, lists = false, onChange }: RichTextEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  const initialRef = useRef(initialHtml);

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const container = document.createElement("div");
    host.append(container);
    const quill = new Quill(container, {
      theme: "snow",
      formats: lists ? [...INLINE, "list"] : INLINE,
      modules: {
        toolbar: [INLINE, ...(lists ? [[{ list: "bullet" }, { list: "ordered" }]] : []), ["clean"]],
        keyboard: { bindings: NATIVE_TAB },
      },
    });
    quill.setContents(quill.clipboard.convert({ html: initialRef.current }), "silent");
    quill.history.clear();
    quill.root.setAttribute("role", "textbox");
    quill.root.setAttribute("aria-multiline", "true");
    quill.root.setAttribute("aria-label", label);
    Object.entries(BUTTON_LABELS).forEach(([selector, text]) => {
      const button = host.querySelector(`button${selector}`);
      button?.setAttribute("aria-label", text);
      button?.setAttribute("title", text);
    });
    const toolbar = quill.getModule("toolbar") as Toolbar;
    toolbar.container?.addEventListener("mousedown", (event) => event.preventDefault());
    const emitChange = () => onChangeRef.current(opsToBlocks(quill.getContents().ops));
    quill.on("text-change", emitChange);
    return () => {
      quill.off("text-change", emitChange);
      host.replaceChildren();
    };
  }, [label, lists]);

  return (
    <div
      ref={hostRef}
      className="overflow-hidden rounded-lg border border-line bg-canvas outline-offset-1 outline-accent has-[.ql-editor:focus]:outline-2 [&_.ql-active_.ql-fill]:fill-accent [&_.ql-active_.ql-stroke]:stroke-accent [&_.ql-container]:h-auto [&_.ql-container]:border-0 [&_.ql-container]:font-sans [&_.ql-container]:text-[13px] [&_.ql-editor]:max-h-44 [&_.ql-editor]:min-h-[86px] [&_.ql-editor]:px-2.5 [&_.ql-editor]:py-2 [&_.ql-editor]:leading-[1.45] [&_.ql-fill]:fill-muted [&_.ql-stroke]:stroke-muted [&_.ql-toolbar]:border-0 [&_.ql-toolbar]:border-b [&_.ql-toolbar]:border-line [&_.ql-toolbar]:p-1 [&_.ql-toolbar_button]:rounded-md [&_.ql-toolbar_button]:outline-accent [&_.ql-toolbar_button:focus-visible]:outline-2 [&_.ql-toolbar_button:hover]:bg-hover [&_button:hover_.ql-fill]:fill-ink [&_button:hover_.ql-stroke]:stroke-ink"
    />
  );
}

export default RichTextEditor;
