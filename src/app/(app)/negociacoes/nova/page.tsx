import { FormNegociacao } from "@/components/FormNegociacao";
import { TituloPagina } from "@/components/ui";
import { criarNegociacao } from "../actions";

export const metadata = { title: "Nova negociação" };

export default function NovaNegociacao() {
  return (
    <>
      <TituloPagina
        titulo="Nova negociação"
        sub="Cliente e veículo. No próximo passo você vê os planos com o preço da tabela vigente."
      />
      <FormNegociacao acao={criarNegociacao} textoBotao="Salvar e cotar →" />
    </>
  );
}
