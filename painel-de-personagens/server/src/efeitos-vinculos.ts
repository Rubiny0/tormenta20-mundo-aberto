// Vínculos entre efeitos e as coisas que os aplicam espontaneamente no
// jogo: habilidades, armas/itens, magias, armadilhas e situações/ambiente.
// Pedido do jogador: "Habilidades, armas, magias, armadilhas e situações
// podem aplicar efeitos — linka os efeitos às coisas aí".
//
// Cada vínculo diz QUAL efeito aquela fonte pode aplicar, com o gatilho
// (acerto, falha na resistência, entrar na área…), o teste de resistência/CD
// quando o livro define um, e a duração típica. Fontes e números vêm dos
// catálogos já embutidos no painel (efeitos-catalogo.ts, descrições de
// poderes/habilidades, itens do Livro Básico e lista de magias) — resumos
// mecânicos próprios, texto integral nos PDFs do jogador.
//
// Isto NÃO cria botão de ativar efeito: o vínculo é consulta/navegação
// (Wiki de Efeitos ↔ habilidade/arma/magia). Quem aplica continua sendo o
// jogo/o mestre, espontaneamente na história, com aplicarEfeito — de
// preferência nomeando a fonte em `fonte` (ex.: "Fogo alquímico",
// "Armadilha: laço", "Magia Sono").

import {
  efeitoDoCatalogo, efeitoPorNome, type EfeitoCatalogo,
} from "./efeitos-catalogo";

export type TipoFonteEfeito =
  | "habilidade" | "item" | "magia" | "armadilha" | "situacao";

export const ROTULO_FONTE_EFEITO: Record<TipoFonteEfeito, string> = {
  habilidade: "Habilidade",
  item: "Arma / item",
  magia: "Magia",
  armadilha: "Armadilha",
  situacao: "Situação / ambiente",
};

export const ORDEM_FONTES_EFEITO: TipoFonteEfeito[] = [
  "habilidade", "item", "magia", "armadilha", "situacao",
];

export interface VinculoEfeito {
  efeitoId: string;
  fonteTipo: TipoFonteEfeito;
  /** Nome da coisa que aplica (habilidade, arma/item, magia, armadilha…). */
  fonteNome: string;
  /** Como o efeito entra: acerto, falha na resistência, entrar na área… */
  gatilho: string;
  /** Teste de resistência/CD quando houver (sem inventar número). */
  resistencia?: string;
  /** Duração típica nesta fonte, quando difere do padrão do efeito. */
  duracao?: string;
}

const v = (
  efeitoId: string, fonteTipo: TipoFonteEfeito, fonteNome: string,
  gatilho: string, resistencia?: string, duracao?: string,
): VinculoEfeito => ({ efeitoId, fonteTipo, fonteNome, gatilho, resistencia, duracao });

