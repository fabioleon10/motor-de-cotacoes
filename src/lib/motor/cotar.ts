// Motor de cotações: implementa as regras R1–R26 do playbook.md.
// Função pura: recebe os dados (tabelas) e a entrada, devolve o resultado.
// Não faz I/O — quem chama carrega os dados do banco e grava o retrato.

import type {
  AdicionalOferecido,
  Categoria,
  CodigoErro,
  Dados,
  EntradaCotacao,
  Faixa,
  MarcaNaLista,
  MotivoForaDaTabela,
  PlanoCotado,
  ResultadoCotacao,
  ResultadoErro,
  ResultadoForaDaTabela,
  Tabela,
} from "./tipos";
import { dataValida, dividirArredondando, formatarBRL, normalizar, somarDias } from "./util";

export const CUPONS_VALIDOS = [5, 10, 15] as const;
export const VALIDADE_PROPOSTA_DIAS = 7;

export const MENSAGENS_ERRO: Record<CodigoErro, string> = {
  entrada_invalida: "Dados da cotação inválidos",
  base_inexistente: "Base não encontrada",
  uf_obrigatoria: "Escolha o estado de circulação",
  uf_sem_regional: "Estado não atendido por nenhuma regional",
  regional_fora_da_base: "A sua base não atende a regional desse estado",
  sem_tabela_vigente: "Não há tabela de preços vigente nessa data para a regional",
  sem_plano_na_faixa: "Nenhum plano tem preço nessa faixa de valor",
  plano_indisponivel: "O plano escolhido não está disponível para esse veículo",
  adicionais_conflitantes: "Há adicionais que não podem ser contratados juntos",
};

export const MENSAGENS_FORA: Record<MotivoForaDaTabela, string> = {
  nao_coberto: "Sem plano disponível para esse veículo",
  ano_nao_coberto: "Ano do veículo não coberto",
  sem_faixa: "Categoria do veículo sem faixa de preço na tabela",
  acima_do_teto: "Valor FIPE acima do teto da tabela",
};

function erro(codigo: CodigoErro, detalhe?: string): ResultadoErro {
  return {
    status: "erro",
    codigo,
    mensagem: detalhe ? `${MENSAGENS_ERRO[codigo]}: ${detalhe}` : MENSAGENS_ERRO[codigo],
  };
}

function fora(
  regional: string,
  tabela: string,
  categoria: string | null,
  motivo: MotivoForaDaTabela,
  extra: { teto_centavos?: number; cobre_desde?: number } = {},
): ResultadoForaDaTabela {
  let mensagem = MENSAGENS_FORA[motivo];
  if (motivo === "acima_do_teto" && extra.teto_centavos != null)
    mensagem += ` (teto de ${formatarBRL(extra.teto_centavos)})`;
  if (motivo === "ano_nao_coberto" && extra.cobre_desde != null)
    mensagem += ` (cobre a partir de ${extra.cobre_desde})`;
  return {
    status: "fora_da_tabela",
    regional,
    tabela,
    categoria,
    motivo,
    mensagem,
    teto_centavos: extra.teto_centavos ?? null,
    cobre_desde: extra.cobre_desde ?? null,
  };
}

const ehInteiroNaoNegativo = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;

function validarEntrada(e: EntradaCotacao): string | null {
  if (!e || typeof e !== "object") return "entrada ausente";
  if (typeof e.data !== "string" || !dataValida(e.data)) return "data inválida";
  if (typeof e.base !== "string" || !e.base) return "base ausente";
  if (!["carro", "moto", "caminhao"].includes(e.tipo)) return "tipo de veículo inválido";
  if (typeof e.marca !== "string" || !e.marca.trim()) return "marca ausente";
  if (typeof e.modelo !== "string" || !e.modelo.trim()) return "modelo ausente";
  if (!ehInteiroNaoNegativo(e.valor_fipe_centavos)) return "valor FIPE inválido";
  if (e.ano_modelo != null && (!Number.isInteger(e.ano_modelo) || e.ano_modelo < 1900))
    return "ano do modelo inválido";
  if (e.cupom_pct != null && e.cupom_pct !== 0 && !(CUPONS_VALIDOS as readonly number[]).includes(e.cupom_pct))
    return "cupom deve ser 5, 10 ou 15%";
  if (e.adesoes != null) {
    if (typeof e.adesoes !== "object") return "adesões inválidas";
    for (const v of Object.values(e.adesoes))
      if (v != null && !ehInteiroNaoNegativo(v)) return "adesão combinada deve ser um valor de zero pra cima";
  }
  if (e.adicionais != null) {
    if (typeof e.adicionais !== "object") return "adicionais inválidos";
    for (const v of Object.values(e.adicionais)) if (v != null && !Array.isArray(v)) return "adicionais inválidos";
  }
  return null;
}

