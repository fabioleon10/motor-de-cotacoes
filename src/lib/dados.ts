import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dados, ListasDeVeiculos, Tabela } from "./motor/tipos";
import { normalizar } from "./motor/util";

/**
 * Monta o objeto `Dados` (o mesmo formato do dados.json) a partir do banco.
 * As listas de veículos são grandes (~16 mil modelos): só carregamos a marca pedida,
 * que é tudo de que o motor precisa (R8 procura só na marca do veículo).
 */
export async function carregarDados(supabase: SupabaseClient, marca?: string): Promise<Dados> {
  const [regionais, bases, categorias, servicos, adicionais, planos, tabelas, faixas, listas] = await Promise.all([
    supabase.from("regionais").select("*").order("nome"),
    supabase.from("bases").select("*").order("nome"),
    supabase.from("categorias").select("*"),
    supabase.from("servicos").select("*"),
    supabase.from("adicionais").select("*"),
    supabase.from("planos").select("*").order("ordem"),
    supabase.from("tabelas").select("*"),
    supabase.from("faixas").select("*").order("tabela_id").order("ordem").limit(5000),
    marca
      ? supabase.from("listas_veiculos").select("*").eq("marca_norm", normalizar(marca))
      : Promise.resolve({ data: [], error: null }),
  ]);

  for (const r of [regionais, bases, categorias, servicos, adicionais, planos, tabelas, faixas, listas]) {
    if (r.error) throw new Error(`Erro ao carregar as tabelas: ${r.error.message}`);
  }

  const porTabela = new Map<string, Tabela["faixas"]>();
  for (const f of faixas.data ?? []) {
    const lista = porTabela.get(f.tabela_id) ?? [];
    lista.push({
      categoria: f.categoria,
      fipe_de_centavos: Number(f.fipe_de_centavos),
      fipe_ate_centavos: Number(f.fipe_ate_centavos),
      adesao_centavos: f.adesao_centavos,
      participacao: f.participacao,
      cobra_rastreador: f.cobra_rastreador,
      mensalidades: f.mensalidades,
    });
    porTabela.set(f.tabela_id, lista);
  }

  const listasDeVeiculos: ListasDeVeiculos = {};
  for (const l of listas.data ?? []) {
    listasDeVeiculos[l.lista_id] ??= {};
    listasDeVeiculos[l.lista_id][l.categoria] ??= [];
    listasDeVeiculos[l.lista_id][l.categoria].push({
      marca: l.marca,
      ano_minimo: l.ano_minimo,
      familias: l.familias,
      versoes: l.versoes,
    });
  }
  // garante que categorias com lista apareçam mesmo sem a marca (R5: caminhão não tem lista)
  const idsListas = new Set((tabelas.data ?? []).map((t) => t.lista_de_veiculos));
  const { data: categoriasComLista } = await supabase.rpc("categorias_com_lista");
  for (const c of (categoriasComLista as { lista_id: string; categoria: string }[] | null) ?? []) {
    if (!idsListas.has(c.lista_id)) continue;
    listasDeVeiculos[c.lista_id] ??= {};
    listasDeVeiculos[c.lista_id][c.categoria] ??= [];
  }

  return {
    regionais: regionais.data ?? [],
    bases: bases.data ?? [],
    categorias: categorias.data ?? [],
    servicos: servicos.data ?? [],
    adicionais: adicionais.data ?? [],
    planos: planos.data ?? [],
    tabelas: (tabelas.data ?? []).map((t) => ({ ...t, faixas: porTabela.get(t.id) ?? [] })),
    listas_de_veiculos: listasDeVeiculos,
  };
}
