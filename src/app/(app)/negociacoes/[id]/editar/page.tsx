import { notFound } from "next/navigation";
import { FormNegociacao } from "@/components/FormNegociacao";
import { TituloPagina } from "@/components/ui";
import { centavosParaTexto } from "@/lib/comercial";
import { criarClienteServidor } from "@/lib/supabase/server";
import { editarNegociacao } from "../../actions";

export default async function EditarNegociacao({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await criarClienteServidor();
  const { data: n } = await supabase.from("negociacoes").select("*").eq("id", id).maybeSingle();
  if (!n) notFound();
  return (
    <>
      <TituloPagina
        titulo="Editar negociação"
        sub="As cotações já geradas não mudam. Depois de salvar, gere uma nova cotação."
      />
      <FormNegociacao
        acao={editarNegociacao.bind(null, id)}
        textoBotao="Salvar"
        inicial={{
          cliente_nome: n.cliente_nome,
          cliente_celular: n.cliente_celular,
          cliente_email: n.cliente_email ?? "",
          placa: n.veiculo_placa ?? "",
          tipo: n.veiculo_tipo,
          marca: n.veiculo_marca,
          modelo: n.veiculo_modelo,
          ano: n.veiculo_ano ? String(n.veiculo_ano) : "",
          valor_fipe: centavosParaTexto(Number(n.veiculo_fipe_centavos)),
          fipe_codigo: n.veiculo_fipe_codigo ?? "",
          uf: n.uf,
        }}
      />
    </>
  );
}