/** R4: tabela vigente da regional na data (pontas inclusivas; vigente_de mais recente vence). */
export function tabelaVigente(dados: Dados, regional: string, data: string): Tabela | null {
  const candidatas = dados.tabelas.filter(
    (t) => t.regional === regional && t.vigente_de <= data && (!t.vigente_ate || data <= t.vigente_ate),
  );
  candidatas.sort((a, b) => (a.vigente_de < b.vigente_de ? 1 : a.vigente_de > b.vigente_de ? -1 : 0));
  return candidatas[0] ?? null;
}

interface Encontrado {
  categoria: Categoria;
  marca: MarcaNaLista;
  tipo: "versao" | "familia";
  tamanho: number;
}

/** R5–R8: descobre a categoria pela lista de veículos da tabela. */
export function encontrarCategoria(
  dados: Dados,
  tabela: Tabela,
  tipo: EntradaCotacao["tipo"],
  marca: string,
  modelo: string,
): { categoria: Categoria; marca: MarcaNaLista | null } | null {
  const categorias = dados.categorias.filter((c) => c.tipo_veiculo === tipo);
  const lista = dados.listas_de_veiculos[tabela.lista_de_veiculos] ?? {};

  // R5: caminhão vai direto pra categoria, sem consultar lista
  // (regra geral: tipo com uma categoria só e sem lista pra ela).
  if (categorias.length === 1 && !lista[categorias[0].id]) {
    return { categoria: categorias[0], marca: null };
  }

  const marcaN = normalizar(marca);
  const modeloN = normalizar(modelo);
  const achados: Encontrado[] = [];

  for (const cat of categorias) {
    for (const m of lista[cat.id] ?? []) {
      if (normalizar(m.marca) !== marcaN) continue;
      if (m.versoes.some((v) => normalizar(v) === modeloN)) {
        achados.push({ categoria: cat, marca: m, tipo: "versao", tamanho: Infinity });
        continue;
      }
      let maior = -1;
      for (const f of m.familias) {
        const fN = normalizar(f);
        if (fN && modeloN.startsWith(fN) && fN.length > maior) maior = fN.length;
      }
      if (maior > 0) achados.push({ categoria: cat, marca: m, tipo: "familia", tamanho: maior });
    }
  }
  if (!achados.length) return null;

  achados.sort((a, b) => {
    // 1. versão vence família; 2. família mais longa; 3. menor desempate
    if (a.tipo !== b.tipo) return a.tipo === "versao" ? -1 : 1;
    if (a.tamanho !== b.tamanho) return b.tamanho - a.tamanho;
    return a.categoria.desempate - b.categoria.desempate;
  });
  return { categoria: achados[0].categoria, marca: achados[0].marca };
}

