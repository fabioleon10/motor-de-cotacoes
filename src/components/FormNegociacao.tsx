"use client";

import { useActionState, useEffect, useState } from "react";
import { Aviso, Botao, Campo, Cartao, classeInput } from "@/components/ui";
import { centavosParaTexto, NOME_UF, reaisParaCentavos, TIPOS_VEICULO, UFS } from "@/lib/comercial";
import type { EstadoForm } from "@/app/(app)/negociacoes/actions";

type Opcao = { code: string; name: string };
const TIPO_FIPE: Record<string, string> = { carro: "cars", moto: "motorcycles", caminhao: "trucks" };

async function buscarFipe(params: Record<string, string>) {
  const r = await fetch(`/api/fipe?${new URLSearchParams(params)}`);
  const j = await r.json();
  if (!r.ok) throw new Error(j.erro ?? "Erro na FIPE");
  return j;
}

export function FormNegociacao({
  acao,
  inicial = {},
  textoBotao,
}: {
  acao: (estado: EstadoForm, form: FormData) => Promise<EstadoForm>;
  inicial?: Record<string, string>;
  textoBotao: string;
}) {
  const [estado, enviar, pendente] = useActionState(acao, { erro: null });
  const v = { ...inicial, ...(estado.campos ?? {}) };

  const [tipo, setTipo] = useState(v.tipo ?? "carro");
  const [marca, setMarca] = useState(v.marca ?? "");
  const [modelo, setModelo] = useState(v.modelo ?? "");
  const [ano, setAno] = useState(v.ano ?? "");
  const [valor, setValor] = useState(v.valor_fipe ?? "");
  const [codigoFipe, setCodigoFipe] = useState(v.fipe_codigo ?? "");

  // busca FIPE em cascata
  const [marcas, setMarcas] = useState<Opcao[]>([]);
  const [modelos, setModelos] = useState<Opcao[]>([]);
  const [anos, setAnos] = useState<Opcao[]>([]);
  const [selMarca, setSelMarca] = useState("");
  const [selModelo, setSelModelo] = useState("");
  const [selAno, setSelAno] = useState("");
  const [filtroModelo, setFiltroModelo] = useState("");
  const [fipeErro, setFipeErro] = useState<string | null>(null);
  const [fipeCarregando, setFipeCarregando] = useState(false);

  const rodar = async (fn: () => Promise<void>) => {
    setFipeErro(null);
    setFipeCarregando(true);
    try {
      await fn();
    } catch (e) {
      setFipeErro((e as Error).message);
    } finally {
      setFipeCarregando(false);
    }
  };

  useEffect(() => {
    setMarcas([]);
    setModelos([]);
    setAnos([]);
    setSelMarca("");
    setSelModelo("");
    setSelAno("");
    rodar(async () => setMarcas(await buscarFipe({ tipo: TIPO_FIPE[tipo] })));
  }, [tipo]);

  const escolherMarca = (code: string) => {
    setSelMarca(code);
    setSelModelo("");
    setSelAno("");
    setModelos([]);
    setAnos([]);
    if (!code) return;
    setMarca(marcas.find((m) => m.code === code)?.name ?? "");
    rodar(async () => setModelos(await buscarFipe({ tipo: TIPO_FIPE[tipo], marca: code })));
  };
  const escolherModelo = (code: string) => {
    setSelModelo(code);
    setSelAno("");
    setAnos([]);
    if (!code) return;
    setModelo(modelos.find((m) => m.code === code)?.name ?? "");
    rodar(async () => setAnos(await buscarFipe({ tipo: TIPO_FIPE[tipo], marca: selMarca, modelo: code })));
  };
  const escolherAno = (code: string) => {
    setSelAno(code);
    if (!code) return;
    rodar(async () => {
      const r = await buscarFipe({ tipo: TIPO_FIPE[tipo], marca: selMarca, modelo: selModelo, ano: code });
      setMarca(r.brand);
      setModelo(r.model);
      setAno(String(r.modelYear === 32000 ? new Date().getFullYear() + 1 : r.modelYear));
      const c = reaisParaCentavos(r.price);
      if (c != null) setValor(centavosParaTexto(c));
      setCodigoFipe(r.codeFipe ?? "");
    });
  };

  const modelosFiltrados = filtroModelo
    ? modelos.filter((m) => m.name.toLowerCase().includes(filtroModelo.toLowerCase()))
    : modelos;

  return (
    <form action={enviar} className="space-y-5">
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}

      <Cartao>
        <h2 className="mb-4 text-base font-bold">Cliente</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo="Nome completo" className="sm:col-span-3 md:col-span-1">
            <input name="cliente_nome" required defaultValue={v.cliente_nome} className={classeInput} autoComplete="off" />
          </Campo>
          <Campo rotulo="Celular (WhatsApp)">
            <input
              name="cliente_celular"
              required
              inputMode="tel"
              placeholder="(11) 99999-9999"
              defaultValue={v.cliente_celular}
              className={classeInput}
            />
          </Campo>
          <Campo rotulo="E-mail" dica="Opcional">
            <input name="cliente_email" type="email" defaultValue={v.cliente_email} className={classeInput} />
          </Campo>
        </div>
      </Cartao>

      <Cartao>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">Veículo</h2>
          <span className="text-xs text-stone-500">Busque na FIPE ou digite à mão</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo="Tipo">
            <select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className={classeInput}>
              {TIPOS_VEICULO.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Placa" dica="Opcional">
            <input name="placa" defaultValue={v.placa} placeholder="ABC1D23" className={`${classeInput} uppercase`} maxLength={8} />
          </Campo>
          <Campo rotulo="Estado onde circula">
            <select name="uf" required defaultValue={v.uf ?? ""} className={classeInput}>
              <option value="" disabled>
                Escolha…
              </option>
              {UFS.map((u) => (
                <option key={u} value={u}>
                  {u} — {NOME_UF[u]}
                </option>
              ))}
            </select>
          </Campo>
        </div>

        <div className="mt-5 rounded-xl bg-marca-50 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-marca-700">
            Buscar na tabela FIPE {fipeCarregando && <span className="font-normal normal-case">· carregando…</span>}
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            <select value={selMarca} onChange={(e) => escolherMarca(e.target.value)} className={classeInput} aria-label="Marca FIPE">
              <option value="">{marcas.length ? "Marca…" : "—"}</option>
              {marcas.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name}
                </option>
              ))}
            </select>
            <div className="space-y-2">
              {modelos.length > 15 && (
                <input
                  value={filtroModelo}
                  onChange={(e) => setFiltroModelo(e.target.value)}
                  placeholder="Filtrar modelo…"
                  className={classeInput}
                />
              )}
              <select
                value={selModelo}
                onChange={(e) => escolherModelo(e.target.value)}
                className={classeInput}
                disabled={!modelos.length}
                aria-label="Modelo FIPE"
              >
                <option value="">Modelo… {modelos.length ? `(${modelosFiltrados.length})` : ""}</option>
                {modelosFiltrados.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <select
              value={selAno}
              onChange={(e) => escolherAno(e.target.value)}
              className={classeInput}
              disabled={!anos.length}
              aria-label="Ano FIPE"
            >
              <option value="">Ano…</option>
              {anos.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          {fipeErro && <p className="mt-2 text-xs text-red-700">{fipeErro}</p>}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Campo rotulo="Marca">
            <input name="marca" required value={marca} onChange={(e) => setMarca(e.target.value)} className={classeInput} />
          </Campo>
          <Campo rotulo="Modelo (como na FIPE)" className="lg:col-span-2">
            <input name="modelo" required value={modelo} onChange={(e) => setModelo(e.target.value)} className={classeInput} />
          </Campo>
          <Campo rotulo="Ano modelo">
            <input name="ano" inputMode="numeric" value={ano} onChange={(e) => setAno(e.target.value)} className={classeInput} />
          </Campo>
          <Campo rotulo="Valor FIPE (R$)">
            <input
              name="valor_fipe"
              required
              inputMode="decimal"
              placeholder="77.829,00"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              onBlur={() => {
                const c = reaisParaCentavos(valor);
                if (c != null) setValor(centavosParaTexto(c));
              }}
              className={`${classeInput} num`}
            />
          </Campo>
          <input type="hidden" name="fipe_codigo" value={codigoFipe} />
        </div>
      </Cartao>

      <div className="flex justify-end">
        <Botao type="submit" disabled={pendente} className="w-full sm:w-auto">
          {pendente ? "Salvando…" : textoBotao}
        </Botao>
      </div>
    </form>
  );
}
