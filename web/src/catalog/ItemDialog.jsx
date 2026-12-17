import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { ImagePlus, Loader2, Save } from "lucide-react";
import Sheet from "../flipbook/Sheet";
import CatalogPage from "./CatalogPage";
import Modal from "./Modal";
import RichTextEditor from "./RichTextEditor";
import { catalogApi } from "./api";
import { Button, ErrorMessage, Field, HINT, INPUT } from "./controls";
import { itemToFields, LIMITS, parseItemFields, previewPage } from "./itemFields";
import { blocksToHtml, textOf } from "./formattedText";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const noop = () => {};

function ItemDialog({ item = null, sections, items, defaultSection, onClose, onSaved }) {
  const [fields, setFields] = useState(() => itemToFields(item, defaultSection));
  const [photo, setPhoto] = useState(null);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const photoInput = useRef(null);

  useEffect(() => {
    if (!photo) return undefined;
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => { URL.revokeObjectURL(url); setPhotoUrl(null); };
  }, [photo]);

  const change = (values) => setFields((current) => ({ ...current, ...values }));
  const set = (name) => (event) => change({ [name]: event.target.value });

  const { values, error: invalid } = parseItemFields(fields);
  const imageUrl = photoUrl || (removePhoto ? null : item?.image_url) || null;
  const preview = previewPage(sections, items, { ...values, id: item?.id ?? null, image_url: imageUrl });

  function choosePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setError("A imagem deve ter no máximo 8 MB.");
      return;
    }
    setError("");
    setPhoto(file);
    setRemovePhoto(false);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    try {
      let id = item?.id ?? savedId;
      if (id) await catalogApi.updateItem(id, values);
      else ({ id } = await catalogApi.createItem(values));
      setSavedId(id);
      if (photo) await catalogApi.uploadImage(id, photo);
      else if (removePhoto && item?.image_url) await catalogApi.removeImage(id);
      onSaved();
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  }

  const close = () => onClose(savedId !== null);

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
            <Button onClick={() => photoInput.current.click()}><ImagePlus size={15} />{imageUrl ? "Trocar foto" : "Enviar foto"}</Button>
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
            <Sheet><CatalogPage page={preview.page} index={preview.index} goToPage={noop} /></Sheet>
          </div>
          {!fields.published && <p className={HINT}>Não publicado: fica guardado, mas não aparece no catálogo.</p>}
        </div>
      </form>
    </Modal>
  );
}

ItemDialog.propTypes = {
  item: PropTypes.shape({ id: PropTypes.number.isRequired, name: PropTypes.string, image_url: PropTypes.string }),
  sections: PropTypes.arrayOf(PropTypes.shape({ key: PropTypes.string, label: PropTypes.string })).isRequired,
  items: PropTypes.arrayOf(PropTypes.object).isRequired,
  defaultSection: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};

export default ItemDialog;