export function cotar(dados: Dados, entrada: EntradaCotacao): ResultadoCotacao {
  const invalida = validarEntrada(entrada);
  if (invalida) return erro("entrada_invalida", invalida);

  // R3: base
  const base = dados.bases.find((b) => b.id === entrada.base);
  if (!base) return erro("base_inexistente");

  // R1/R2: regional pelo estado de circulação
  let regionalId: string;
  const uf = (entrada.uf ?? "").trim().toUpperCase();
  if (uf) {
    const reg = dados.regionais.find((r) => r.ufs.some((u) => u.toUpperCase() === uf));
    if (!reg) return erro("uf_sem_regional");
    regionalId = reg.id;
  } else {
    if (base.regionais.length !== 1) return erro("uf_obrigatoria");
    regionalId = base.regionais[0];
  }
  // R3: a base precisa atender a regional
  if (!base.regionais.includes(regionalId)) return erro("regional_fora_da_base");

  // R4: tabela vigente
  const tabela = tabelaVigente(dados, regionalId, entrada.data);
  if (!tabela) return erro("sem_tabela_vigente");

  // R5–R8: categoria
  const achado = encontrarCategoria(dados, tabela, entrada.tipo, entrada.marca, entrada.modelo);
  if (!achado) return fora(regionalId, tabela.id, null, "nao_coberto");
  const categoria = achado.categoria.id;

  // R9: ano mínimo da marca na categoria
  const anoMin = achado.marca?.ano_minimo ?? null;
  if (anoMin != null && entrada.ano_modelo != null && entrada.ano_modelo < anoMin) {
    return fora(regionalId, tabela.id, categoria, "ano_nao_coberto", { cobre_desde: anoMin });
  }

  // R10/R11: faixa e teto
  const faixasCat = tabela.faixas.filter((f) => f.categoria === categoria);
  if (!faixasCat.length) return fora(regionalId, tabela.id, categoria, "sem_faixa");
  const teto = Math.max(...faixasCat.map((f) => f.fipe_ate_centavos));
  const valor = entrada.valor_fipe_centavos;
  if (valor > teto) return fora(regionalId, tabela.id, categoria, "acima_do_teto", { teto_centavos: teto });
  const faixa: Faixa | undefined = faixasCat.find(
    (f) => f.fipe_de_centavos <= valor && valor <= f.fipe_ate_centavos,
  );
  if (!faixa) return fora(regionalId, tabela.id, categoria, "sem_faixa");

  // R12/R13: planos com mensalidade na faixa que atendem a regional
  const planos = dados.planos
    .filter((p) => faixa.mensalidades[p.id] != null && p.regionais.includes(regionalId))
    .sort((a, b) => a.ordem - b.ordem);
  if (!planos.length) return erro("sem_plano_na_faixa");
  const escolhido = entrada.plano ? entrada.plano : null;
  if (escolhido && !planos.some((p) => p.id === escolhido)) return erro("plano_indisponivel");

  // R14: adesão de tabela
  const adesaoTabela = faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;

  // R15/R17: participação
  const part = faixa.participacao;
  const participacao =
    part.tipo === "percentual"
      ? { tipo: "percentual" as const, bps: part.bps, valor_centavos: dividirArredondando(valor * part.bps, 10000) }
      : { tipo: "fixa" as const, bps: null, valor_centavos: part.centavos };

  const cupom = entrada.cupom_pct ? entrada.cupom_pct : null;
  const adicionaisCatalogo = new Map(dados.adicionais.map((a) => [a.id, a]));
  const servicosCatalogo = new Map(dados.servicos.map((s) => [s.id, s]));

  const planosCotados: PlanoCotado[] = [];
  for (const p of planos) {
    const comp = p.composicao[regionalId] ?? { servicos: [], adicionais: [] };

    // R18: serviços na ordem da composição
    const servicos = comp.servicos.map((s) => {
      const nome = servicosCatalogo.get(s.servico)?.nome ?? s.servico;
      return s.detalhe ? `${nome} — ${s.detalhe}` : nome;
    });

    // R19: só os adicionais da composição; marcar um que não existe é ignorado
    const pedidos = new Set(entrada.adicionais?.[p.id] ?? []);
    const oferecidos: AdicionalOferecido[] = comp.adicionais.map((a) => {
      const cat = adicionaisCatalogo.get(a.adicional);
      return {
        id: a.adicional,
        nome: cat?.nome ?? a.adicional,
        preco_centavos: a.preco_centavos,
        marcado: pedidos.has(a.adicional),
        conflita_com: cat?.conflita_com ?? [],
      };
    });
    const marcados = oferecidos.filter((a) => a.marcado);

    // R21: adicionais que se excluem
    for (const a of marcados) {
      const conflito = marcados.find(
        (b) => b.id !== a.id && (a.conflita_com.includes(b.id) || b.conflita_com.includes(a.id)),
      );
      if (conflito) return erro("adicionais_conflitantes", `${a.nome} × ${conflito.nome} no plano ${p.nome}`);
    }

    // R20/R22/R24: mensalidade final
    const original = faixa.mensalidades[p.id] as number;
    const somaAdicionais = marcados.reduce((s, a) => s + a.preco_centavos, 0);
    const bruta = original + somaAdicionais;
    const final = cupom ? dividirArredondando(bruta * (100 - cupom), 100) : bruta;

    // R23: adesão combinada por plano
    const combinada = entrada.adesoes?.[p.id];
    const adesaoFinal = combinada != null ? combinada : adesaoTabela;

    planosCotados.push({
      plano: p.id,
      nome: p.nome,
      descricao: p.descricao,
      selecionado: p.id === escolhido,
      qtd_servicos: servicos.length,
      servicos,
      adicionais_oferecidos: oferecidos,
      adicionais_marcados: marcados.map((a) => a.id),
      mensalidade_original_centavos: original,
      adicionais_centavos: somaAdicionais,
      cupom_pct: cupom,
      mensalidade_final_centavos: final,
      adesao_original_centavos: adesaoTabela,
      adesao_final_centavos: adesaoFinal,
    });
  }

  const planoSel = planosCotados.find((p) => p.selecionado);

  return {
    status: "ok",
    regional: regionalId,
    tabela: tabela.id,
    categoria,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    participacao,
    cobra_rastreador: faixa.cobra_rastreador,
    adesao_original_centavos: adesaoTabela,
    adesao_final_centavos: planoSel ? planoSel.adesao_final_centavos : adesaoTabela,
    cupom_pct: cupom,
    plano_escolhido: escolhido,
    planos: planosCotados,
    valida_ate: somarDias(entrada.data, VALIDADE_PROPOSTA_DIAS),
  };
}