// ---------------------------------------------------------------------------
// Magias: buffs/debuffs do catálogo nascem da magia de mesmo nome; as de
// condição abaixo seguem a lista de magias (escola, duração e resistência
// do catálogo de regras embutido).
// ---------------------------------------------------------------------------
const MAGIAS: VinculoEfeito[] = [
  // Buffs/debuffs de magia (efeito = a própria magia sustentada/na cena)
  v("bencao", "magia", "Bênção", "Lançar nos aliados", undefined, "Cena"),
  v("perdicao", "magia", "Perdição", "Lançar nos inimigos (anula Bênção)", "Nenhuma", "Cena"),
  v("arma-magica", "magia", "Arma Mágica", "Lançar na arma empunhada", undefined, "Cena"),
  v("armadura-arcana", "magia", "Armadura Arcana", "Lançar em si", undefined, "Cena"),
  v("escudo-da-fe", "magia", "Escudo da Fé", "Reação ao ser atacado", undefined, "1 turno"),
  v("fisico-divino-for", "magia", "Físico Divino", "Lançar escolhendo Força", undefined, "Cena"),
  v("fisico-divino-des", "magia", "Físico Divino", "Lançar escolhendo Destreza", undefined, "Cena"),
  v("fisico-divino-con", "magia", "Físico Divino", "Lançar escolhendo Constituição", undefined, "Cena"),
  v("mente-divina-int", "magia", "Mente Divina", "Lançar escolhendo Inteligência", undefined, "Cena"),
  v("mente-divina-sab", "magia", "Mente Divina", "Lançar escolhendo Sabedoria", undefined, "Cena"),
  v("mente-divina-car", "magia", "Mente Divina", "Lançar escolhendo Carisma", undefined, "Cena"),
  v("heroismo", "magia", "Heroísmo", "Lançar no aliado", undefined, "Cena"),
  v("imagem-espelhada", "magia", "Imagem Espelhada", "Lançar em si", undefined, "Cena"),
  v("invisibilidade", "magia", "Invisibilidade", "Lançar no alvo", undefined, "1 rodada (aprimorável)"),
  v("orientacao", "magia", "Orientação", "Lançar no aliado", undefined, "1 rodada"),
  v("pele-de-pedra", "magia", "Pele de Pedra", "Lançar em si", undefined, "Cena"),
  v("primor-atletico", "magia", "Primor Atlético", "Lançar no alvo", undefined, "Cena"),
  v("protecao-divina", "magia", "Proteção Divina", "Lançar no aliado", undefined, "Cena"),
  v("velocidade", "magia", "Velocidade", "Lançar no aliado", undefined, "Sustentada"),
  v("vestimenta-da-fe", "magia", "Vestimenta da Fé", "Lançar na armadura/vestuário", undefined, "1 dia"),
  v("vitalidade-fantasma", "magia", "Vitalidade Fantasma", "Lançar em si (PV temporários)", undefined, "Cena"),
  v("voo", "magia", "Voo", "Lançar no alvo", undefined, "Cena"),
  v("alterar-tamanho", "magia", "Alterar Tamanho", "Lançar para crescer", undefined, "1 dia"),
  v("aparencia-perfeita", "magia", "Aparência Perfeita", "Lançar em si", undefined, "Cena"),
  v("compreensao", "magia", "Compreensão", "Lançar no alvo", "Vontade anula (ouvir pensamentos)", "Cena"),
  v("detectar-ameacas", "magia", "Detectar Ameaças", "Lançar em si", undefined, "Cena, até descarregar"),
  v("dificultar-deteccao", "magia", "Dificultar Detecção", "Lançar no alvo", undefined, "1 dia"),
  v("libertacao", "magia", "Libertação", "Lançar no alvo", undefined, "Cena"),
  v("premonicao", "magia", "Premonição", "Lançar no alvo", undefined, "Cena"),
  v("queda-suave", "magia", "Queda Suave", "Lançar ao cair", undefined, "Até chegar ao solo"),
  v("santuario", "magia", "Santuário", "Lançar no alvo", "Vontade anula (quem ataca)", "Cena"),
  v("suporte-ambiental", "magia", "Suporte Ambiental", "Lançar no alvo", undefined, "1 dia"),
  v("manto-de-sombras", "magia", "Manto de Sombras", "Lançar em si", undefined, "Sustentada"),
  v("manto-do-cruzado-luz", "magia", "Manto do Cruzado", "Lançar escolhendo luz", undefined, "Sustentada"),
  v("manto-do-cruzado-trevas", "magia", "Manto do Cruzado", "Lançar escolhendo trevas", undefined, "Sustentada"),
  v("potencia-divina", "magia", "Potência Divina", "Lançar em si", undefined, "Sustentada"),
  v("invulnerabilidade", "magia", "Globo de Invulnerabilidade", "Lançar ao redor do grupo", undefined, "Sustentada"),
  v("rogar-maldicao-fraqueza", "magia", "Rogar Maldição", "Lançar escolhendo fraqueza", "Fortitude anula", "Sustentada"),
  v("debilitado", "magia", "Rogar Maldição", "Opção fraqueza da maldição", "Fortitude anula", "Sustentada"),
  v("lento", "magia", "Rogar Maldição", "Opção fraqueza da maldição", "Fortitude anula", "Sustentada"),
  v("cego", "magia", "Rogar Maldição", "Opção perda de sentido da maldição", "Fortitude anula", "Sustentada"),
  v("surdo", "magia", "Rogar Maldição", "Opção perda de sentido da maldição", "Fortitude anula", "Sustentada"),
  v("ferver-sangue", "magia", "Ferver Sangue", "Lançar no alvo (dano recorrente)", "Fortitude parcial", "Sustentada"),
  v("enjoado", "magia", "Ferver Sangue", "Falhar na Fortitude da magia", "Fortitude evita a condição", "1 rodada"),
  v("circulo-da-justica", "magia", "Círculo da Justiça", "Estar na área consagrada", "Vontade parcial (–5 em vez de –10)", "1 dia"),
  v("escuridao-leve-magia", "magia", "Escuridão", "Área da magia (sombras leves)", "Vontade anula (ver texto)", "Cena"),
  v("escuridao-total-magia", "magia", "Escuridão", "Aprimoramento de escuridão total", "Vontade anula (ver texto)", "Cena"),
  v("camuflagem-leve", "magia", "Escuridão", "Estar na área de sombras leves", undefined, "Cena"),
  v("camuflagem-total", "magia", "Escuridão", "Estar na área de escuridão total", undefined, "Cena"),
  v("consagrar-mortos-vivos", "magia", "Consagrar", "Morto-vivo na área consagrada", undefined, "1 dia"),
  v("teia", "magia", "Teia", "Estar/ficar preso na área de teias", "Reflexos anula", "Cena"),
  v("enredado", "magia", "Teia", "Falhar nos Reflexos na área", "Reflexos anula", "Cena (enquanto preso)"),
  v("area-escorregadia", "magia", "Área Escorregadia", "Mover-se na área escorregadia", "Reflexos (ver texto)", "Cena"),
  v("caido", "magia", "Área Escorregadia", "Escorregar ao se mover na área", "Reflexos evita cair", "Até levantar"),
  // Magias que impõem condições
  v("enfeiticado", "magia", "Enfeitiçar", "Lançar no alvo", "Vontade anula", "Cena"),
  v("abalado", "magia", "Amedrontar", "Falhar na Vontade da magia", "Vontade parcial", "Cena"),
  v("apavorado", "magia", "Amedrontar", "Falha grave / aprimoramento do medo", "Vontade parcial", "Cena"),
  v("fascinado", "magia", "Hipnotismo", "Falhar na Vontade da magia", "Vontade anula", "1d4 rodadas"),
  v("inconsciente", "magia", "Sono", "Falhar na Vontade da magia (dormir)", "Vontade parcial", "Cena"),
  v("paralisado", "magia", "Imobilizar", "Falhar na Vontade da magia", "Vontade parcial", "Cena"),
  v("enredado", "magia", "Amarras Etéreas", "Falhar nos Reflexos das amarras", "Reflexos anula", "Cena"),
  v("imovel", "magia", "Amarras Etéreas", "Preso pelas amarras mágicas", "Reflexos anula", "Cena"),
  v("enredado", "magia", "Controlar Plantas", "Plantas prendem quem está na área", "Reflexos anula", "Cena"),
  v("cego", "magia", "Leque Cromático", "Falhar na resistência das cores", "Vontade parcial", "Conforme a magia"),
  v("pasmo", "magia", "Leque Cromático", "Falhar na resistência das cores", "Vontade parcial", "Conforme a magia"),
  v("atordoado", "magia", "Explosão Caleidoscópica", "Falhar na Fortitude da explosão", "Fortitude parcial", "Conforme a magia"),
  v("confuso", "magia", "Sussurros Insanos", "Falhar na Vontade dos sussurros", "Vontade anula", "Cena"),
  v("frustrado", "magia", "Desespero Esmagador", "Falhar na Vontade da magia", "Vontade parcial", "Cena"),
  v("esmorecido", "magia", "Desespero Esmagador", "Falha grave no desespero", "Vontade parcial", "Cena"),
  v("fraco", "magia", "Raio do Enfraquecimento", "Ser atingido pelo raio", "Fortitude parcial", "Cena"),
  v("debilitado", "magia", "Raio do Enfraquecimento", "Falhar na Fortitude do raio", "Fortitude parcial", "Cena"),
  v("em-chamas", "magia", "Explosão de Chamas", "Falhar nos Reflexos e pegar fogo", "Reflexos reduz à metade", "Até apagar"),
  v("em-chamas", "magia", "Coluna de Chamas", "Falhar nos Reflexos e pegar fogo", "Reflexos reduz à metade", "Até apagar"),
  v("em-chamas", "magia", "Bola de Fogo", "Roupa/material inflamável pega fogo na explosão", "Reflexos reduz à metade", "Até apagar"),
  v("lento", "magia", "Dardo Gélido", "Falhar na Fortitude do frio", "Fortitude parcial", "Conforme a magia"),
  v("lento", "magia", "Raio Polar", "Falhar na Fortitude do frio extremo", "Fortitude parcial", "Conforme a magia"),
  v("envenenado", "magia", "Hálito Peçonhento", "Falhar na Fortitude da nuvem venenosa", "Fortitude parcial", "Conforme a magia"),
  v("envenenado", "magia", "Miasma Mefítico", "Falhar na Fortitude do miasma", "Fortitude (ver texto)", "Conforme a magia"),
  v("doente", "magia", "Poeira da Podridão", "Falhar na Fortitude da poeira", "Fortitude (ver texto)", "Conforme a doença"),
  v("petrificado", "magia", "Metamorfose", "Transformação em pedra/objeto (aprimoramento)", "Conforme a magia", "Cena"),
  v("surdo", "magia", "Silêncio", "Estar na área de silêncio (não ouve nem fala)", undefined, "Sustentada"),
  v("camuflagem-leve", "magia", "Névoa", "Estar dentro/atrás da névoa conjurada", undefined, "Cena"),
  v("camuflagem-leve", "magia", "Camuflagem Ilusória", "Lançar no alvo", undefined, "Cena"),
  v("desprevenido", "magia", "Invisibilidade", "Atacado por quem você não pode ver", undefined, "Enquanto invisível"),
];

