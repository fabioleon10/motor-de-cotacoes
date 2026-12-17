import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LogoMarca } from "@/components/Logo";
import { formatarCelular, hojeISO, linkWhatsApp, NOME_UF, numeroProposta } from "@/lib/comercial";
import type { ResultadoOk } from "@/lib/motor/tipos";
import { formatarBRL, formatarData } from "@/lib/motor/util";
import { criarClienteServidor } from "@/lib/supabase/server";
import { BotaoImprimir } from "./BotaoImprimir";

interface Proposta {
  numero: number;
  criado_em: string;
  status: string;
  valida_ate: string;
  plano_escolhido: string | null;
  resultado: ResultadoOk;
  cliente: { nome: string };
  veiculo: { marca: string; modelo: string; ano: number | null; valor_fipe_centavos: number; uf: string; placa: string | null };
  vendedor: { nome: string; whatsapp: string | null; email: string | null };
}

async function buscar(token: string): Promise<Proposta | null> {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.rpc("proposta_publica", { p_token: token });
  return (data as Proposta | null) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const p = await buscar(token);
  return {
    title: p ? `Proposta nº ${numeroProposta(p.numero)}` : "Proposta",
    robots: { index: false, follow: false },
  };
}

const SERVICOS_VISIVEIS = 6;

