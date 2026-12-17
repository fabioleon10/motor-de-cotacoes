export const ETAPAS = [
  { id: "novo_lead", nome: "Novo lead", cor: "cinza" },
  { id: "cotacao", nome: "Cotação", cor: "azul" },
  { id: "em_negociacao", nome: "Em negociação", cor: "ambar" },
  { id: "venda", nome: "Venda", cor: "verde" },
  { id: "perdida", nome: "Perdida", cor: "vermelho" },
] as const;

export type Etapa = (typeof ETAPAS)[number]["id"];

export const nomeEtapa = (id: string) => ETAPAS.find((e) => e.id === id)?.nome ?? id;
export const corEtapa = (id: string) => ETAPAS.find((e) => e.id === id)?.cor ?? "cinza";

export const TIPOS_VEICULO = [
  { id: "carro", nome: "Carro / utilitário" },
  { id: "moto", nome: "Moto" },
  { id: "caminhao", nome: "Caminhão" },
] as const;

export const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB",
  "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
];

export const NOME_UF: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AM: "Amazonas", AP: "Amapá", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal",
  ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MG: "Minas Gerais", MS: "Mato Grosso do Sul",
  MT: "Mato Grosso", PA: "Pará", PB: "Paraíba", PE: "Pernambuco", PI: "Piauí", PR: "Paraná",
  RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RO: "Rondônia", RR: "Roraima", RS: "Rio Grande do Sul",
  SC: "Santa Catarina", SE: "Sergipe", SP: "São Paulo", TO: "Tocantins",
};

export const MOTIVOS_PERDA = [
  "Preço alto",
  "Fechou com concorrente",
  "Veículo fora da tabela",
  "Desistiu da proteção",
  "Sem retorno do cliente",
  "Outro",
];

/** "11999990000" -> "(11) 99999-0000" */
export function formatarCelular(v: string | null | undefined): string {
  const d = (v ?? "").replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return v ?? "";
}

/** Link do WhatsApp com DDI 55. */
export function linkWhatsApp(celular: string | null | undefined, texto?: string): string {
  let d = (celular ?? "").replace(/\D/g, "");
  if (d && !d.startsWith("55")) d = "55" + d;
  const q = texto ? `?text=${encodeURIComponent(texto)}` : "";
  return `https://wa.me/${d}${q}`;
}

export function formatarPlaca(v: string | null | undefined): string {
  const p = (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return p.length === 7 ? `${p.slice(0, 3)}-${p.slice(3)}` : p;
}

export function numeroProposta(n: number | string): string {
  return String(n).padStart(6, "0");
}

/** "R$ 77.829,00" | "77829" | "77.829,50" -> centavos */
export function reaisParaCentavos(texto: string): number | null {
  const limpo = texto.replace(/[^\d,.]/g, "");
  if (!limpo) return null;
  let normal = limpo;
  if (limpo.includes(",")) normal = limpo.replace(/\./g, "").replace(",", ".");
  else if (/\.\d{3}($|\.)/.test(limpo)) normal = limpo.replace(/\./g, "");
  const n = Number(normal);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function centavosParaTexto(c: number | null | undefined): string {
  if (c == null) return "";
  const reais = Math.floor(c / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${reais},${String(c % 100).padStart(2, "0")}`;
}

export function hojeISO(): string {
  // data no fuso de Brasília
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function formatarDataHora(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