// ---------------------------------------------------------------------------
// Habilidades/poderes (descrições já embutidas no painel). A detecção pela
// descrição cobre o resto da árvore; aqui ficam os vínculos curados com
// gatilho/resistência/duração explícitos.
// ---------------------------------------------------------------------------
const HABILIDADES: VinculoEfeito[] = [
  v("furia", "habilidade", "Fúria", "Entrar em fúria (2 PM)", undefined, "Cena (termina sem atacar/ser alvo)"),
  v("inspiracao", "habilidade", "Inspiração", "Bardo inspira aliados em alcance curto (2 PM)", undefined, "Cena"),
  v("marca-da-presa", "habilidade", "Marca da Presa", "Analisar e marcar a criatura (1 PM)", undefined, "Cena"),
  v("sangrando", "habilidade", "Corte Lacerante", "Acertar com arma de corte gastando 2 PM", undefined, "Até estabilizar/curar"),
  v("desprevenido", "habilidade", "Pancada Estonteante", "Acertar com arma de impacto gastando 2 PM", undefined, "1 rodada"),
  v("desprevenido", "habilidade", "Truque da Mão Lesta", "Trocar a arma de mão ao lado do inimigo", undefined, "Até o fim do turno"),
  v("enfeiticado", "habilidade", "Sedução Lasciva", "Vencer Enganação contra a Vontade do alvo (3 PM)", "Vontade do alvo (teste oposto)", "1 dia"),
  v("cego", "habilidade", "Explosão Fulgente", "Aprimoramento +1 PM em magia de fogo: alvo falha na resistência", "Resistência da magia", "1 rodada (depois ofuscado)"),
  v("ofuscado", "habilidade", "Explosão Fulgente", "Depois do turno cego pelo clarão", "Resistência da magia", "Conforme o aprimoramento"),
  v("enjoado", "habilidade", "Miasma Tóxico", "Aprimoramento +1 PM em magia de ácido: alvo falha na resistência", "Resistência da magia", "1 rodada"),
  v("enredado", "habilidade", "Prisão Gélida", "Aprimoramento +1 PM em magia de frio: alvo falha na resistência", "Resistência da magia", "1 rodada"),
  v("caido", "habilidade", "Trovão Retumbante", "Aprimoramento +1 PM em magia de eletricidade: alvo falha na resistência", "Resistência da magia", "Até levantar"),
  v("surdo", "habilidade", "Trovão Retumbante", "Aprimoramento +1 PM em magia de eletricidade: alvo falha na resistência", "Resistência da magia", "Conforme o aprimoramento"),
  v("sangrando", "habilidade", "Golpe do Predador", "Causar dano na presa marcada", undefined, "Até estabilizar/curar"),
  v("enjoado", "habilidade", "Combinação: Boca do Estômago", "Acertar gastando 1 PM", undefined, "Até o fim do próximo turno do alvo"),
  v("lento", "habilidade", "Combinação: Chute no Joelho", "Acertar gastando 1 PM", undefined, "Até o fim do próximo turno do alvo"),
  v("vulneravel", "habilidade", "Combinação: Quebra-Guarda", "Acertar gastando 1 PM", undefined, "Até o fim do próximo turno do alvo"),
  v("caido", "habilidade", "Combinação: Técnica de Sacrifício", "Agarrar e se jogar no chão com o oponente (2 PM)", undefined, "Até levantar"),
  v("agarrado", "habilidade", "Combinação: Técnica de Sacrifício", "Agarrar o oponente ao cair com ele (2 PM)", undefined, "Até escapar"),
  v("vulneravel", "habilidade", "Brado Sísmico", "Estar no alcance do brado", "Fortitude reduz", "Conforme o brado"),
  v("caido", "habilidade", "Brado Sísmico", "Estar no alcance do brado", "Fortitude reduz", "Até levantar"),
  v("desprevenido", "habilidade", "Brado Sísmico", "Já estar vulnerável ao ouvir o brado", "Fortitude reduz", "Conforme o brado"),
  v("vulneravel", "habilidade", "Acorde Místico", "Falhar contra a Atuação do bardo (alcance curto)", "Vontade (teste oposto)", "1 rodada"),
  v("desprevenido", "habilidade", "Acorde Poderoso", "Falhar contra a Atuação do bardo", "Vontade (teste oposto)", "1 rodada"),
  v("vulneravel", "habilidade", "Espada Encantada", "Golpe Elemental de ácido acerta", undefined, "Conforme o golpe"),
  v("ofuscado", "habilidade", "Espada Encantada", "Golpe Elemental de eletricidade acerta", undefined, "Conforme o golpe"),
  v("em-chamas", "habilidade", "Espada Encantada", "Golpe Elemental de fogo acerta", undefined, "Até apagar"),
  v("lento", "habilidade", "Espada Encantada", "Golpe Elemental de frio acerta", undefined, "Conforme o golpe"),
  v("enfeiticado", "habilidade", "Manipular", "Estar fascinado pelo bardo (1 PM)", "Vontade anula", "Cena"),
  v("fascinado", "habilidade", "Música: Balada Fascinante", "Falhar contra a Atuação do bardo", "Vontade (teste oposto)", "Enquanto concentrar"),
  v("abalado", "habilidade", "Música: Canção Assustadora", "Falhar contra a Atuação do bardo", "Vontade (teste oposto)", "Cena"),
  v("desprevenido", "habilidade", "Música: Sonata da Distração", "Falhar contra a Atuação do bardo", "Vontade (teste oposto)", "1 rodada"),
  v("desprevenido", "habilidade", "Bloqueio Desconcertante", "Errar corpo a corpo / ser aparado (1 PM do defensor)", undefined, "Contra o próximo ataque"),
  v("abalado", "habilidade", "Estampido Ensurdecedor", "Estar adjacente ao tiro de arma de fogo (1 PM)", "Fortitude reduz a duração", "Conforme o poder"),
  v("surdo", "habilidade", "Estampido Ensurdecedor", "Estar adjacente ao tiro de arma de fogo (1 PM)", "Fortitude reduz a duração", "Conforme o poder"),
  v("sangrando", "habilidade", "Estocada no Flanco", "Acertar corte/perfuração passando pelo inimigo (2 PM)", undefined, "Até estabilizar/curar"),
  v("apavorado", "habilidade", "Expulsar Mortos-Vivos", "Morto-vivo em alcance curto (3 PM, energia positiva)", undefined, "Conforme o poder"),
  v("desprevenido", "habilidade", "Investida Rasteira", "Fazer investida e ser acertado", "Reflexos evita", "Conforme o poder"),
  v("caido", "habilidade", "Investida Rasteira", "Fazer investida e ser acertado", "Reflexos evita", "Até levantar"),
  v("apavorado", "habilidade", "Senhor do Submundo", "Ficar adjacente a quem tem o poder (1×/cena por criatura)", undefined, "1 rodada"),
  v("desprevenido", "habilidade", "Senhor do Submundo", "Ficar adjacente a quem tem o poder (1×/cena por criatura)", undefined, "1 rodada"),
  v("enfeiticado", "habilidade", "Língua de Ouro", "Ouvir o discurso em área (ação padrão + 4 PM)", "Conforme Enfeitiçar", "Cena"),
  v("atordoado", "habilidade", "Julgamento Divino: Arrependimento", "Acertar o paladino/aliado estando marcado (2 PM)", "Vontade evita", "Próximo turno"),
  v("em-chamas", "habilidade", "Proeminência Solar", "Falhar na resistência de magia de fogo aprimorada (+1 PM)", "Resistência da magia", "Até apagar"),
  v("lento", "habilidade", "Proeminência Solar", "Falhar na resistência de magia de fogo aprimorada (+1 PM)", "Resistência da magia", "Conforme o aprimoramento"),
  v("enredado", "habilidade", "Constrição Atroz", "Estar em alcance curto das gavinhas (movimento + 1 PM)", "Reflexos evita", "Enquanto preso"),
  v("abalado", "habilidade", "Grito Aterrorizante", "Estar em alcance curto do grito", "Vontade evita", "Conforme o poder"),
  v("abalado", "habilidade", "Kiai Assustador", "Acertar com Grito de Kiai (+1 PM), oponentes em alcance curto", undefined, "1 rodada"),
  v("lento", "habilidade", "Golpe Congelante", "Ser acertado pelo Ataque Elemental", "Reflexos evita", "1 turno"),
  v("sangrando", "habilidade", "Golpe Cortante", "Ser acertado pelo Ataque Elemental", undefined, "Até estabilizar/curar"),
  v("cego", "habilidade", "Golpe Ofuscante", "Ser acertado pelo Ataque Elemental", "Reflexos evita", "1 rodada"),
  v("abalado", "habilidade", "Fúria do Aterrorizante", "Estar em alcance curto quando ele entra em fúria", "Vontade reduz para 1 rodada", "Cena"),
  v("atordoado", "habilidade", "Aura de Arrependimento", "Atacar dentro da aura (2 PM, 1×/cena por criatura)", "Vontade evita", "1 rodada"),
  v("abalado", "habilidade", "Aura de Medo", "Entrar na aura de medo de 9 m (2 PM)", "Vontade (CD Carisma); passar imuniza por 1 dia", "Cena"),
  v("ofuscado", "habilidade", "Fulgor Solar", "Atacar quem tem o poder (1 PM de reação)", undefined, "1 rodada"),
  v("desprevenido", "habilidade", "Cabeçada", "Ser alvo do ataque desarmado (2 PM, 1×/cena por alvo)", undefined, "Contra esse ataque"),
  v("atordoado", "habilidade", "Golpe Baixo", "Ser acertado desarmado (2 PM, 1×/cena)", "Fortitude (CD Força) evita", "1 rodada"),
  v("caido", "habilidade", "Rasteira", "Ser acertado desarmado (2 PM, até um tamanho maior)", undefined, "Até levantar"),
  v("envenenado", "habilidade", "Armadilha Alquímica", "Cair na armadilha preparada com preparado alquímico", "Conforme o preparado", "Conforme o preparado"),
];

