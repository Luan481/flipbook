# Flipbook

Um leitor de catálogo em forma de livro: as páginas viram com animação 3D, como
um livro de verdade. O projeto é todo em **TypeScript**: interface em **React** e
API em **Express**, organizada em MVC. Os dados ficam em um banco **PostgreSQL**, e
tudo sobe com **Docker Compose**.

> Todos os produtos, códigos e preços do banco de exemplo são fictícios.

## Recursos

- Duas páginas lado a lado (livro aberto); em telas estreitas, uma página por vez.
- Animação de virar a folha, que respeita `prefers-reduced-motion`.
- Busca por nome e código, com salto direto para a página.
- Sumário clicável, miniaturas, leitura com rolagem vertical.
- Zoom de 100% a 200%: com zoom ativo, é só clicar e arrastar para mover a página.
- Navegação por teclado, roda do mouse, toque (deslizar) e clique nas bordas da página.
- O livro ocupa a página inteira, com botão de tela cheia.
- Link direto para a página atual (`?pagina=N`), com botão **Link** para copiar.
- Tela **Gerenciar** para adicionar, editar, ordenar, esconder e excluir páginas,
  com foto e prévia ao vivo, e para criar e editar seções.
- Descrição e especificações com texto formatado ([Quill](https://quilljs.com)).
- Estilos com [Tailwind CSS](https://tailwindcss.com), dados da API com
  [TanStack Query](https://tanstack.com/query) e estado da tela com
  [Zustand](https://zustand.docs.pmnd.rs).
- Tema claro e escuro (botão na barra inferior).

## Como rodar

Pré-requisito: [Docker](https://docs.docker.com/get-docker/) com Compose.

```bash
docker compose up --build
```

Depois abra <http://localhost:5173>.

| Serviço | Endereço                           | O que é                                 |
| ------- | ---------------------------------- | --------------------------------------- |
| `web`   | <http://localhost:5173>            | Vite (React) com hot reload             |
| `api`   | <http://localhost:8000/api/catalog> | Express (Node 24)                      |
| `db`    | `localhost:5432`                   | PostgreSQL 16 (usuário/senha `flipbook`) |

Para mudar portas, senha ou o título do catálogo, copie `.env.example` para
`.env` e edite os valores.

> **Não há login**: quem alcança as portas `5173` ou `8000` pode alterar
> o catálogo. Para publicar o catálogo só para leitura, use
> `CATALOG_EDITABLE=false` no `.env`.

Alterações em `web/` aparecem na hora. Depois de mudar algo em `api/`, rode
`docker compose up -d --build api`.

Quando as dependências do `web/package.json` mudarem, recrie também o volume do
`node_modules` (o banco não é afetado):

```bash
docker compose up -d --build -V web api
```

Para parar: `docker compose down`. Para apagar também o banco (e recriar o
seed na próxima subida): `docker compose down -v`.

### Sem Docker

Com Node 24 ou mais novo e o PostgreSQL em `localhost:5432` (por exemplo,
`docker compose up -d db`), em dois terminais:

```bash
cd api
npm install
npm run dev
```

```bash
cd web
npm install
npm run dev
```

O Node executa os arquivos `.ts` da API direto, sem etapa de compilação.

## Estrutura

```
compose.yaml              db + api + web
db/init.sql               tabelas e dados de exemplo (rodam na 1ª subida do banco)
shared/                   usado pela API e pela interface
  catalog.ts              tipos dos dados e limites de texto, foto e seções
  formattedText.ts        texto puro e contagem de linhas do HTML
api/src/                  a API, em MVC
  server.ts, app.ts       início e montagem do Express
  routes.ts               endereços → controllers
  models/                 consultas ao banco: itens, fotos e seções
  views/                  formato do JSON das respostas
  controllers/            recebem o pedido, validam, chamam o model e respondem
  validation/             regras dos campos (Zod), limpeza do HTML e tipo da foto
  middlewares.ts          só leitura e tratamento de erros
  database.ts, config.ts  conexão com o PostgreSQL e variáveis de ambiente
web/src/main.tsx          início da interface e configuração do TanStack Query
web/src/App.tsx           a página: o flipbook na janela inteira ou a tela de gestão
web/src/index.css         Tailwind: cores dos temas e animações da folha
web/src/state/uiStore.ts  Zustand: tema, página atual, tela aberta e filtros
web/src/flipbook/         o leitor, genérico (não sabe o que é um catálogo)
  FlipbookViewer.tsx      componente React
  spreads.ts              cálculo de páginas duplas, animação e tamanho
  Sheet.tsx               a folha de papel: sombra e dobra do livro
  ViewerButton.tsx        botão das barras do leitor
web/src/catalog/          o conteúdo: como cada página do catálogo é desenhada
  queries.ts              TanStack Query: leituras, gravações e atualização
  api.ts                  chamadas à API
  catalogPages.ts         transforma o JSON da API em lista de páginas + busca
  CatalogPage.tsx         capa, sumário, divisória de seção, item, contracapa
  CatalogManager.tsx      tela Gerenciar: tabela, filtros, seções e exclusão
  ItemDialog.tsx          formulário do item com a prévia da página
  Modal.tsx, controls.tsx janela modal, botões e campos dos formulários
  RichTextEditor.tsx      editor Quill
  RichText.tsx            mostra o texto formatado na página
  formattedText.ts        converte o conteúdo do Quill em HTML
  tones.ts                cores das seções
  itemFields.ts           validação do formulário e cálculo da prévia
```

## Como funciona

### Do banco até a página

1. `db/init.sql` cria `catalog_sections` e `catalog_items` e insere os dados.
2. `GET /api/catalog` devolve as seções em ordem, cada uma com seus itens
   publicados:

   ```json
   {
     "title": "Catálogo de exemplo",
     "editable": true,
     "updated_at": "2026-01-01T12:00:00.000Z",
     "sections": [
       { "key": "iluminacao", "label": "Iluminação", "summary": "…",
         "items": [{ "id": 1, "name": "Luminária Aurora", "code": "ILU-101",
                     "description": "…", "specs": ["…"], "price": "289.90", "image_url": null }] }
     ]
   }
   ```

3. `buildCatalogPages()` monta a lista de páginas: capa → sumário → para cada
   seção, uma divisória e uma página por item → contracapa. Ela também monta o
   índice da busca (`{ page, label, detail }`).
4. O `FlipbookViewer` recebe essa lista e chama `renderPage()` para cada folha
   visível; quem desenha a página é o `CatalogPage`.

### Dados e estado na interface

- **TanStack Query** guarda o que vem da API. Toda gravação atualiza a lista e o
  catálogo, então o livro já volta atualizado da tela Gerenciar. Os dados também
  são conferidos quando a aba volta a ser vista.
- **Zustand** guarda o que é só da tela: tema, página atual, tela aberta e filtros
  da gestão. O tema também fica no navegador, e a página, no endereço.

### Gerenciar as páginas

O botão **Gerenciar** abre a tabela com todos os itens; cada linha é uma página.

| Rota                                       | O que faz                                                     |
| ------------------------------------------ | ------------------------------------------------------------- |
| `GET /api/items`                           | Seções e todos os itens, inclusive os não publicados          |
| `POST /api/items`, `PUT /api/items/{id}`   | Cria ou altera um item; sem `position`, vai para o fim da seção |
| `DELETE /api/items/{id}`                   | Exclui a página                                               |
| `PUT` e `DELETE /api/items/{id}/image`     | Grava (PNG, JPEG ou WebP, até 8 MB) ou remove a foto          |
| `POST /api/sections`, `PUT` e `DELETE /api/sections/{key}` | Cria, altera ou exclui uma seção (máximo de 10) |

- Excluir só preenche `deleted_at`: o registro e a foto continuam no banco. Para
  recuperar, volte a coluna para `NULL`.
- As fotos ficam no próprio banco, na tabela `catalog_items`.
- Os limites de texto são os que cabem em uma página; a formatação não conta.
- A descrição é guardada como HTML (`p`, `ul`, `ol`, `li`, `strong`, `em`, `u`,
  `s`), e cada linha das especificações como um HTML só com a formatação do
  texto. A API descarta qualquer outra tag e todos os atributos, e a página só
  desenha essas tags.
- Dados recusados voltam com o status 422 e a explicação em `detail`.
- Ao iniciar, a API acrescenta as colunas que faltarem em bancos criados antes
  desta tela.

### O componente `FlipbookViewer`

O leitor não sabe nada sobre o conteúdo. Ele recebe:

| Prop               | Tipo                                   | Para que serve                                               |
| ------------------ | -------------------------------------- | ------------------------------------------------------------ |
| `title`            | `string`                               | Título na barra superior                                     |
| `pages`            | `{ key, ... }[]`                       | Uma entrada por página; `key` precisa ser única              |
| `renderPage`       | `(page, index, { goToPage }) => node`  | Desenha uma página (dentro de um `Sheet`)                 |
| `ratio`            | `number`                               | Altura ÷ largura da página: `Math.SQRT2` (A4, padrão), `9/16` (slides) |
| `search`           | `{ page, label, detail }[]`            | Índice da busca; sem itens, a busca some                     |
| `initialPage`      | `number`                               | Página inicial (base 0)                                      |
| `onPageChange`     | `(page) => void`                       | Avisa a página atual (usado para gravar `?pagina=N`)         |
| `maximized` / `onToggleMaximize` | `bool` / `() => void`    | Opcional, para o leitor embutido numa página: liga o botão **Maximizar** (`Esc` restaura); o estado fica com quem usa |
| `controls`         | `node`                                 | Botões extras na barra inferior                              |
| `onEdit`, `editLabel`, `onClose`, `badge`, `searchPlaceholder` | — | Opcionais                                       |

Cada página é desenhada dentro de um `Sheet`, que é um *size container*
(`@container`). Por isso o `CatalogPage.tsx` usa só medidas na
unidade `cqw` (1% da largura da página): a página escala por inteiro, da
miniatura à tela cheia, sem quebrar o layout.

### Páginas duplas e animação (`spreads.ts`)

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

## Como personalizar

- **Dados**: use a tela **Gerenciar**. Para trocar os dados de exemplo, edite `db/init.sql` e recrie o banco com `docker compose down -v && docker compose up`.
  Para esconder um item sem excluí-lo, desmarque **Publicado**.
- **Cores**: as variáveis `--color-*` em `web/src/index.css`, em `@theme` (tema
  claro) e `.theme-dark` (tema escuro). As cores das seções ficam em
  `web/src/catalog/tones.ts`.
- **Limites**: `LIMITS` em `shared/catalog.ts` vale para a API e para o formulário.
- **Outro tipo de conteúdo** (apresentação, revista, PDF convertido em imagens):
  mantenha `web/src/flipbook/` e troque só `renderPage`. Para slides, use
  `ratio={9 / 16}`.

## Testes

Em `web/` e em `api/`:

```bash
npm install
npm test
npm run typecheck
```

Os testes (Vitest) cobrem:

- **Interface**: espelhos, animação e tamanho das páginas, montagem do catálogo,
  validação do formulário e texto formatado.
- **API**: validação dos campos, limpeza do HTML e formato das respostas.

## Licença

[MIT](LICENSE)
