// Opções curtas do Livro Básico usadas direto na tela (alinhamento,
// tamanho, deslocamento e perícias da criação). O catálogo grande —
// raças, classes, origens, divindades, poderes, magias, condições e
// resumos — mora em dados/catalogo-regras.json e baixa sob demanda
// (ver catalogo.ts), fora do JavaScript inicial.

export const ALINHAMENTOS = [
  "Leal e Bondoso (LB)", "Neutro e Bondoso (NB)", "Caótico e Bondoso (CB)",
  "Leal e Neutro (LN)", "Neutro (N)", "Caótico e Neutro (CN)",
  "Leal e Maligno (LM)", "Neutro e Maligno (NM)", "Caótico e Maligno (CM)",
];

export const TAMANHOS = ["Minúsculo", "Pequeno", "Médio", "Grande", "Enorme", "Colossal"];

export const DESLOCAMENTOS = [
  "0 m", "1,5 m", "3 m", "4,5 m", "6 m", "7,5 m", "9 m", "10,5 m", "12 m", "15 m", "18 m",
  "9 m (pairando)", "9 m, voo 12 m", "9 m, natação 12 m", "6 m, escalada 6 m", "9 m, escalada 9 m",
];

export const PERICIAS: { nome: string; atributo: string }[] = [
  { nome: "Acrobacia", atributo: "DES" }, { nome: "Adestramento", atributo: "CAR" },
  { nome: "Atletismo", atributo: "FOR" }, { nome: "Atuação", atributo: "CAR" },
  { nome: "Cavalgar", atributo: "DES" }, { nome: "Conhecimento", atributo: "INT" },
  { nome: "Cura", atributo: "SAB" }, { nome: "Diplomacia", atributo: "CAR" },
  { nome: "Enganação", atributo: "CAR" }, { nome: "Fortitude", atributo: "CON" },
  { nome: "Furtividade", atributo: "DES" }, { nome: "Guerra", atributo: "INT" },
  { nome: "Iniciativa", atributo: "DES" }, { nome: "Intimidação", atributo: "CAR" },
  { nome: "Intuição", atributo: "SAB" }, { nome: "Investigação", atributo: "INT" },
  { nome: "Jogatina", atributo: "CAR" }, { nome: "Ladinagem", atributo: "DES" },
  { nome: "Luta", atributo: "FOR" }, { nome: "Misticismo", atributo: "INT" },
  { nome: "Nobreza", atributo: "INT" }, { nome: "Ofício", atributo: "INT" },
  { nome: "Percepção", atributo: "SAB" }, { nome: "Pilotagem", atributo: "DES" },
  { nome: "Pontaria", atributo: "DES" }, { nome: "Reflexos", atributo: "DES" },
  { nome: "Religião", atributo: "SAB" }, { nome: "Sobrevivência", atributo: "SAB" },
  { nome: "Vontade", atributo: "SAB" },
];