// ---------------------------------------------------------------------------
// Armas e itens (itens do Livro Básico já embutidos): venenos de arma,
// fogo alquímico/óleo/flecha incendiária, rede, pratos e cosmético.
// ---------------------------------------------------------------------------
const ITENS: VinculoEfeito[] = [
  v("em-chamas", "item", "Fogo alquímico", "Frasco arremessado acerta em alcance curto", "Reflexos (CD Des) reduz à metade e evita as chamas", "Até apagar"),
  v("em-chamas", "item", "Óleo", "Óleo atirado + sofrer dano de fogo até o fim do próximo turno", undefined, "Até apagar"),
  v("em-chamas", "item", "Flecha de fogo", "Munição incendiária acerta e incendeia o alvo/material", "Reflexos conforme a cena", "Até apagar"),
  v("em-chamas", "item", "Tocha", "Golpe de tocha / contato com a chama incendeia material", undefined, "Até apagar"),
  v("enredado", "item", "Rede", "Arremesso de rede acerta (sem dano)", "Escapar: ação completa + Força/Acrobacia CD 20", "Enquanto preso na rede"),
  v("agarrado", "item", "Algemas", "Preso pelas algemas (mãos imobilizadas)", "Escapar conforme a cena", "Enquanto algemado"),
  v("imovel", "item", "Algemas", "Algemado a um ponto fixo", "Escapar conforme a cena", "Enquanto algemado"),
  // Venenos: o item aplica o veneno e deixa a vítima envenenada
  v("beladona", "item", "Beladona", "Ingerir o veneno", "Fortitude (CD +5); passar = lento", "3 rodadas"),
  v("paralisado", "item", "Beladona", "Falhar na Fortitude da beladona", "Fortitude (CD +5)", "3 rodadas"),
  v("lento", "item", "Beladona", "Passar na Fortitude da beladona", "Fortitude (CD +5)", "3 rodadas"),
  v("bruma-sonolenta", "item", "Bruma sonolenta", "Inalar a bruma", "Fortitude; passar = enjoado 1 rodada", "Cena"),
  v("inconsciente", "item", "Bruma sonolenta", "Falhar na Fortitude da bruma", "Fortitude evita", "Cena"),
  v("enjoado", "item", "Bruma sonolenta", "Passar na Fortitude da bruma", "Fortitude", "1 rodada"),
  v("cicuta", "item", "Cicuta", "Ingerir o veneno", "Fortitude; passar = 1d12 uma vez", "3 rodadas"),
  v("essencia-de-sombra", "item", "Essência de sombra", "Contato com o veneno (arma/armadilha)", "Fortitude; passar = fraco", "Cena"),
  v("debilitado", "item", "Essência de sombra", "Falhar na Fortitude da essência", "Fortitude evita", "Cena"),
  v("fraco", "item", "Essência de sombra", "Passar na Fortitude da essência", "Fortitude", "Cena"),
  v("nevoa-toxica", "item", "Névoa tóxica", "Inalar a névoa", "Fortitude; passar = 1d12 uma vez", "3 rodadas"),
  v("peconha-comum", "item", "Peçonha comum", "Arma envenenada acerta / contato", "Fortitude (CD do aplicador)", "Instantâneo"),
  v("peconha-concentrada", "item", "Peçonha concentrada", "Arma envenenada acerta / contato", "Fortitude; passar = 1d12 uma vez", "3 rodadas"),
  v("peconha-potente", "item", "Peçonha potente", "Arma envenenada acerta / contato", "Fortitude; passar = 2d12 uma vez", "3 rodadas"),
  v("po-de-lich", "item", "Pó de lich", "Ingerir o veneno", "Fortitude (CD +5); passar = 4d12 uma vez", "5 rodadas"),
  v("riso-de-nimb", "item", "Riso de Nimb", "Inalar o gás", "Fortitude; passar = lento 1 rodada", "Cena"),
  v("confuso", "item", "Riso de Nimb", "Falhar na Fortitude do gás", "Fortitude evita", "Cena"),
  v("lento", "item", "Riso de Nimb", "Passar na Fortitude do gás", "Fortitude", "1 rodada"),
  v("envenenado", "item", "Arma envenenada", "Golpe com veneno de contato aplicado acerta", "Fortitude (CD do aplicador)", "Conforme o veneno"),
  v("envenenado", "item", "Munição envenenada", "Flecha/virote/bala com veneno acerta", "Fortitude (CD do aplicador)", "Conforme o veneno"),
  // Buffs de item/alimentação
  v("cosmetico", "item", "Cosmético", "Aplicar perfume/maquiagem (ação completa)", undefined, "Cena"),
  v("macarrao-yuvalin", "item", "Macarrão de Yuvalin", "Comer o prato especial", undefined, "1 dia"),
  v("prato-aventureiro", "item", "Prato do aventureiro", "Comer o prato especial", undefined, "Próxima noite de sono"),
  v("sopa-de-peixe", "item", "Sopa de peixe", "Comer o prato especial", undefined, "Próxima noite de sono"),
  v("gorad-quente", "item", "Gorad quente", "Beber o prato especial", undefined, "1 dia"),
  v("batata-valkariana", "item", "Batata valkariana", "Comer o prato especial", undefined, "Até o fim do dia"),
  v("sobrecarregado", "item", "Mochila / carga pesada", "Carregar peso além da capacidade", undefined, "Enquanto sobrecarregado"),
];

