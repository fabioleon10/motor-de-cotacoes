// Cria negociações de exemplo pelo próprio site (fluxo real do vendedor), com os casos oficiais.
// Uso: npx tsx scripts/exemplos.ts https://seu-app.vercel.app
import { chromium, type Page } from "playwright-core";

const URL_BASE = process.argv[2] ?? "http://localhost:3000";
const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

type Ex = {
  nome: string; cel: string; uf: string; tipo?: string; marca: string; modelo: string; ano: string; valor: string;
  plano?: string; esperado?: string; etapa: "em_negociacao" | "venda" | "perdida"; motivo?: string;
};

const EXEMPLOS: Ex[] = [
  { nome: "Ana Ribeiro", cel: "11987654321", uf: "SP", marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano: "2018", valor: "77.829,00", plano: "Principal", esperado: "329,05", etapa: "em_negociacao" },
  { nome: "Bruno Costa", cel: "81998765432", uf: "PE", tipo: "moto", marca: "HONDA", modelo: "CB 500F", ano: "2018", valor: "29.465,00", plano: "Motocicleta", esperado: "165,00", etapa: "venda" },
  { nome: "Carla Mendes", cel: "11976543210", uf: "SP", marca: "BMW", modelo: "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut", ano: "2021", valor: "167.368,00", etapa: "perdida", motivo: "Veículo fora da tabela" },
];

async function criar(page: Page, e: Ex) {
  await page.goto(`${URL_BASE}/negociacoes/nova`);
  await page.fill('input[name="cliente_nome"]', e.nome);
  await page.fill('input[name="cliente_celular"]', e.cel);
  await page.fill('input[name="cliente_email"]', `${e.nome.split(" ")[0].toLowerCase()}@exemplo.com`);
  if (e.tipo) await page.selectOption('select[name="tipo"]', e.tipo);
  await page.selectOption('select[name="uf"]', e.uf);
  await page.fill('input[name="marca"]', e.marca);
  await page.fill('input[name="modelo"]', e.modelo);
  await page.fill('input[name="ano"]', e.ano);
  await page.fill('input[name="valor_fipe"]', e.valor);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/negociacoes\/[0-9a-f-]{36}$/, { timeout: 60000 });

  if (e.plano) {
    const card = page.locator("article", { hasText: e.plano }).first();
    await card.waitFor({ timeout: 60000 });
    await card.getByRole("button", { name: "Escolher este plano" }).click();
    await card.getByText("Plano escolhido").waitFor();
    await card.locator("p.text-3xl", { hasText: e.esperado! }).waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Gerar cotação e proposta" }).click();
  } else {
    await page.getByRole("button", { name: "Gravar fora da tabela" }).waitFor({ timeout: 60000 });
    await page.getByRole("button", { name: "Gravar fora da tabela" }).click();
  }
  await page.getByText("gravada", { exact: false }).first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);

  if (e.etapa === "em_negociacao") {
    // "Enviar no WhatsApp" abre o WhatsApp numa aba nova e registra o envio
    const [popup] = await Promise.all([
      page.waitForEvent("popup").catch(() => null),
      page.getByRole("button", { name: "Enviar no WhatsApp" }).first().click(),
    ]);
    await popup?.close().catch(() => {});
    await page.waitForTimeout(3000);
  } else if (e.etapa === "venda") {
    await page.getByRole("button", { name: "Venda", exact: true }).click();
    await page.waitForTimeout(3000);
  } else {
    await page.getByRole("button", { name: "Perdida", exact: true }).click();
    await page.selectOption("select", e.motivo!);
    await page.getByRole("button", { name: "Marcar como perdida" }).click();
    await page.waitForTimeout(3000);
  }
  await page.reload();
  const etapa = await page.locator("button:disabled", { hasText: /Novo lead|Cotação|Em negociação|Venda|Perdida/ }).first().innerText();
  console.log(`✓ ${e.nome} — etapa: ${etapa}`);
}

(async () => {
  const b = await chromium.launch({ executablePath: CHROME });
  const page = await (await b.newContext({ viewport: { width: 1366, height: 900 }, locale: "pt-BR" })).newPage();
  await page.goto(`${URL_BASE}/login`);
  await page.fill('input[name="email"]', "vendedor@guarita.app");
  await page.fill('input[name="senha"]', "Guarita@2026");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${URL_BASE}/`);
  for (const e of EXEMPLOS) await criar(page, e);
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
