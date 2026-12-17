import { describe, expect, it } from "vitest";
import dadosJson from "../../../data/dados.json";
import { cotar } from "./cotar";
import type { Dados, EntradaCotacao, ResultadoOk } from "./tipos";
import { dividirArredondando, normalizar } from "./util";

const dados = dadosJson as unknown as Dados;
const casos = (dadosJson as any).casos_de_conferencia.casos as {
  id: string;
  titulo: string;
  entrada: EntradaCotacao;
  esperado: any;
}[];

/** Reduz o resultado ao formato do "esperado" do dados.json. */
function resumir(r: ReturnType<typeof cotar>) {
  if (r.status === "erro") return { status: r.status, codigo: r.codigo };
  if (r.status === "fora_da_tabela") {
    const { mensagem: _m, ...resto } = r;
    return resto;
  }
  const ok = r as ResultadoOk;
  return {
    status: ok.status,
    regional: ok.regional,
    tabela: ok.tabela,
    categoria: ok.categoria,
    faixa: ok.faixa,
    participacao: ok.participacao,
    cobra_rastreador: ok.cobra_rastreador,
    adesao_final_centavos: ok.adesao_final_centavos,
    planos: ok.planos.map((p) => ({
      plano: p.plano,
      selecionado: p.selecionado,
      qtd_servicos: p.qtd_servicos,
      adicionais_marcados: p.adicionais_marcados,
      mensalidade_original_centavos: p.mensalidade_original_centavos,
      adicionais_centavos: p.adicionais_centavos,
      mensalidade_final_centavos: p.mensalidade_final_centavos,
      adesao_original_centavos: p.adesao_original_centavos,
      adesao_final_centavos: p.adesao_final_centavos,
    })),
    valida_ate: ok.valida_ate,
  };
}

describe("casos de conferência (dados.json)", () => {
  for (const caso of casos) {
    it(`${caso.id} — ${caso.titulo}`, () => {
      expect(resumir(cotar(dados, caso.entrada))).toEqual(caso.esperado);
    });
  }
});

const base: EntradaCotacao = {
  data: "2026-12-14",
  base: "ligados-internos",
  uf: "SP",
  tipo: "carro",
  marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.",
  ano_modelo: 2018,
  valor_fipe_centavos: 7782900,
};

