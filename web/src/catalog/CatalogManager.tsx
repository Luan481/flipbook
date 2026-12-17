import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Check, FolderPlus, Loader2, Pencil, Plus, Save, Search, Trash2 } from "lucide-react";
import { LIMITS } from "../../../shared/catalog";
import type { CatalogItem, Section } from "../../../shared/catalog";
import { textOf } from "../../../shared/formattedText";
import { useUiStore } from "../state/uiStore";
import type { Filters } from "../state/uiStore";
import ItemDialog from "./ItemDialog";
import Modal from "./Modal";
import { formatMoney } from "./catalogPages";
import { Button, ErrorMessage, Field, HINT, INPUT } from "./controls";
import { useDeleteItem, useDeleteSection, useItems, useSaveSection } from "./queries";
import { TONES } from "./tones";

type Status = "visible" | "hidden";

type Dialog =
  | { kind: "item"; target: CatalogItem | null }
  | { kind: "section"; target: Section | null }
  | { kind: "delete-item"; target: CatalogItem }
  | { kind: "delete-section"; target: Section };

interface SectionDialogProps {
  section: Section | null;
  onClose: () => void;
  onSaved: (key: string) => void;
}

interface DeleteDialogProps {
  title: string;
  subject: string;
  message: string;
  busy: boolean;
  error?: string;
  onDelete: () => void;
  onClose: () => void;
}

const STATUS: Record<Status, { label: string; count: string; badge: string }> = {
  visible: { label: "No catálogo", count: "text-accent", badge: "bg-accent-soft text-accent" },
  hidden: { label: "Não publicado", count: "text-muted", badge: "bg-hover text-muted" },
};
const STATUSES = Object.entries(STATUS) as [Status, (typeof STATUS)[Status]][];
const FORM = "grid min-w-0 gap-3.5 text-[13px]";
const ACTIONS = "flex justify-end gap-2";
const CELL = "border-b border-line px-2 py-[7px]";
const HEAD = "border-b border-line p-2 text-left text-[11px] font-bold whitespace-nowrap text-muted";
const DOT = "inline-block size-[11px] flex-none rounded-[3px] bg-(--tone)";
const SPIN = "animate-spin motion-reduce:animate-none";

const statusOf = (item: CatalogItem): Status => (item.published ? "visible" : "hidden");
const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const plural = (count: number) => `${count} ${count === 1 ? "item" : "itens"}`;

function SectionDialog({ section, onClose, onSaved }: SectionDialogProps) {
  const [label, setLabel] = useState(section?.label || "");
  const [summary, setSummary] = useState(section?.summary || "");
  const [problem, setProblem] = useState("");
  const save = useSaveSection(section?.key);
  const busy = save.isPending;
  const error = problem || save.error?.message;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const values = { label: label.trim(), summary: summary.trim() };
    setProblem(values.label ? "" : "Preencha o nome da seção.");
    if (values.label) save.mutate(values, { onSuccess: ({ key }) => onSaved(key) });
  }

  return (
    <Modal title={section ? "Dados da seção" : "Nova seção"} busy={busy} onClose={onClose}>
      <form className={FORM} onSubmit={submit}>
        <p className={HINT}>Cada seção abre com uma página divisória e aparece no sumário.</p>
        <Field label="Nome"><input data-autofocus className={INPUT} value={label} onChange={(event) => setLabel(event.target.value)} maxLength={LIMITS.sectionLabel} required /></Field>
        <Field label="Resumo"><textarea className={`${INPUT} resize-y leading-[1.45]`} value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={LIMITS.sectionSummary} rows={2} /></Field>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <footer className={ACTIONS}>
          <Button onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button type="submit" look="primary" disabled={busy}>{busy ? <Loader2 size={15} className={SPIN} /> : <Save size={15} />}Salvar seção</Button>
        </footer>
      </form>
    </Modal>
  );
}

function DeleteDialog({ title, subject, message, busy, error, onDelete, onClose }: DeleteDialogProps) {
  return (
    <Modal title={title} role="alertdialog" busy={busy} onClose={onClose}>
      <div className={FORM}>
        <p><b>{subject}</b></p>
        <p className={HINT}>{message}</p>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <footer className={ACTIONS}>
          <Button data-autofocus onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button look="danger" onClick={onDelete} disabled={busy}>{busy ? <Loader2 size={15} className={SPIN} /> : <Trash2 size={15} />}Excluir</Button>
        </footer>
      </div>
    </Modal>
  );
}