// ---------------------------------------------------------------------------
// Armadilhas: as do caçador (descrições embutidas), símbolo mágico e os
// tipos clássicos de cena — sempre com o teste que o livro/cena define.
// ---------------------------------------------------------------------------
const ARMADILHAS: VinculoEfeito[] = [
  v("agarrado", "armadilha", "Armadilha: arataca", "Disparar a armadilha preparada (área de 3 m)", "Escapar: ação padrão + Força/Acrobacia (CD Sabedoria)", "Enquanto preso"),
  v("agarrado", "armadilha", "Armadilha: laço", "Disparar e falhar nos Reflexos", "Reflexos (CD Sabedoria); passar = caído", "Enquanto preso"),
  v("caido", "armadilha", "Armadilha: laço", "Disparar e passar nos Reflexos", "Reflexos (CD Sabedoria)", "Até levantar"),
  v("enredado", "armadilha", "Armadilha: rede", "Estar na área quando a rede cai", "Libertar-se: ação padrão + Força/Acrobacia CD 25", "Enquanto preso"),
  v("terreno-dificil", "armadilha", "Armadilha: rede", "Área coberta pela rede", undefined, "Enquanto a rede estiver lá"),
  v("simbolo-da-dor", "armadilha", "Símbolo da Dor", "Disparar/ler o símbolo mágico", "Fortitude CD 25 evita", "Cena"),
  v("caido", "armadilha", "Armadilha de fosso", "Cair no fosso escondido", "Reflexos conforme a armadilha", "Até levantar/sair"),
  v("sangrando", "armadilha", "Armadilha de estacas/espinhos", "Cair sobre estacas ou espinhos", "Reflexos conforme a armadilha", "Até estabilizar/curar"),
  v("envenenado", "armadilha", "Armadilha envenenada", "Dardo/lâmina com veneno acerta", "Fortitude (CD do veneno)", "Conforme o veneno"),
  v("em-chamas", "armadilha", "Armadilha incendiária", "Óleo/fogo alquímico da armadilha pega no alvo", "Reflexos conforme a armadilha", "Até apagar"),
  v("soterrado", "armadilha", "Armadilha de desabamento", "Teto/pedras desabam sobre a vítima", "Reflexos conforme a armadilha", "Até se soltar (Força CD 25)"),
  v("imovel", "armadilha", "Armadilha de desabamento", "Preso sob os escombros", undefined, "Até se soltar"),
  v("surpreendido", "armadilha", "Emboscada / armadilha disparada", "Ser pego sem perceber o perigo", "Percepção conforme a cena", "Rodada surpresa"),
  v("desprevenido", "armadilha", "Emboscada / armadilha disparada", "Atacado sem poder perceber o agressor", "Percepção conforme a cena", "Enquanto não percebe"),
];