describe("regras do playbook", () => {
  it("R7 normaliza marca e modelo", () => {
    expect(normalizar("VW - VolksWagen")).toBe("VWVOLKSWAGEN");
    expect(normalizar("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V");
    expect(normalizar("CITROËN")).toBe("CITROEN");
  });

  it("R17 arredonda meio centavo pra cima", () => {
    expect(dividirArredondando(2580150 * 700, 10000)).toBe(180611);
    expect(dividirArredondando(26467 * 90, 100)).toBe(23820);
  });

  it("R1 uf minúscula funciona; uf desconhecida é erro", () => {
    expect(cotar(dados, { ...base, uf: "sp" }).status).toBe("ok");
    expect(cotar(dados, { ...base, uf: "XX" })).toMatchObject({ codigo: "uf_sem_regional" });
  });

  it("R2 sem uf em base com várias regionais é erro", () => {
    expect(cotar(dados, { ...base, uf: null })).toMatchObject({ codigo: "uf_obrigatoria" });
  });

  it("R2 sem uf em base com uma regional só usa ela", () => {
    const d: Dados = { ...dados, bases: [...dados.bases, { id: "so-sudeste", nome: "x", regionais: ["sudeste"] }] };
    expect(cotar(d, { ...base, base: "so-sudeste", uf: "" })).toMatchObject({ status: "ok", regional: "sudeste" });
  });

  it("R3 base inexistente e regional fora da base", () => {
    expect(cotar(dados, { ...base, base: "nao-existe" })).toMatchObject({ codigo: "base_inexistente" });
    const d: Dados = { ...dados, bases: [...dados.bases, { id: "so-sul", nome: "x", regionais: ["sul"] }] };
    expect(cotar(d, { ...base, base: "so-sul" })).toMatchObject({ codigo: "regional_fora_da_base" });
  });

  it("R4 pontas da vigência e sem tabela", () => {
    expect(cotar(dados, { ...base, data: "2026-09-29" })).toMatchObject({ tabela: "sudeste-2026-09-18" });
    expect(cotar(dados, { ...base, data: "2026-09-30" })).toMatchObject({ tabela: "sudeste-2026-09-30" });
    expect(cotar(dados, { ...base, data: "2026-09-18" })).toMatchObject({ tabela: "sudeste-2026-09-18" });
    expect(cotar(dados, { ...base, data: "2026-09-17" })).toMatchObject({ codigo: "sem_tabela_vigente" });
  });

  it("R8 exemplos de família", () => {
    const vw = { ...base, marca: "VW - VolksWagen", valor_fipe_centavos: 5000000 };
    expect(cotar(dados, { ...vw, modelo: "T-Cross Sense 200 TSI 1.0 Flex Aut." })).toMatchObject({
      categoria: "caminhonete_especial",
    });
    expect(cotar(dados, { ...vw, modelo: "Gol City (Trend) 1.0 Mi Total Flex 8V 4p" })).toMatchObject({
      categoria: "carro",
    });
  });

  it("R5 caminhão vai direto pra categoria e sai sem faixa", () => {
    expect(cotar(dados, { ...base, tipo: "caminhao", marca: "Volvo", modelo: "FH 540" })).toMatchObject({
      status: "fora_da_tabela",
      categoria: "caminhao",
      motivo: "sem_faixa",
    });
  });

  it("R9 ano mínimo da marca", () => {
    const d = structuredClone(dados);
    const marca = d.listas_de_veiculos["sudeste-2026-09-30"].carro.find((m) => m.marca === "HYUNDAI")!;
    marca.ano_minimo = 2019;
    expect(cotar(d, base)).toMatchObject({ motivo: "ano_nao_coberto", cobre_desde: 2019 });
    expect(cotar(d, { ...base, ano_modelo: null }).status).toBe("ok");
  });

  it("R10/R11 borda do teto é cotada; 1 centavo acima não", () => {
    expect(cotar(dados, { ...base, valor_fipe_centavos: 15000000 }).status).toBe("ok");
    expect(cotar(dados, { ...base, valor_fipe_centavos: 15000001 })).toMatchObject({
      motivo: "acima_do_teto",
      teto_centavos: 15000000,
    });
  });

  it("R13 plano indisponível", () => {
    expect(cotar(dados, { ...base, plano: "motocicleta" })).toMatchObject({ codigo: "plano_indisponivel" });
  });

  it("R19 adicional fora da composição é ignorado", () => {
    const r = cotar(dados, { ...base, adicionais: { essencial: ["nao_existe"] } }) as ResultadoOk;
    expect(r.planos[0].adicionais_centavos).toBe(0);
  });

  it("R21 adicionais conflitantes", () => {
    const d = structuredClone(dados);
    d.adicionais.find((a) => a.id === "carro_reserva_mais_15_dias")!.conflita_com = ["carro_reserva_mais_30_dias"];
    expect(
      cotar(d, { ...base, adicionais: { essencial: ["carro_reserva_mais_15_dias", "carro_reserva_mais_30_dias"] } }),
    ).toMatchObject({ codigo: "adicionais_conflitantes" });
  });

  it("R22 cupom inválido", () => {
    expect(cotar(dados, { ...base, cupom_pct: 20 })).toMatchObject({ codigo: "entrada_invalida" });
  });

  it("R22 cupom incide sobre tabela + adicionais, não na adesão", () => {
    const r = cotar(dados, {
      ...base,
      cupom_pct: 15,
      adicionais: { essencial: ["vidros_75"] },
    }) as ResultadoOk;
    expect(r.planos[0].mensalidade_final_centavos).toBe(dividirArredondando((27505 + 6000) * 85, 100));
    expect(r.planos[0].adesao_final_centavos).toBe(24999);
  });

  it("R23 adesão combinada por plano", () => {
    const r = cotar(dados, { ...base, plano: "principal", adesoes: { principal: 0 } }) as ResultadoOk;
    expect(r.adesao_final_centavos).toBe(0);
    expect(r.adesao_original_centavos).toBe(24999);
    expect(r.planos[0].adesao_final_centavos).toBe(24999);
    expect(r.planos[1].adesao_final_centavos).toBe(0);
    expect(cotar(dados, { ...base, adesoes: { principal: -1 } })).toMatchObject({ codigo: "entrada_invalida" });
  });
});
