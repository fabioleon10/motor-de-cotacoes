import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";

// Proxy da API pública da FIPE (fipe.parallelum.com.br/api/v2), só pra quem está logado.
// ?tipo=cars|motorcycles|trucks&marca=ID&modelo=ID&ano=ID
const TIPOS = new Set(["cars", "motorcycles", "trucks"]);
const ID = /^[0-9A-Za-z-]{1,20}$/;

export async function GET(req: NextRequest) {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erro: "Faça login" }, { status: 401 });

  const p = req.nextUrl.searchParams;
  const tipo = p.get("tipo") ?? "";
  const marca = p.get("marca");
  const modelo = p.get("modelo");
  const ano = p.get("ano");
  if (!TIPOS.has(tipo) || [marca, modelo, ano].some((v) => v != null && !ID.test(v)))
    return NextResponse.json({ erro: "Parâmetros inválidos" }, { status: 400 });

  let caminho = `/${tipo}/brands`;
  if (marca) caminho += `/${marca}/models`;
  if (marca && modelo) caminho += `/${modelo}/years`;
  if (marca && modelo && ano) caminho += `/${ano}`;

  try {
    const r = await fetch(`https://fipe.parallelum.com.br/api/v2${caminho}`, {
      next: { revalidate: 60 * 60 * 24 },
      headers: { accept: "application/json" },
    });
    if (r.status === 429)
      return NextResponse.json({ erro: "A FIPE limitou as consultas agora. Digite o valor à mão." }, { status: 429 });
    if (!r.ok) return NextResponse.json({ erro: "FIPE indisponível. Digite o valor à mão." }, { status: 502 });
    return NextResponse.json(await r.json());
  } catch {
    return NextResponse.json({ erro: "FIPE indisponível. Digite o valor à mão." }, { status: 502 });
  }
}