export default async function PaginaProposta({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await buscar(token);
  if (!p || p.status !== "ok") notFound();

  const r = p.resultado;
  const vencida = p.valida_ate < hojeISO();
  const escolhido = r.planos.find((x) => x.selecionado);
  const textoWhats = `Olá, ${p.vendedor.nome.split(" ")[0]}! Vi a proposta nº ${numeroProposta(p.numero)}${
    escolhido ? ` do plano ${escolhido.nome}` : ""
  } e quero seguir.`;

  return (
    <main className="min-h-dvh bg-stone-200/60 px-3 py-4 sm:px-6 sm:py-10 print:bg-white print:p-0">
      <article className="mx-auto max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl shadow-stone-900/10 print:max-w-none print:rounded-none print:shadow-none">
        {/* cabeçalho */}
        <header className="relative overflow-hidden bg-marca-800 px-5 py-5 text-white sm:px-8 sm:py-6">
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <LogoMarca className="h-10 w-10" />
              <div className="leading-tight">
                <p className="text-xl font-extrabold tracking-tight">guarita</p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-marca-200">Proteção Veicular</p>
              </div>
            </div>
            <div className="text-right text-sm">
              <p className="font-semibold">Proposta nº {numeroProposta(p.numero)}</p>
              <p className={vencida ? "font-semibold text-red-300" : "text-marca-200"}>
                {vencida ? "Vencida em" : "Válida até"} {formatarData(p.valida_ate)}
              </p>
            </div>
          </div>
          <div className="pointer-events-none absolute -top-20 -right-16 z-0 h-48 w-48 rounded-full border-[28px] border-marca-700/50" />
        </header>

        {vencida && (
          <div className="bg-red-50 px-5 py-3 text-sm text-red-900 sm:px-8">
            Esta proposta venceu. Fale com o seu consultor para receber uma atualizada.
          </div>
        )}

        {/* cliente e veículo */}
        <section className="grid grid-cols-2 gap-x-4 gap-y-4 border-b border-stone-100 px-5 py-5 sm:grid-cols-4 sm:px-8">
          <Info rotulo="Cliente" valor={p.cliente.nome} />
          <Info
            rotulo="Veículo"
            valor={`${p.veiculo.marca} ${p.veiculo.modelo}${p.veiculo.ano ? ` ${p.veiculo.ano}` : ""}`}
          />
          <Info rotulo="Valor FIPE" valor={formatarBRL(p.veiculo.valor_fipe_centavos)} />
          <Info rotulo="Circula em" valor={NOME_UF[p.veiculo.uf] ?? p.veiculo.uf} />
        </section>

        {/* planos */}
        <section className="px-5 py-6 sm:px-8">
          <h1 className="mb-4 text-lg font-extrabold tracking-tight">
            {r.planos.length > 1 ? "Planos para o seu veículo" : "Plano para o seu veículo"}
          </h1>
          <div className={`grid gap-4 ${r.planos.length > 1 ? "md:grid-cols-2" : ""}`}>
            {r.planos.map((plano) => (
              <div
                key={plano.plano}
                className={`relative flex flex-col rounded-2xl p-5 ${
                  plano.selecionado ? "border-2 border-marca-800 bg-marca-50/40" : "border border-stone-200"
                } print:break-inside-avoid`}
              >
                {plano.selecionado && (
                  <span className="absolute -top-3 right-4 rounded-full bg-marca-800 px-3 py-1 text-xs font-bold text-white">
                    Escolhido
                  </span>
                )}
                <h2 className="text-xl font-extrabold">{plano.nome}</h2>
                <p className="text-sm text-stone-500">{plano.descricao}</p>
                <p className="num mt-3 text-4xl font-extrabold tracking-tight text-marca-800">
                  {formatarBRL(plano.mensalidade_final_centavos)}
                  <span className="text-base font-medium text-stone-500">/mês</span>
                </p>
                {plano.cupom_pct && (
                  <p className="num text-xs text-stone-500">
                    Com {plano.cupom_pct}% de desconto (de{" "}
                    {formatarBRL(plano.mensalidade_original_centavos + plano.adicionais_centavos)})
                  </p>
                )}
                {plano.adesao_final_centavos !== plano.adesao_original_centavos && (
                  <p className="num mt-1 text-xs font-semibold text-marca-700">
                    Adesão especial: {formatarBRL(plano.adesao_final_centavos)}
                  </p>
                )}

                <ul className="mt-4 space-y-1.5 text-sm text-stone-700">
                  {plano.servicos.slice(0, SERVICOS_VISIVEIS).map((s, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-0.5 text-marca-500">✓</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
                {plano.servicos.length > SERVICOS_VISIVEIS && (
                  <details className="mt-1.5 text-sm text-stone-700">
                    <summary className="cursor-pointer font-semibold text-marca-700">
                      + e mais {plano.servicos.length - SERVICOS_VISIVEIS} serviços
                    </summary>
                    <ul className="mt-1.5 space-y-1.5">
                      {plano.servicos.slice(SERVICOS_VISIVEIS).map((s, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="mt-0.5 text-marca-500">✓</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {plano.adicionais_marcados.length > 0 && (
                  <div className="mt-4 rounded-xl bg-ambar-100/70 p-3 text-sm">
                    <p className="text-xs font-bold uppercase tracking-wide text-ambar-700">Adicionais incluídos</p>
                    <ul className="mt-1 space-y-0.5">
                      {plano.adicionais_oferecidos
                        .filter((a) => a.marcado)
                        .map((a) => (
                          <li key={a.id} className="num flex justify-between gap-2">
                            <span>{a.nome}</span>
                            <span>{a.preco_centavos ? `+ ${formatarBRL(a.preco_centavos)}` : "incluso"}</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* adesão, participação, vendedor */}
        <section className="grid gap-5 bg-stone-50 px-5 py-5 sm:grid-cols-3 sm:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">Adesão (uma vez)</p>
            <p className="num mt-1 text-lg font-extrabold">{formatarBRL(r.adesao_final_centavos)}</p>
            <p className="text-xs text-stone-500">Paga na entrada</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">Participação em evento</p>
            <p className="num mt-1 text-lg font-extrabold">{formatarBRL(r.participacao.valor_centavos)}</p>
            <p className="text-xs text-stone-500">
              {r.participacao.tipo === "percentual"
                ? `${(r.participacao.bps! / 100).toLocaleString("pt-BR")}% da FIPE`
                : "Valor fixo"}{" "}
              · só se houver batida, roubo etc.
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">Seu consultor</p>
            <p className="mt-1 text-lg font-extrabold">{p.vendedor.nome}</p>
            {p.vendedor.whatsapp && <p className="text-sm text-stone-600">{formatarCelular(p.vendedor.whatsapp)}</p>}
          </div>
        </section>

        <footer className="flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 print:hidden">
          {p.vendedor.whatsapp ? (
            <a
              href={linkWhatsApp(p.vendedor.whatsapp, textoWhats)}
              target="_blank"
              className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              Quero contratar — falar no WhatsApp
            </a>
          ) : (
            <span />
          )}
          <BotaoImprimir />
        </footer>
        <p className="px-5 pb-6 text-[11px] leading-relaxed text-stone-400 sm:px-8">
          Valores calculados pela tabela vigente em {formatarData(p.criado_em.slice(0, 10))}.
          Mensalidade conforme a faixa de valor FIPE do veículo e a região de circulação. Proposta válida por 7 dias.
          {r.cobra_rastreador && " Esta faixa exige a instalação de rastreador."}
        </p>
      </article>
    </main>
  );
}

function Info({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">{rotulo}</p>
      <p className="num mt-1 font-bold leading-snug">{valor}</p>
    </div>
  );
}
