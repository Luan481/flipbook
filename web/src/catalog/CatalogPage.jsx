import PropTypes from "prop-types";
import { BookOpen, ChevronRight, Package } from "lucide-react";
import RichText from "./RichText";
import { formatMoney } from "./catalogPages";
import { TONES } from "./tones";

const PAGE = "absolute inset-0 flex flex-col overflow-hidden px-[8cqw] pb-[7cqw] text-[3.2cqw] leading-[1.45] wrap-anywhere";
const EYEBROW = "text-[2.6cqw] font-bold tracking-[.14em] uppercase";

const stop = (event) => event.stopPropagation();

function Footer({ left = "", right = "" }) {
  return (
    <footer className="mt-auto flex justify-between border-t-[.25cqw] border-[#e2e8f0] pt-[3cqw] text-[2.4cqw] text-[#94a3b8]">
      <span>{left}</span>
      <span>{right}</span>
    </footer>
  );
}

Footer.propTypes = { left: PropTypes.string, right: PropTypes.string };

function Cover({ title }) {
  return (
    <div className={`${PAGE} justify-end gap-[2.5cqw] bg-[linear-gradient(160deg,#1e3a8a,#2563eb_60%,#60a5fa)] pt-[9cqw] text-white`}>
      <span className="absolute -top-[20cqw] -right-[25cqw] size-[90cqw] rounded-full bg-white/10" aria-hidden="true" />
      <BookOpen className="absolute top-[9cqw] left-[8cqw] size-[12cqw] stroke-[1.5]" aria-hidden="true" />
      <p className={`${EYEBROW} text-white/75`}>Catálogo digital</p>
      <h1 className="text-[10cqw] leading-[1.05] font-bold tracking-[-.02em]">{title}</h1>
      <p className="mb-[12cqw] max-w-[70cqw] text-[3.6cqw] text-white/85">Folheie, busque e compartilhe qualquer página.</p>
    </div>
  );
}

Cover.propTypes = { title: PropTypes.string.isRequired };

