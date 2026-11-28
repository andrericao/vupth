// data-no-formato-brasileiro (CLI, 28/11): na tela a data é dd/mm/aaaa; a API recebe e devolve AAAA-MM-DD.
// A conversão é só de texto (sem Date), para o fuso nunca mudar o dia nem trocar dia e mês.

const ISO = /^(\d{4})-(\d{2})-(\d{2})/;
const BR = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const dois = (n: number) => String(n).padStart(2, "0");

/** "1990-03-05" (ou "1990-03-05T00:00:00Z") → "05/03/1990"; o que não for data ISO volta vazio. */
export function isoParaBr(iso: string | null | undefined): string {
  const m = ISO.exec(iso ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

function diaExiste(dia: number, mes: number, ano: number): boolean {
  if (mes < 1 || mes > 12 || dia < 1) return false;
  const diasNoMes = [31, ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return dia <= diasNoMes[mes - 1];
}

/**
 * "05/03/1990" → "1990-03-05". Data incompleta, inexistente (31/02), antes de 1900 ou depois de hoje → null.
 * `hoje` entra para o teste; o padrão é a data local do aparelho.
 */
export function brParaIsoNascimento(br: string, hoje: Date = new Date()): string | null {
  const m = BR.exec(br.trim());
  if (!m) return null;
  const [dia, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (ano < 1900 || !diaExiste(dia, mes, ano)) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const hojeIso = `${hoje.getFullYear()}-${dois(hoje.getMonth() + 1)}-${dois(hoje.getDate())}`;
  return iso > hojeIso ? null : iso;
}

/** Data e hora do aparelho no formato brasileiro: "05/03/2026 14:07" (não depende do idioma do celular). */
export function dataHoraBr(d: Date): string {
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}