// ---------------------------------------------------------------------------
// Situações de combate, manobras, ambiente e perigos: o que a cena impõe
// sem ninguém "ativar" — posição, clima, terreno, privação e exposição.
// ---------------------------------------------------------------------------
const SITUACOES: VinculoEfeito[] = [
  v("cobertura-leve", "situacao", "Cobertura (árvore, trincheira, esquina)", "Estar atrás da cobertura contra o atacante", undefined, "Enquanto na cobertura"),
  v("camuflagem-leve", "situacao", "Escuridão leve / neblina / folhagem", "Estar na área de visibilidade reduzida", undefined, "Enquanto na área"),
  v("camuflagem-total", "situacao", "Escuridão total / invisibilidade", "Não poder ser visto pelo atacante", undefined, "Enquanto não visto"),
  v("posicao-elevada", "situacao", "Posição elevada", "Atacar quem está abaixo", undefined, "Enquanto acima"),
  v("flanqueando", "situacao", "Flanqueando o alvo", "Aliado do outro lado do alvo, corpo a corpo", undefined, "Enquanto flanqueando"),
  v("desprevenido", "situacao", "Flanqueado / cercado", "Inimigos em lados opostos (vantagem do flanco)", undefined, "Enquanto cercado"),
  v("agarrado", "situacao", "Manobra: agarrar", "Perder o teste oposto da manobra", "Teste oposto de manobra", "Enquanto agarrado"),
  v("caido", "situacao", "Manobra: derrubar", "Perder o teste oposto da manobra", "Teste oposto de manobra", "Até levantar"),
  v("desprevenido", "situacao", "Surpresa / emboscada", "Não perceber os agressores no início do combate", "Percepção conforme a cena", "Rodada surpresa"),
  v("surpreendido", "situacao", "Surpresa / emboscada", "Não perceber os agressores no início do combate", "Percepção conforme a cena", "Rodada surpresa"),
  v("abalado", "situacao", "Intimidação / presença aterrorizante", "Ser intimidado ou encarar algo apavorante", "Vontade conforme a cena", "Cena"),
  v("apavorado", "situacao", "Intimidação / presença aterrorizante", "Medo intenso ou abalado de novo", "Vontade conforme a cena", "Cena"),
  v("sangrando", "situacao", "Ferimento grave / crítico", "Corte profundo, crítico ou dano contínuo na cena", "Constituição CD 15 no início do turno encerra", "Até estabilizar/curar"),
  v("em-chamas", "situacao", "Fogo na cena (incêndio, lava, óleo aceso)", "Roupa/corpo pega fogo", "Reflexos conforme a cena", "Até apagar (ação padrão ou água)"),
  v("inconsciente", "situacao", "PV a 0 ou menos", "Cair com os PV zerados/negativos", "Constituição para estabilizar", "Até curar/acordar"),
  v("indefeso", "situacao", "Inconsciente / paralisado / amarrado", "Estar inconsciente, paralisado ou preso sem poder se defender", undefined, "Enquanto indefeso"),
  v("alquebrado", "situacao", "Febre mental (progressão)", "Doença avançando: frustrado → esmorecido → alquebrado", "Fortitude CD 20 diária", "Dias (progressiva)"),
  v("exausto", "situacao", "Esforço extremo prolongado", "Marcha forçada, nadar/escalar sem parar", "Fortitude conforme a cena", "Até descansar"),
  v("fatigado", "situacao", "Esforço extremo / noite mal dormida", "Cansaço acumulado na exploração", "Fortitude conforme a cena", "Até descansar"),
  // Ambiente/perigos: a própria situação é a fonte do efeito de ambiente
  v("calor-extremo", "situacao", "Calor extremo (acima de 50°C)", "Exposição ao clima quente", "Fortitude diária CD 15 (+1/teste)", "Enquanto no clima"),
  v("frio-extremo", "situacao", "Frio extremo (abaixo de –10°C)", "Exposição ao clima frio", "Fortitude diária CD 15 (+1/teste)", "Enquanto no clima"),
  v("chuva", "situacao", "Chuva", "Estar sob a chuva", undefined, "Enquanto chover"),
  v("granizo", "situacao", "Granizo", "Estar sob o granizo", undefined, "Enquanto durar"),
  v("neve", "situacao", "Neve", "Estar sob a neve / chão nevado", undefined, "Enquanto durar"),
  v("tempestade", "situacao", "Tempestade", "Estar na tempestade", undefined, "Enquanto durar"),
  v("vento-forte", "situacao", "Vento forte", "Atirar voar sob vento forte", undefined, "Enquanto ventar"),
  v("vendaval", "situacao", "Vendaval", "Atirar voar sob vendaval", undefined, "Enquanto ventar"),
  v("neblina", "situacao", "Neblina", "Estar dentro da neblina", undefined, "Enquanto na neblina"),
  v("terreno-dificil", "situacao", "Terreno difícil (lama, escombros, neve)", "Mover-se pelo terreno", undefined, "Enquanto no terreno"),
  v("lodacal", "situacao", "Lodaçal", "Estar dentro do lodaçal", undefined, "Enquanto dentro"),
  v("vulneravel", "situacao", "Lodaçal", "Preso no lodo, sem firmeza para se defender", undefined, "Enquanto dentro"),
  v("escuridao-leve", "situacao", "Escuridão leve (penumbra)", "Estar na penumbra", undefined, "Enquanto na penumbra"),
  v("escuridao-total", "situacao", "Escuridão total (breu)", "Estar no breu sem luz", undefined, "Enquanto no breu"),
  v("cego", "situacao", "Escuridão total (breu)", "Não perceber no escuro e estar no breu", undefined, "Enquanto no breu"),
  v("fome-e-sede", "situacao", "Fome e sede", "Passar de um dia sem água/comida", "Fortitude diária CD 15 (+1/teste)", "Até comer e beber"),
  v("fatigado", "situacao", "Fome e sede", "Primeira falha no Fortitude diário da privação", "Fortitude diária CD 15 (+1/teste)", "Até comer e beber"),
  v("exausto", "situacao", "Fome e sede", "Falhar de novo já fatigado", "Fortitude diária CD 15 (+1/teste)", "Até comer e beber"),
  v("sem-dormir", "situacao", "Sem dormir", "Noites sem dormir", "Fortitude diária CD 15 (+1/teste)", "Até dormir"),
  v("fumaca-densa", "situacao", "Fumaça densa", "Respirar na fumaça", "Fortitude CD 10 (+1/teste) no início do turno", "Enquanto na fumaça"),
  v("sufocando", "situacao", "Sufocando / afogando", "Ficar sem ar além do fôlego", "Fortitude CD 15 (+1/teste) por rodada", "Até respirar"),
  v("acido-exposicao", "situacao", "Ácido (poça, frasco quebrado, criatura)", "Exposição/imersão em ácido", undefined, "Enquanto exposto"),
  v("lava-exposicao", "situacao", "Lava", "Contato/imersão em lava", undefined, "Enquanto em contato"),
  v("areia-movedica", "situacao", "Areia movediça", "Entrar na areia movediça", "Atletismo CD 25 (ação completa) para escapar", "Enquanto preso"),
  v("agarrado", "situacao", "Areia movediça", "Preso afundando na areia", "Atletismo CD 25 (ação completa) para escapar", "Enquanto preso"),
  v("soterrado", "situacao", "Avalanche / soterramento", "Ser soterrado por neve/terra/escombros", "Força CD 25 para se soltar", "Enquanto soterrado"),
  v("altitude", "situacao", "Altitude extrema", "Estar em altitude extrema", "Fortitude diária CD 15 (+1/teste)", "Até descer"),
  v("fatigado", "situacao", "Altitude extrema", "Falhar no Fortitude diário da altitude", "Fortitude diária CD 15 (+1/teste)", "Até descer"),
  v("area-de-tormenta", "situacao", "Área de Tormenta", "Entrar/permanecer na área de Tormenta", "Vontade CD 25 (+2/dia) contra piorar", "Enquanto na área"),
  v("frustrado", "situacao", "Área de Tormenta", "Entrar na área de Tormenta", undefined, "Enquanto na área"),
  // Doenças: exposição é a situação que aplica
  v("doente", "situacao", "Exposição a doença (contato/inalação)", "Contato com foco da doença e falhar na Fortitude", "Fortitude da doença (CD 15–25)", "Dias (teste diário)"),
  v("calafrio-diabolico", "situacao", "Contato com o calafrio diabólico", "Exposição e falha na Fortitude", "Fortitude CD 25", "Dias (progressiva)"),
  v("febre-do-riso", "situacao", "Inalar a febre do riso", "Exposição e falha na Fortitude", "Fortitude CD 20", "Dias (progressiva)"),
  v("febre-mental", "situacao", "Inalar a febre mental", "Exposição e falha na Fortitude", "Fortitude CD 20", "Dias (progressiva)"),
  v("infeccao-do-esgoto", "situacao", "Ferimento em lugar imundo / mordida", "Exposição e falha na Fortitude", "Fortitude CD 15", "Dias (progressiva)"),
  v("maldicao-pegajosa", "situacao", "Contato com a maldição pegajosa", "Exposição e falha na Fortitude", "Fortitude CD 20", "Dias (progressiva)"),
  v("molestia-demoniaca", "situacao", "Contato com a moléstia demoníaca", "Exposição e falha na Fortitude", "Fortitude CD 20", "Dias (progressiva)"),
  v("tremores", "situacao", "Contato com os tremores", "Exposição e falha na Fortitude", "Fortitude CD 15", "Dias"),
  v("variola", "situacao", "Inalar a varíola", "Exposição e falha na Fortitude", "Fortitude CD 20", "Dias (progressiva)"),
];