function Summary({ sections, goToPage }) {
  const compact = sections.length > 6;
  return (
    <div className={`${PAGE} bg-white pt-[9cqw] text-[#1e293b]`}>
      <p className={`${EYEBROW} text-[#64748b]`}>Sumário</p>
      <h2 className="mt-[2cqw] mb-[7cqw] text-[6.4cqw] leading-[1.15] font-bold">O que você encontra aqui</h2>
      <ol className={`grid ${compact ? "gap-[1.4cqw]" : "gap-[3cqw]"}`}>
        {sections.map((section) => (
          <li key={section.key}>
            <button
              type="button" onClick={() => goToPage(section.page)} onPointerDown={stop}
              className={`flex w-full cursor-pointer items-center gap-[3.5cqw] rounded-[2.4cqw] border-[.25cqw] border-[#e2e8f0] bg-[#f8fafc] px-[4cqw] text-left outline-offset-2 outline-(--tone) hover:border-(--tone) hover:bg-(--tone-soft) focus-visible:outline-2 ${compact ? "py-[2.1cqw]" : "py-[4cqw]"} ${TONES[section.tone]}`}
            >
              <span className="size-[3.2cqw] flex-none rounded-full bg-(--tone)" aria-hidden="true" />
              <span className="grid flex-1 gap-[.6cqw]">
                <b className="text-[4cqw]">{section.label}</b>
                {!compact && <small className="text-[2.8cqw] text-[#64748b]">{section.summary}</small>}
              </span>
              <span className="text-[2.8cqw] font-bold whitespace-nowrap text-(--tone)">pág. {section.page + 1}</span>
              <ChevronRight className="size-[4.4cqw] text-[#94a3b8]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      <Footer right="2" />
    </div>
  );
}

Summary.propTypes = {
  sections: PropTypes.arrayOf(PropTypes.shape({ key: PropTypes.string, label: PropTypes.string, page: PropTypes.number })).isRequired,
  goToPage: PropTypes.func.isRequired,
};

function SectionDivider({ section, tone }) {
  return (
    <div className={`${PAGE} justify-center gap-[3cqw] bg-(--tone) pt-[9cqw] text-white ${TONES[tone]}`}>
      <p className={`${EYEBROW} text-white/75`}>Seção</p>
      <h2 className="text-[11cqw] leading-[1.05] font-bold">{section.label}</h2>
      <p className="max-w-[70cqw] text-[3.8cqw]">{section.summary}</p>
      <span className="mt-[3cqw] self-start rounded-full bg-white/18 px-[3cqw] py-[1.2cqw] text-[2.8cqw] font-bold">{section.items.length} {section.items.length === 1 ? "item" : "itens"}</span>
    </div>
  );
}

SectionDivider.propTypes = {
  section: PropTypes.shape({ label: PropTypes.string, summary: PropTypes.string, items: PropTypes.array }).isRequired,
  tone: PropTypes.number.isRequired,
};

function Item({ section, item, tone, number, pageNumber }) {
  const price = formatMoney(item.price);
  return (
    <div className={`${PAGE} bg-white text-[#1e293b] ${TONES[tone]}`}>
      <header className="-mx-[8cqw] mb-[6cqw] flex justify-between bg-(--tone) px-[8cqw] py-[3.2cqw] text-[2.8cqw] font-bold tracking-[.08em] text-white uppercase">
        <span>{section.label}</span>
        <span>{String(number).padStart(2, "0")}</span>
      </header>
      <div className={`relative mb-[4.5cqw] grid min-h-[13cqw] flex-[0_1_30cqw] place-items-center rounded-[3cqw] text-(--tone) ${item.image_url ? "" : "bg-(--tone-soft)"}`} aria-hidden="true">
        {item.image_url
          ? <img className="absolute inset-0 size-full object-contain" src={item.image_url} alt="" draggable={false} />
          : <Package className="size-[13cqw] stroke-[1.2]" />}
      </div>
      <p className="text-[2.8cqw] font-bold tracking-[.08em] text-(--tone)">{item.code}</p>
      <h2 className="mt-[.8cqw] mb-[2cqw] text-[6.4cqw] leading-[1.1] font-bold">{item.name}</h2>
      <div className="text-[#475569]"><RichText html={item.description} /></div>
      {item.specs.length > 0 && (
        <>
          <h3 className="mt-[4.5cqw] mb-[1.5cqw] text-[3cqw] font-bold tracking-[.08em] uppercase">Especificações</h3>
          <ul className="grid list-disc gap-[.8cqw] pl-[4.5cqw] marker:text-(--tone)">
            {item.specs.map((spec, index) => <li key={`${index}-${spec}`}><RichText html={spec} /></li>)}
          </ul>
        </>
      )}
      {price && <p className="mt-[4cqw] grid text-[5.6cqw] font-extrabold"><small className="text-[2.6cqw] font-semibold text-[#64748b]">Preço sugerido</small>{price}</p>}
      <Footer left={section.label} right={String(pageNumber)} />
    </div>
  );
}

Item.propTypes = {
  section: PropTypes.shape({ label: PropTypes.string }).isRequired,
  item: PropTypes.shape({
    name: PropTypes.string, code: PropTypes.string, description: PropTypes.string,
    specs: PropTypes.arrayOf(PropTypes.string), price: PropTypes.string, image_url: PropTypes.string,
  }).isRequired,
  tone: PropTypes.number.isRequired,
  number: PropTypes.number.isRequired,
  pageNumber: PropTypes.number.isRequired,
};

function BackCover({ title }) {
  return (
    <div className={`${PAGE} items-center justify-center gap-[2.5cqw] bg-[#0f172a] pt-[9cqw] text-center text-[#e2e8f0]`}>
      <BookOpen className="size-[10cqw] stroke-[1.5] text-[#60a5fa]" aria-hidden="true" />
      <p className="text-[4.4cqw] font-bold">{title}</p>
      <small className="text-[2.6cqw] text-[#94a3b8]">Dados fictícios, apenas para demonstração.</small>
    </div>
  );
}

BackCover.propTypes = { title: PropTypes.string.isRequired };

function CatalogPage({ page, index, goToPage }) {
  switch (page.kind) {
    case "cover": return <Cover title={page.title} />;
    case "summary": return <Summary sections={page.sections} goToPage={goToPage} />;
    case "section": return <SectionDivider section={page.section} tone={page.tone} />;
    case "item": return <Item section={page.section} item={page.item} tone={page.tone} number={page.number} pageNumber={index + 1} />;
    case "back": return <BackCover title={page.title} />;
    default: return null;
  }
}

CatalogPage.propTypes = {
  page: PropTypes.shape({ kind: PropTypes.string.isRequired }).isRequired,
  index: PropTypes.number.isRequired,
  goToPage: PropTypes.func.isRequired,
};

export default CatalogPage;
