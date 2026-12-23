# Instalar o Mapa Interativo de Arton no seu Muse

Este pacote contém o **código-fonte completo** do espaço **Mapa Interativo de
Arton** (TypeScript): cliente React, ações do servidor, schema, migrations do
banco, imagem do mapa, ícones e o Prompt do Mestre embutido.

Ele foi exportado **sem nenhum dado de campanha**: não há banco de dados
(`app.db`), posição do personagem, alfinetes, lugares descobertos, notas nem
progresso de ninguém. Também não há PDFs de livros, senhas ou tokens. Ao
instalar, o mapa nasce vazio, pronto para a sua campanha.

## Como instalar (o caminho que funciona)

Não existe um botão de "importar `.zip`" de espaços no Muse: quem cria o
espaço é o próprio Muse da sua conta. A instalação é pedir para ele recriar o
espaço a partir deste código, sem redesenhar nada.

1. Baixe esta pasta (`mapa-de-arton/`) do repositório — ou baixe o repositório
   inteiro e use só esta pasta.
2. Abra um chat no **seu** Muse e anexe a pasta (ou um `.zip` dela). Se o seu
   Muse tiver acesso ao GitHub conectado, você também pode passar o link do
   repositório e indicar a pasta `mapa-de-arton/`.
3. Cole o pedido abaixo, sem mudar nada:

```text
Crie um espaço (web artifact TypeScript) chamado "Mapa Interativo de Arton"
usando EXATAMENTE o código-fonte da pasta mapa-de-arton que anexei — não
redesenhe, não resuma e não troque arquivos por versões suas.

- Copie client/, server/, drizzle/, space.json, package.json,
  tsconfig.base.json e bunfig.toml por cima do espaço novo, mantendo a
  estrutura de pastas e todos os assets (client/src/assets/, icon.webp).
- Se o scaffold da sua conta usar uma versão mais nova do @hatch/space-sdk ou
  um platformVersion diferente no space.json, mantenha os da sua conta e
  ajuste só o mínimo para compilar; todo o resto fica idêntico.
- Aplique as migrations de drizzle/ na ordem (0001, 0002, 0003) num banco
  novo e vazio. NÃO importe nenhum app.db: o mapa tem que nascer sem
  personagem, sem posição, sem alfinetes e sem lugares descobertos.
- Confira ao final: abas Mapa, Lugares, Mural (38 cartazes), Missões, Rota e
  Prompt; mapa com arrastar/pinça e marcações que se agrupam de longe e se
  separam com zoom; tocar num lugar abre a ficha dele.
```

4. Quando o espaço abrir, ele estará vazio de propósito: crie seu personagem
   no campo "Personagem", marque onde ele está e jogue. O Mural já vem com os
   38 cartazes e a aba Prompt traz o Prompt do Mestre para copiar.

## O que tem neste pacote

| Arquivo/pasta | O que é |
| --- | --- |
| `space.json` | Metadados do espaço (nome, descrição, slug, runtime TypeScript). |
| `package.json`, `bunfig.toml`, `tsconfig.base.json` | Dependências e configuração de build/tipos. O `@hatch/space-sdk` é fornecido pelo Muse de cada conta — por isso não há `node_modules` nem lockfile aqui. |
| `client/index.html`, `client/build.mjs`, `client/tsconfig.json` | Entrada e build do cliente. |
| `client/src/App.tsx` | A interface inteira: mapa com pan/zoom e marcações estilo GPS, lugares, Mural de Missões, missões, planejador de rota e aba do Prompt. |
| `client/src/data.ts` | Os 33 lugares clicáveis de Arton (reinos, cidades, regiões) com coordenadas sobre o mapa e a escala de distância. |
| `client/src/missions.ts` | Os 38 cartazes do Mural (só o que o contratante anunciaria; sem antagonista oculto nem reviravolta). |
| `client/src/prompt.ts` | O Prompt do Mestre embutido na aba Prompt. |
| `client/src/sprites.ts` + `client/src/assets/icons/` | Ícones pixel-art da interface (74 recortes). |
| `client/src/assets/mapa-arton.jpg` | A imagem de fundo do mapa. |
| `client/src/theme.css`, `main.tsx`, `api.ts`, `globals.d.ts` | Tema visual, entrada do React e cliente tipado das ações. |
| `server/src/actions.ts` | Ações do servidor: `getState`, `setCharacter`, `setPosition`, `setMark`, `clearMark`, `addPin`, `updatePin`, `deletePin`, `addCustomPlace`, `deleteCustomPlace`. |
| `server/src/schema.ts` | Tabelas: `player_state`, `place_marks`, `pins`, `custom_places`. |
| `drizzle/0001…0003` + `drizzle/meta/_journal.json` | Migrations que criam as tabelas num banco novo. A `0001` é a do scaffold inicial e a `0002` a substitui pelas tabelas do mapa — aplique as três na ordem. |
| `icon.webp` | Ícone do espaço. |

## O que NÃO está aqui (de propósito)

- **Banco de dados e progresso**: nenhum `app.db`. Posição, alfinetes, lugares
  descobertos e notas são de cada campanha e nascem vazios.
- **Builds e auditorias**: sem `dist/`, `.space-build*/`, `audits/` ou
  `node_modules` — o Muse de cada conta gera os seus.
- **Livros**: nenhum PDF. O mapa de fundo e os dados de lugares/cartazes são
  resumos e recortes feitos para a mesa do autor a partir de material que ele
  possui; se você for republicar este pacote, confira os direitos do material
  de Tormenta e das folhas de sprites antes — e troque
  `client/src/assets/mapa-arton.jpg` se precisar de uma imagem própria.

## Dependências (referência)

React 19, TanStack Query 5, Drizzle ORM 0.45, Zod 4, Tailwind CSS 4 e o
`@hatch/space-sdk` da plataforma Muse (versões exatas em `package.json`).
Não tente rodar `npm install` fora do Muse: o SDK do espaço só existe dentro
da plataforma, e é o builder dela que instala e compila tudo.
