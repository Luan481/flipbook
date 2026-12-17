import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Loader2, Save } from "lucide-react";
import { LIMITS } from "../../../shared/catalog";
import type { CatalogItem, Section } from "../../../shared/catalog";
import { textOf } from "../../../shared/formattedText";
import Sheet from "../flipbook/Sheet";
import CatalogPage from "./CatalogPage";
import Modal from "./Modal";
import RichTextEditor from "./RichTextEditor";
import { catalogApi } from "./api";
import { Button, ErrorMessage, Field, HINT, INPUT } from "./controls";
import { blocksToHtml } from "./formattedText";
import { itemToFields, parseItemFields, previewPage } from "./itemFields";
import type { ItemFields } from "./itemFields";
import { useRefreshCatalog } from "./queries";

interface ItemDialogProps {
  item: CatalogItem | null;
  sections: Section[];
  items: CatalogItem[];
  defaultSection: string;
  onClose: () => void;
  onSaved: () => void;
}

const noop = () => {};

function ItemDialog({ item, sections, items, defaultSection, onClose, onSaved }: ItemDialogProps) {
  const [fields, setFields] = useState(() => itemToFields(item, defaultSection));
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [problem, setProblem] = useState("");
  const photoInput = useRef<HTMLInputElement>(null);
  const refresh = useRefreshCatalog();

  useEffect(() => {
    if (!photo) return undefined;
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => { URL.revokeObjectURL(url); setPhotoUrl(null); };
  }, [photo]);

  const change = (values: Partial<ItemFields>) => setFields((current) => ({ ...current, ...values }));
  const set = (name: "name" | "code" | "price" | "position") => (event: ChangeEvent<HTMLInputElement>) => change({ [name]: event.target.value });

  const { values, error: invalid } = parseItemFields(fields);
  const imageUrl = photoUrl || (removePhoto ? null : item?.image_url) || null;
  const preview = previewPage(sections, items, { ...values, id: item?.id ?? null, image_url: imageUrl });

  const save = useMutation({
    mutationFn: async () => {
      let id = item?.id ?? savedId;
      if (id === null) ({ id } = await catalogApi.createItem(values));
      else await catalogApi.updateItem(id, values);
      setSavedId(id);
      if (photo) await catalogApi.uploadImage(id, photo);
      else if (removePhoto && item?.image_url) await catalogApi.removeImage(id);
      await refresh();
    },
    onSuccess: onSaved,
  });
  const busy = save.isPending;
  const error = problem || save.error?.message;

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > LIMITS.imageBytes) {
      setProblem("A imagem deve ter no máximo 8 MB.");
      return;
    }
    setProblem("");
    save.reset();
    setPhoto(file);
    setRemovePhoto(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setProblem(invalid);
    if (!invalid) save.mutate();
  }

  function close() {
    if (savedId !== null) void refresh();
    onClose();
  }

  return (
    <Modal title={item ? `Editar item — ${item.name}` : "Novo item"} wide busy={busy} onClose={close}>
      <form className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-6 max-[820px]:grid-cols-[minmax(0,1fr)]" onSubmit={submit}>
        <div className="grid min-w-0 gap-3.5 text-[13px]">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nome" className="col-span-2"><input data-autofocus className={INPUT} value={fields.name} onChange={set("name")} maxLength={LIMITS.name} required /></Field>
            <Field label="Código"><input className={INPUT} value={fields.code} onChange={set("code")} maxLength={LIMITS.code} required /></Field>
            <Field label="Preço"><input className={INPUT} value={fields.price} onChange={set("price")} inputMode="decimal" placeholder="0,00 (opcional)" /></Field>
            <Field label="Seção (cor da página)">
              <select className={INPUT} value={fields.section} onChange={(event) => change({ section: event.target.value, position: "" })} required>
                {sections.map((section) => <option key={section.key} value={section.key}>{section.label}</option>)}
              </select>
            </Field>
            <Field label="Ordem na seção"><input className={INPUT} value={fields.position} onChange={set("position")} inputMode="numeric" placeholder="Vazio = no fim" /></Field>
            <Field label="Descrição" rich className="col-span-2" hint={`${textOf(fields.description).length} de ${LIMITS.description} caracteres, em até ${LIMITS.descriptionLines} linhas.`}>
              <RichTextEditor label="Descrição" lists initialHtml={fields.description} onChange={(blocks) => change({ description: blocksToHtml(blocks) })} />
            </Field>
            <Field label="Especificações" rich className="col-span-2" hint={`Uma por linha, até ${LIMITS.specs}, com até ${LIMITS.spec} caracteres cada.`}>
              <RichTextEditor label="Especificações" initialHtml={fields.specs.map((spec) => `<p>${spec}</p>`).join("")} onChange={(blocks) => change({ specs: blocks.map((block) => block.html) })} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={photoInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={choosePhoto} />
            <Button onClick={() => photoInput.current?.click()}><ImagePlus size={15} />{imageUrl ? "Trocar foto" : "Enviar foto"}</Button>
            {imageUrl && <Button look="ghost" onClick={() => { setPhoto(null); setRemovePhoto(true); }}>Remover foto</Button>}
            <label className="ml-auto flex min-h-9 items-center gap-2">
              <input className="m-[3px_3px_3px_4px] outline-accent focus-visible:outline-2" type="checkbox" checked={fields.published} onChange={(event) => change({ published: event.target.checked })} />Publicado
            </label>
          </div>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <footer className="flex justify-end gap-2">
            <Button onClick={close} disabled={busy}>Cancelar</Button>
            <Button type="submit" look="primary" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" /> : <Save size={15} />}Salvar item</Button>
          </footer>
        </div>
        <div className="sticky top-0 grid gap-2 max-[820px]:static" aria-hidden="true">
          <small className="text-[10px] font-extrabold tracking-[.12em] text-muted">PRÉVIA DA PÁGINA</small>
          <div className="aspect-[1/1.4142] w-[min(100%,calc((100dvh-150px)/1.4142))] justify-self-center overflow-hidden rounded-md border border-line">
            <Sheet>{preview && <CatalogPage page={preview.page} index={preview.index} goToPage={noop} />}</Sheet>
          </div>
          {!fields.published && <p className={HINT}>Não publicado: fica guardado, mas não aparece no catálogo.</p>}
        </div>
      </form>
    </Modal>
  );
}

export default ItemDialog;
