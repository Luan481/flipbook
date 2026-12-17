import { useId, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "./controls";

interface ModalProps {
  title: string;
  wide?: boolean;
  busy?: boolean;
  role?: "alertdialog";
  onClose: () => void;
  children: ReactNode;
}

function Modal({ title, wide = false, busy = false, role, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref} role={role} aria-labelledby={titleId}
      className={`m-auto max-h-[calc(100dvh-24px)] max-w-none overflow-auto rounded-[14px] border border-line bg-surface p-5 text-ink shadow-[0_24px_60px_rgb(0_0_0/35%)] backdrop:bg-[rgb(2_6_23/55%)] ${wide ? "w-[min(1080px,calc(100vw-24px))]" : "w-[min(540px,calc(100vw-24px))]"}`}
      onCancel={(event) => { if (busy) event.preventDefault(); }}
      onClose={() => { if (!ref.current?.open) onClose(); }}
    >
      <header className="mb-3.5 flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-[17px] font-bold wrap-anywhere">{title}</h2>
        <Button look="ghost" size="icon" onClick={onClose} disabled={busy} aria-label="Fechar"><X size={18} /></Button>
      </header>
      {children}
    </dialog>
  );
}

export default Modal;
