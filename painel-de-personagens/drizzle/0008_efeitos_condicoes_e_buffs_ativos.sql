CREATE TABLE character_effects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL,
  catalogo_id TEXT NOT NULL DEFAULT '',
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL DEFAULT 'buff',
  fonte TEXT NOT NULL DEFAULT '',
  descricao TEXT NOT NULL DEFAULT '',
  modificadores TEXT NOT NULL DEFAULT '{}',
  duracao_tipo TEXT NOT NULL DEFAULT 'cena',
  duracao_restante INTEGER,
  duracao_total INTEGER,
  pv_temporarios INTEGER NOT NULL DEFAULT 0,
  dano_recorrente TEXT NOT NULL DEFAULT '',
  encerramento TEXT NOT NULL DEFAULT '',
  notas TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
-- Importa as condições que já estavam no texto livre da ficha como efeitos
-- ativos (uma linha por condição separada por vírgula), sem apagar o texto:
-- ele continua sincronizado a partir daqui. Nome conhecido do livro ganha o
-- catalogo_id correspondente; nome livre entra como condição personalizada.
WITH RECURSIVE partes(character_id, resto, nome) AS (
  SELECT id, condicoes || ',', '' FROM characters WHERE trim(condicoes) <> ''
  UNION ALL
  SELECT character_id,
         substr(resto, instr(resto, ',') + 1),
         trim(substr(resto, 1, instr(resto, ',') - 1))
  FROM partes WHERE resto <> ''
)
INSERT INTO character_effects (
  character_id, catalogo_id, nome, categoria, fonte, duracao_tipo,
  created_at, updated_at
)
SELECT
  character_id,
  CASE nome
    WHEN 'Abalado' THEN 'abalado' WHEN 'Agarrado' THEN 'agarrado'
    WHEN 'Alquebrado' THEN 'alquebrado' WHEN 'Apavorado' THEN 'apavorado'
    WHEN 'Atordoado' THEN 'atordoado' WHEN 'Caído' THEN 'caido'
    WHEN 'Cego' THEN 'cego' WHEN 'Confuso' THEN 'confuso'
    WHEN 'Debilitado' THEN 'debilitado' WHEN 'Desprevenido' THEN 'desprevenido'
    WHEN 'Doente' THEN 'doente' WHEN 'Em Chamas' THEN 'em-chamas'
    WHEN 'Enfeitiçado' THEN 'enfeiticado' WHEN 'Enjoado' THEN 'enjoado'
    WHEN 'Enredado' THEN 'enredado' WHEN 'Envenenado' THEN 'envenenado'
    WHEN 'Esmorecido' THEN 'esmorecido' WHEN 'Exausto' THEN 'exausto'
    WHEN 'Fascinado' THEN 'fascinado' WHEN 'Fatigado' THEN 'fatigado'
    WHEN 'Fraco' THEN 'fraco' WHEN 'Frustrado' THEN 'frustrado'
    WHEN 'Imóvel' THEN 'imovel' WHEN 'Inconsciente' THEN 'inconsciente'
    WHEN 'Indefeso' THEN 'indefeso' WHEN 'Lento' THEN 'lento'
    WHEN 'Ofuscado' THEN 'ofuscado' WHEN 'Paralisado' THEN 'paralisado'
    WHEN 'Pasmo' THEN 'pasmo' WHEN 'Petrificado' THEN 'petrificado'
    WHEN 'Sangrando' THEN 'sangrando' WHEN 'Sobrecarregado' THEN 'sobrecarregado'
    WHEN 'Surdo' THEN 'surdo' WHEN 'Surpreendido' THEN 'surpreendido'
    WHEN 'Vulnerável' THEN 'vulneravel'
    ELSE ''
  END,
  nome,
  'condicao',
  'Registrado na ficha',
  'cena',
  CAST(strftime('%s', 'now') AS INTEGER) * 1000,
  CAST(strftime('%s', 'now') AS INTEGER) * 1000
FROM partes
WHERE nome <> '';