function CatalogManager() {
  const { data, error, refetch } = useItems();
  const { filters, setFilters, clearFilters, closeManager } = useUiStore();
  const deleteItem = useDeleteItem();
  const deleteSection = useDeleteSection();
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const sections = data?.sections ?? [];
  const items = useMemo(() => data?.items ?? [], [data]);
  const sectionOf = Object.fromEntries(sections.map((section, index) => [section.key, { ...section, tone: TONES[index % TONES.length] }]));
  const selected = sections.some((section) => section.key === filters.section) ? sectionOf[filters.section] : null;
  const sectionFilter = selected?.key ?? "";
  const countIn = (key: string) => items.filter((item) => item.section === key).length;

  const rows = useMemo(() => {
    const query = normalize(filters.query.trim());
    return items.filter((item) => (!sectionFilter || item.section === sectionFilter)
      && (!filters.status || statusOf(item) === filters.status)
      && (!query || normalize(`${item.name} ${item.code} ${textOf(item.description)}`).includes(query)));
  }, [filters.query, filters.status, items, sectionFilter]);

  const close = () => setDialog(null);

  function open(next: Dialog) {
    deleteItem.reset();
    deleteSection.reset();
    setDialog(next);
  }

  function done(message: string) {
    close();
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3500);
  }

  return (
    <main className="mx-auto grid w-[min(100%,1380px)] gap-4 px-[clamp(14px,3vw,40px)] pt-6 pb-12">
      <header className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <Button look="ghost" onClick={closeManager}><ArrowLeft size={16} />Voltar ao catálogo</Button>
        <h1 className="flex-1 text-[20px] font-bold max-[820px]:order-first max-[820px]:basis-full">Gerenciar catálogo</h1>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => open({ kind: "section", target: null })} disabled={!data}><FolderPlus size={15} />Nova seção</Button>
          <Button look="primary" onClick={() => open({ kind: "item", target: null })} disabled={!sections.length}><Plus size={15} />Novo item</Button>
        </div>
      </header>

      {error && <ErrorMessage>{error.message}<Button onClick={() => refetch()}>Tentar de novo</Button></ErrorMessage>}
      {!error && notice && <p className="flex items-center gap-2 rounded-[9px] bg-accent-soft px-[13px] py-2.5 text-[12px] text-accent" role="status"><Check size={15} />{notice}</p>}

      <div className="flex flex-wrap items-center gap-2.5">
        {STATUSES.map(([key, status]) => (
          <Button
            key={key} size="large" look={filters.status === key ? "selected" : "default"} aria-pressed={filters.status === key}
            onClick={() => setFilters({ status: filters.status === key ? "" : key })}
          >
            <b className={`text-[18px] ${status.count}`}>{items.filter((item) => statusOf(item) === key).length}</b>{status.label}
          </Button>
        ))}
        <p className={HINT}>Cada item é uma página do catálogo.</p>
      </div>

      <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 rounded-xl border border-line bg-surface p-[18px]">
        <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.6fr)] gap-3 max-[820px]:grid-cols-2">
          <Field label="Seção">
            <select className={INPUT} value={sectionFilter} onChange={(event) => setFilters({ section: event.target.value })}>
              <option value="">Todas ({sections.length})</option>
              {sections.map((section) => <option key={section.key} value={section.key}>{section.label} · {countIn(section.key)}</option>)}
            </select>
          </Field>
          <Field label="Situação">
            <select className={INPUT} value={filters.status} onChange={(event) => setFilters({ status: event.target.value as Filters["status"] })}>
              <option value="">Todas</option>
              {STATUSES.map(([key, status]) => <option key={key} value={key}>{status.label}</option>)}
            </select>
          </Field>
          <Field label="Buscar" className="max-[820px]:col-span-2">
            <span className="relative block">
              <Search className="absolute top-3 left-2.5 text-muted" size={14} aria-hidden="true" />
              <input className={`${INPUT} indent-5`} value={filters.query} onChange={(event) => setFilters({ query: event.target.value })} placeholder="Nome, código, descrição…" />
            </span>
          </Field>
        </div>

        {selected && (
          <div className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-line bg-hover px-3 py-2.5">
            <span className={`${DOT} ${selected.tone}`} />
            <div className="grid min-w-[200px] flex-1 gap-0.5 text-[13px]">
              <b>{selected.label}</b>
              <small className="text-[11px] text-muted">{plural(countIn(selected.key))}{selected.summary && ` · ${selected.summary}`}</small>
            </div>
            <Button onClick={() => open({ kind: "section", target: selected })}><Pencil size={14} />Editar dados da seção</Button>
            <Button look="danger" onClick={() => open({ kind: "delete-section", target: selected })}><Trash2 size={14} />Excluir seção</Button>
          </div>
        )}

        {!data && !error && <p className={`${HINT} flex items-center gap-1.5`}><Loader2 size={14} className={SPIN} />Carregando itens…</p>}
        {data && rows.length === 0 && <p className={HINT}>{items.length ? "Nenhum item com esses filtros." : "Nenhum item cadastrado."}</p>}
        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr>
                  {["Seção", "Ordem", "Foto", "Código", "Item", "Preço", "Situação"].map((title) => <th key={title} className={HEAD}>{title}</th>)}
                  <th className={HEAD} aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const status = STATUS[statusOf(item)];
                  const section = sectionOf[item.section];
                  return (
                    <tr key={item.id} className={`hover:bg-hover ${item.published ? "" : "[&>td:not(:last-child)]:opacity-62"}`}>
                      <td className={`${CELL} whitespace-nowrap`}><span className={`${DOT} mr-2 align-[-1px] ${section.tone}`} />{section.label}</td>
                      <td className={CELL}>{item.position}</td>
                      <td className={CELL}>
                        {item.image_url
                          ? <img className="h-[34px] w-11 max-w-none rounded-sm bg-white object-contain" src={item.image_url} alt="" loading="lazy" />
                          : <small className="text-[11px] text-muted">sem foto</small>}
                      </td>
                      <td className={`${CELL} whitespace-nowrap`}>{item.code}</td>
                      <td className={CELL}><b>{item.name}</b><small className="mt-0.5 block min-w-[200px] text-[11px] text-muted">{textOf(item.description)}</small></td>
                      <td className={`${CELL} whitespace-nowrap`}>{formatMoney(item.price) || "—"}</td>
                      <td className={CELL}><span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold whitespace-nowrap ${status.badge}`}>{status.label}</span></td>
                      <td className={`${CELL} text-right whitespace-nowrap`}>
                        <Button size="icon" onClick={() => open({ kind: "item", target: item })} aria-label={`Editar ${item.name}`}><Pencil size={14} /></Button>
                        <Button size="icon" look="danger" className="ml-1" onClick={() => open({ kind: "delete-item", target: item })} aria-label={`Excluir ${item.name}`}><Trash2 size={14} /></Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {dialog?.kind === "item" && (
        <ItemDialog
          item={dialog.target} sections={sections} items={items} defaultSection={selected?.key ?? sections[0]?.key ?? ""}
          onClose={close}
          onSaved={() => done("Item salvo.")}
        />
      )}
      {dialog?.kind === "section" && (
        <SectionDialog
          section={dialog.target} onClose={close}
          onSaved={(key) => { clearFilters(); setFilters({ section: key }); done("Seção salva."); }}
        />
      )}
      {dialog?.kind === "delete-item" && (
        <DeleteDialog
          title="Excluir item" subject={`${dialog.target.code} — ${dialog.target.name}`} onClose={close}
          message="A página sai do catálogo e desta lista, mas o registro e a foto continuam guardados no banco. Para só esconder do catálogo, edite o item e desmarque “Publicado”."
          busy={deleteItem.isPending} error={deleteItem.error?.message}
          onDelete={() => deleteItem.mutate(dialog.target.id, { onSuccess: () => done("Item excluído.") })}
        />
      )}
      {dialog?.kind === "delete-section" && (
        <DeleteDialog
          title="Excluir seção" subject={`${dialog.target.label} · ${plural(countIn(dialog.target.key))}`} onClose={close}
          message="A seção e todos os itens dela saem do catálogo e desta lista. Os registros e as fotos continuam guardados no banco."
          busy={deleteSection.isPending} error={deleteSection.error?.message}
          onDelete={() => deleteSection.mutate(dialog.target.key, { onSuccess: () => { clearFilters(); done("Seção excluída."); } })}
        />
      )}
    </main>
  );
}

export default CatalogManager;
