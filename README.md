# Flipbook

Um leitor de catálogo em forma de livro, feito em React: as páginas viram com
animação 3D, como um livro de verdade. Os dados vêm de um banco **PostgreSQL**
por meio de uma pequena **API em FastAPI**, e tudo sobe com **Docker Compose**.

> Todos os produtos, códigos e preços do banco de exemplo são fictícios.

## Recursos

- Duas páginas lado a lado (livro aberto); em telas estreitas, uma página por vez.
- Animação de virar a folha, que respeita `prefers-reduced-motion`.
- Busca por nome e código, com salto direto para a página.
- Sumário clicável, miniaturas, leitura com rolagem vertical.
- Zoom de 100% a 200%: com zoom ativo, é só clicar e arrastar para mover a página.
- Navegação por teclado, roda do mouse, toque (deslizar) e clique nas bordas da página.
- Janela embutida com **Maximizar** / **Restaurar** (ou `Esc`) e tela cheia.
- Link direto para a página atual (`?pagina=N`), com botão **Link** para copiar.
- Tema claro e escuro.

## Como rodar

Pré-requisito: [Docker](https://docs.docker.com/get-docker/) com Compose.

```bash
docker compose up --build
```

Depois abra <http://localhost:5173>.

| Serviço | Endereço                           | O que é                                 |
| ------- | ---------------------------------- | --------------------------------------- |
| `web`   | <http://localhost:5173>            | Vite (React) com hot reload             |
| `api`   | <http://localhost:8000/api/catalog> | FastAPI, só leitura                    |
| `db`    | `localhost:5432`                   | PostgreSQL 16 (usuário/senha `flipbook`) |

Para mudar portas, senha ou o título do catálogo, copie `.env.example` para
`.env` e edite os valores.

Para parar: `docker compose down`. Para apagar também o banco (e recriar o
seed na próxima subida): `docker compose down -v`.

### Sem Docker (só o frontend)

Com a API rodando em `localhost:8000`:

```bash
cd web
npm install
npm run dev
```

## Estrutura

```
compose.yaml              db + api + web
db/init.sql               tabelas e dados de exemplo (rodam na 1ª subida do banco)
api/main.py               GET /api/health e GET /api/catalog
web/src/App.jsx           a página: cabeçalho + janela com o flipbook
web/src/flipbook/         o leitor, genérico (não sabe o que é um catálogo)
  FlipbookViewer.jsx      componente React
  spreads.js              cálculo de páginas duplas, animação e tamanho
  Flipbook.css            estilos e animação 3D
web/src/catalog/          o conteúdo: como cada página do catálogo é desenhada
  catalogPages.js         transforma o JSON da API em lista de páginas + busca
  CatalogPage.jsx/.css    capa, sumário, divisória de seção, item, contracapa
```

## Como funciona

### Do banco até a página

1. `db/init.sql` cria `catalog_sections` e `catalog_items` e insere os dados.
2. `GET /api/catalog` devolve as seções em ordem, cada uma com seus itens
   publicados:

   ```json
   {
     "title": "Catálogo de exemplo",
     "updated_at": "2026-01-01T12:00:00+00:00",
     "sections": [
       { "key": "iluminacao", "label": "Iluminação", "summary": "…",
         "items": [{ "id": 1, "name": "Luminária Aurora", "code": "ILU-101",
                     "description": "…", "specs": ["…"], "price": "289.90" }] }
     ]
   }
   ```

3. `buildCatalogPages()` monta a lista de páginas: capa → sumário → para cada
   seção, uma divisória e uma página por item → contracapa. Ela também monta o
   índice da busca (`{ page, label, detail }`).
4. O `FlipbookViewer` recebe essa lista e chama `renderPage()` para cada folha
   visível; quem desenha a página é o `CatalogPage`.

### O componente `FlipbookViewer`

O leitor não sabe nada sobre o conteúdo. Ele recebe:

| Prop               | Tipo                                   | Para que serve                                               |
| ------------------ | -------------------------------------- | ------------------------------------------------------------ |
| `title`            | `string`                               | Título na barra superior                                     |
| `pages`            | `{ key, ... }[]`                       | Uma entrada por página; `key` precisa ser única              |
| `renderPage`       | `(page, index, { goToPage }) => node`  | Desenha uma página (dentro de um `.fb-sheet`)                |
| `ratio`            | `number`                               | Altura ÷ largura da página: `Math.SQRT2` (A4, padrão), `9/16` (slides) |
| `search`           | `{ page, label, detail }[]`            | Índice da busca; sem itens, a busca some                     |
| `initialPage`      | `number`                               | Página inicial (base 0)                                      |
| `onPageChange`     | `(page) => void`                       | Avisa a página atual (usado para gravar `?pagina=N`)         |
| `maximized` / `onToggleMaximize` | `bool` / `() => void`    | Liga o botão **Maximizar**; o estado fica com quem usa       |
| `controls`         | `node`                                 | Botões extras na barra inferior                              |
| `onEdit`, `editLabel`, `onClose`, `badge`, `searchPlaceholder` | — | Opcionais                                       |

Cada página é desenhada dentro de `.fb-sheet`, que é um *size container*
(`container-type: inline-size`). Por isso o `CatalogPage.css` usa só a
unidade `cqw` (1% da largura da página): a página escala por inteiro, da
miniatura à tela cheia, sem quebrar o layout.

### Páginas duplas e animação (`spreads.js`)

- **`buildSpreads(n, mode)`**: agrupa as páginas em *espelhos* `[esquerda, direita]`.
  No modo duplo a capa fica sozinha à direita, como num livro fechado, e as
  seguintes andam em pares: `[[null,0],[1,2],[3,4],…]`. No modo simples, cada
  página é um espelho.
- **`chooseMode()` / `fitPage()`**: calculam o maior tamanho de página que cabe
  na área mantendo a proporção. Se cada página ficar com menos de 280 px de
  largura, o leitor passa a mostrar uma página por vez.
- **`turnPlan(spreads, from, to)`**: diz o que desenhar durante a virada. O que
  fica parado embaixo (`under`) já mostra o destino no lado que a folha vai
  descobrir, e a folha que gira (`leaf`) tem na frente a página que sai e no
  verso a página que chega. A rotação é uma animação CSS (`rotateY` com
  `backface-visibility: hidden`); ao fim dela, a página atual é atualizada.
- **`spreadShift()`**: desloca meia página para centralizar capa e contracapa,
  que ficam sozinhas.

### Atalhos

| Ação                    | Como                                                  |
| ----------------------- | ----------------------------------------------------- |
| Próxima / anterior      | `→` `←`, `PageDown` `PageUp`, roda do mouse, deslizar, clique na borda |
| Primeira / última       | `Home` / `End`                                        |
| Ir para a página        | Digite o número na barra inferior                     |
| Mover a página com zoom | Clique e arraste                                      |
| Sair do modo maximizado | `Esc`                                                 |

## Como personalizar

- **Dados**: edite `db/init.sql` e recrie o banco com `docker compose down -v && docker compose up`.
  Para esconder um item sem apagá-lo, use `published = false`.
- **Cor de destaque**: `--fb-accent` em `web/src/flipbook/Flipbook.css` (leitor)
  e `--brand` em `web/src/App.css` (cabeçalho). As cores das seções ficam em
  `.tone-0/1/2` em `web/src/catalog/CatalogPage.css`.
- **Outro tipo de conteúdo** (apresentação, revista, PDF convertido em imagens):
  mantenha `web/src/flipbook/` e troque só `renderPage`. Para slides, use
  `ratio={9 / 16}`.

## Testes

```bash
cd web
npm install
npm test
```

Os testes (Vitest) cobrem o cálculo dos espelhos, da animação e do tamanho das
páginas (`spreads.test.js`) e a montagem das páginas do catálogo
(`catalogPages.test.js`). Com o Docker no ar: `docker compose exec web npm test`.

## Licença

[MIT](LICENSE)