export const VINCULOS_EFEITOS: VinculoEfeito[] = [
  ...MAGIAS, ...HABILIDADES, ...ITENS, ...ARMADILHAS, ...SITUACOES,
];

/** Fontes ligadas a um efeito do catálogo (para a Wiki de Efeitos). */
export function vinculosDoEfeito(efeitoId: string): VinculoEfeito[] {
  return VINCULOS_EFEITOS.filter((vinculo) => vinculo.efeitoId === efeitoId)
    .sort((a, b) =>
      ORDEM_FONTES_EFEITO.indexOf(a.fonteTipo) - ORDEM_FONTES_EFEITO.indexOf(b.fonteTipo)
      || a.fonteNome.localeCompare(b.fonteNome, "pt-BR"));
}

function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** Nome comparável: sem parênteses nem sufixos de pacote ("Flechas (20)"). */
function nomeComparavel(s: string): string {
  return normalizar(s).replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

export interface EfeitoLigado {
  efeito: EfeitoCatalogo;
  gatilho: string;
  resistencia?: string;
  duracao?: string;
}

// Condições detectáveis na descrição de qualquer habilidade/arma/magia,
// com as flexões de gênero/número que as descrições usam ("fica caído",
// "criaturas enredadas", "deixa o alvo sangrando"…).
const CONDICOES_NA_DESCRICAO: { efeitoId: string; padrao: RegExp }[] = [
  { efeitoId: "abalado", padrao: /\babalad[oa]s?\b/ },
  { efeitoId: "agarrado", padrao: /\bagarrad[oa]s?\b/ },
  { efeitoId: "alquebrado", padrao: /\balquebrad[oa]s?\b/ },
  { efeitoId: "apavorado", padrao: /\bapavorad[oa]s?\b/ },
  { efeitoId: "atordoado", padrao: /\batordoad[oa]s?\b/ },
  { efeitoId: "caido", padrao: /\bcaid[oa]s?\b/ },
  { efeitoId: "cego", padrao: /\bceg[oa]s?\b/ },
  { efeitoId: "confuso", padrao: /\bconfus[oa]s?\b/ },
  { efeitoId: "debilitado", padrao: /\bdebilitad[oa]s?\b/ },
  { efeitoId: "desprevenido", padrao: /\bdesprevenid[oa]s?\b/ },
  { efeitoId: "em-chamas", padrao: /\bem chamas\b|\bpegando fogo\b/ },
  { efeitoId: "enfeiticado", padrao: /\benfeiticad[oa]s?\b/ },
  { efeitoId: "enjoado", padrao: /\benjoad[oa]s?\b/ },
  { efeitoId: "enredado", padrao: /\benredad[oa]s?\b/ },
  { efeitoId: "envenenado", padrao: /\benvenenad[oa]s?\b/ },
  { efeitoId: "esmorecido", padrao: /\besmorecid[oa]s?\b/ },
  { efeitoId: "exausto", padrao: /\bexaust[oa]s?\b/ },
  { efeitoId: "fascinado", padrao: /\bfascinad[oa]s?\b/ },
  { efeitoId: "fatigado", padrao: /\bfatigad[oa]s?\b/ },
  { efeitoId: "fraco", padrao: /\bfraca?s?\b(?=.*\b(condicao|fica|ficam|deixa|deixam)\b)|\bfic\w+ frac/ },
  { efeitoId: "frustrado", padrao: /\bfrustrad[oa]s?\b/ },
  { efeitoId: "imovel", padrao: /\bimove(?:l|is)\b/ },
  { efeitoId: "inconsciente", padrao: /\binconscientes?\b/ },
  { efeitoId: "indefeso", padrao: /\bindefes[oa]s?\b/ },
  { efeitoId: "lento", padrao: /\blent[oa]s?\b/ },
  { efeitoId: "ofuscado", padrao: /\bofuscad[oa]s?\b/ },
  { efeitoId: "paralisado", padrao: /\bparalisad[oa]s?\b/ },
  { efeitoId: "pasmo", padrao: /\bpasm[oa]s?\b/ },
  { efeitoId: "petrificado", padrao: /\bpetrificad[oa]s?\b/ },
  { efeitoId: "sangrando", padrao: /\bsangrando\b/ },
  { efeitoId: "sobrecarregado", padrao: /\bsobrecarregad[oa]s?\b/ },
  { efeitoId: "surdo", padrao: /\bsurd[oa]s?\b/ },
  { efeitoId: "surpreendido", padrao: /\bsurpreendid[oa]s?\b/ },
  { efeitoId: "vulneravel", padrao: /\bvulnerave(?:l|is)\b/ },
];

/**
 * Efeitos que uma habilidade/arma/item/magia pode aplicar: vínculos
 * curados pelo nome + efeito de mesmo nome (magia Bênção, item Peçonha
 * comum…) + condições citadas na descrição. É consulta: nada aqui ativa
 * efeito na ficha — quem aplica é o jogo/o mestre quando acontece.
 */
export function efeitosDaFonte(
  fonteTipo: TipoFonteEfeito, nome: string, descricao = "",
): EfeitoLigado[] {
  const ligados = new Map<string, EfeitoLigado>();
  const adicionar = (efeitoId: string, gatilho: string, resistencia?: string, duracao?: string) => {
    const efeito = efeitoDoCatalogo(efeitoId);
    if (efeito && !ligados.has(efeitoId)) {
      ligados.set(efeitoId, { efeito, gatilho, resistencia, duracao });
    }
  };

  const alvo = nomeComparavel(nome);
  for (const vinculo of VINCULOS_EFEITOS) {
    if (vinculo.fonteTipo !== fonteTipo) continue;
    const fonte = nomeComparavel(vinculo.fonteNome);
    if (fonte === alvo || alvo.startsWith(`${fonte} `) || fonte.startsWith(`${alvo} `)) {
      adicionar(vinculo.efeitoId, vinculo.gatilho, vinculo.resistencia, vinculo.duracao);
    }
  }

  // Magia/item com o nome do próprio efeito (Bênção, Peçonha comum,
  // Cosmético, pratos especiais, Fúria/Inspiração como habilidade…)
  const mesmoNome = efeitoPorNome(nome.replace(/\([^)]*\)/g, "").trim());
  if (mesmoNome) {
    adicionar(mesmoNome.id,
      fonteTipo === "magia" ? "Lançar a magia"
        : fonteTipo === "item" ? "Usar/aplicar o item"
          : "Usar a habilidade");
  }

  // Arma/munição com veneno ou fogo no nome, mesmo fora do catálogo curado
  const nomeNorm = normalizar(nome);
  if (fonteTipo === "item" && /\b(veneno|envenenad)/.test(nomeNorm)) {
    adicionar("envenenado", "Golpe com a arma/munição envenenada acerta",
      "Fortitude (CD do aplicador)", "Conforme o veneno");
  }
  if (fonteTipo === "item" && /(flecha|virote|municao|oleo|incendiari|fogo)/.test(nomeNorm)
    && /(fogo|incendiari|oleo)/.test(nomeNorm)) {
    adicionar("em-chamas", "Acerto/contato incendeia o alvo ou material",
      "Reflexos conforme a cena", "Até apagar");
  }

  const texto = normalizar(`${nome} ${descricao}`);
  for (const { efeitoId, padrao } of CONDICOES_NA_DESCRICAO) {
    if (padrao.test(texto)) {
      adicionar(efeitoId,
        fonteTipo === "magia" ? "Conforme a descrição da magia"
          : fonteTipo === "item" ? "Conforme a descrição do item"
            : fonteTipo === "armadilha" ? "Disparar a armadilha"
              : "Conforme a descrição da habilidade");
    }
  }

  return [...ligados.values()].sort((a, b) =>
    a.efeito.nome.localeCompare(b.efeito.nome, "pt-BR"));
}
