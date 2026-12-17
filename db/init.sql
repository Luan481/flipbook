-- Runs once, the first time the Postgres volume is created.
-- Every name, code and price below is fictional demo data.

CREATE TABLE catalog_sections (
  key        TEXT PRIMARY KEY,
  label      TEXT NOT NULL,
  summary    TEXT NOT NULL DEFAULT '',
  position   INTEGER NOT NULL
);

CREATE TABLE catalog_items (
  id          BIGSERIAL PRIMARY KEY,
  section     TEXT NOT NULL REFERENCES catalog_sections (key) ON DELETE CASCADE,
  position    INTEGER NOT NULL DEFAULT 0,
  name        TEXT NOT NULL,
  code        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  specs       JSONB NOT NULL DEFAULT '[]'::jsonb,
  price       NUMERIC(12, 2),
  published   BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_catalog_items_section ON catalog_items (section, position);

INSERT INTO catalog_sections (key, label, summary, position) VALUES
  ('iluminacao', 'Iluminação', 'Luminárias de mesa, de chão e pendentes.', 1),
  ('mobiliario', 'Mobiliário', 'Cadeiras, mesas e estantes para casa e escritório.', 2),
  ('decoracao',  'Decoração',  'Vasos, quadros e objetos para dar personalidade ao ambiente.', 3);

INSERT INTO catalog_items (section, position, name, code, description, specs, price) VALUES
  ('iluminacao', 1, 'Luminária Aurora', 'ILU-101',
   'Luminária de mesa com braço articulado e luz quente regulável.',
   '["Altura: 45 cm", "Lâmpada LED 9 W inclusa", "Dimmer de toque com 3 níveis", "Acabamento em aço escovado"]', 289.90),
  ('iluminacao', 2, 'Pendente Órbita', 'ILU-204',
   'Pendente esférico de vidro jateado para salas de jantar.',
   '["Diâmetro: 30 cm", "Cabo ajustável até 1,5 m", "Soquete E27", "Vidro jateado"]', 459.00),
  ('iluminacao', 3, 'Coluna Farol', 'ILU-310',
   'Luminária de chão com cúpula de linho e base de madeira maciça.',
   '["Altura: 160 cm", "Cúpula de linho cru", "Base de carvalho", "Interruptor de pé"]', 649.50),
  ('iluminacao', 4, 'Arandela Duna', 'ILU-412',
   'Arandela de parede com facho para cima e para baixo.',
   '["Largura: 12 cm", "LED integrado 2 × 5 W", "Uso interno", "Cor: areia"]', 199.90),

  ('mobiliario', 1, 'Cadeira Atlas', 'MOB-120',
   'Cadeira de escritório ergonômica com apoio lombar ajustável.',
   '["Encosto em tela respirável", "Braços 3D", "Pistão classe 4", "Suporta até 120 kg"]', 1290.00),
  ('mobiliario', 2, 'Mesa Horizonte', 'MOB-215',
   'Mesa de trabalho com regulagem elétrica de altura.',
   '["Tampo: 140 × 70 cm", "Altura: 72 a 118 cm", "Motor duplo silencioso", "3 memórias de altura"]', 2790.00),
  ('mobiliario', 3, 'Estante Prisma', 'MOB-330',
   'Estante modular de cinco nichos em MDF e metal.',
   '["Altura: 180 cm", "Prateleiras removíveis", "Carga por nicho: 15 kg", "Montagem sem ferramentas"]', 899.00),
  ('mobiliario', 4, 'Banqueta Nó', 'MOB-418',
   'Banqueta alta de madeira com apoio para os pés.',
   '["Altura do assento: 75 cm", "Madeira de reflorestamento", "Verniz fosco", "Empilhável"]', 349.90),

  ('decoracao', 1, 'Vaso Maré', 'DEC-105',
   'Vaso de cerâmica feito à mão, com esmalte azul reativo.',
   '["Altura: 28 cm", "Cerâmica de alta temperatura", "Peça única: as cores variam", "Impermeável"]', 179.00),
  ('decoracao', 2, 'Quadro Relevo', 'DEC-220',
   'Quadro em papel texturizado com moldura de madeira natural.',
   '["Tamanho: 50 × 70 cm", "Moldura de pinus", "Vidro antirreflexo", "Pronto para pendurar"]', 389.00),
  ('decoracao', 3, 'Espelho Eclipse', 'DEC-312',
   'Espelho redondo com borda de couro e alça para pendurar.',
   '["Diâmetro: 60 cm", "Alça de couro legítimo", "Espelho bisotado 4 mm"]', 529.90),
  ('decoracao', 4, 'Manta Trama', 'DEC-407',
   'Manta de algodão com franjas, tecida em tear manual.',
   '["Tamanho: 130 × 170 cm", "100% algodão", "Lavável em máquina", "Cor: terracota"]', 219.00);
