import PropTypes from "prop-types";
import { BookOpen, ChevronRight, Package } from "lucide-react";
import { formatMoney } from "./catalogPages";
import "./CatalogPage.css";

// Buttons inside a page must not also start a swipe or a page turn.
const stop = (event) => event.stopPropagation();

function Footer({ left = "", right = "" }) {
  return (
    <footer className="cp-footer">
      <span>{left}</span>
      <span>{right}</span>
    </footer>
  );
}

Footer.propTypes = { left: PropTypes.string, right: PropTypes.string };

function Cover({ title }) {
  return (
    <div className="cp-page cp-cover">
      <span className="cp-cover__shape" aria-hidden="true" />
      <BookOpen className="cp-cover__icon" aria-hidden="true" />
      <p className="cp-eyebrow">Catálogo digital</p>
      <h1>{title}</h1>
      <p className="cp-cover__lead">Folheie, busque e compartilhe qualquer página.</p>
    </div>
  );
}

Cover.propTypes = { title: PropTypes.string.isRequired };

function Summary({ sections, goToPage }) {
  return (
    <div className="cp-page cp-summary">
      <p className="cp-eyebrow">Sumário</p>
      <h2>O que você encontra aqui</h2>
      <ol>
        {sections.map((section) => (
          <li key={section.key}>
            <button type="button" className={`tone-${section.tone}`} onClick={() => goToPage(section.page)} onPointerDown={stop}>
              <span className="cp-summary__dot" aria-hidden="true" />
              <span className="cp-summary__text">
                <b>{section.label}</b>
                <small>{section.summary}</small>
              </span>
              <span className="cp-summary__page">pág. {section.page + 1}</span>
              <ChevronRight aria-hidden="true" />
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
    <div className={`cp-page cp-divider tone-${tone}`}>
      <p className="cp-eyebrow">Seção</p>
      <h2>{section.label}</h2>
      <p>{section.summary}</p>
      <span className="cp-divider__count">{section.items.length} {section.items.length === 1 ? "item" : "itens"}</span>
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
    <div className={`cp-page cp-item tone-${tone}`}>
      <header className="cp-item__band">
        <span>{section.label}</span>
        <span>{String(number).padStart(2, "0")}</span>
      </header>
      <div className="cp-item__picture" aria-hidden="true"><Package /></div>
      <p className="cp-item__code">{item.code}</p>
      <h2>{item.name}</h2>
      <p className="cp-item__description">{item.description}</p>
      {item.specs.length > 0 && (
        <>
          <h3>Especificações</h3>
          <ul>{item.specs.map((spec) => <li key={spec}>{spec}</li>)}</ul>
        </>
      )}
      {price && <p className="cp-item__price"><small>Preço sugerido</small>{price}</p>}
      <Footer left={section.label} right={String(pageNumber)} />
    </div>
  );
}

Item.propTypes = {
  section: PropTypes.shape({ label: PropTypes.string }).isRequired,
  item: PropTypes.shape({
    name: PropTypes.string, code: PropTypes.string, description: PropTypes.string,
    specs: PropTypes.arrayOf(PropTypes.string), price: PropTypes.string,
  }).isRequired,
  tone: PropTypes.number.isRequired,
  number: PropTypes.number.isRequired,
  pageNumber: PropTypes.number.isRequired,
};

function BackCover({ title }) {
  return (
    <div className="cp-page cp-back">
      <BookOpen aria-hidden="true" />
      <p>{title}</p>
      <small>Dados fictícios, apenas para demonstração.</small>
    </div>
  );
}

BackCover.propTypes = { title: PropTypes.string.isRequired };

/** Draws one catalog page; the flipbook calls it for every sheet it shows. */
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
