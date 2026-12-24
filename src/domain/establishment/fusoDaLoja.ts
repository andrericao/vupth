import { formatClockTime } from '@domain/queue/types';

// fuso-da-loja (DEC-519, André, 24/12): cada loja tem o seu fuso (`time_zone`, ex.: "America/Manaus"). Hora sem fuso
// ("09:00") e hora local da loja; marcacao e instante. Com a loja e o celular na mesma hora, a tela mostra "10:00";
// com horas diferentes, "10:00 (horário da loja) · 09:00 no seu celular". Dia e hora principais sao os da loja.
//
// Tabela, e nao Intl: o Intl com fuso varia com o motor do aparelho, e o Brasil nao tem horario de verao desde 2019.
// Um teste (fusoDaLoja) compara a tabela com o Intl e falha se um destes fusos mudar.
export const FUSO_PADRAO = 'America/Sao_Paulo';

export const MINUTOS_DO_FUSO: Record<string, number> = {
  'America/Noronha': -120,
  'America/Araguaina': -180,
  'America/Bahia': -180,
  'America/Belem': -180,
  'America/Fortaleza': -180,
  'America/Maceio': -180,
  'America/Recife': -180,
  'America/Santarem': -180,
  [FUSO_PADRAO]: -180,
  'America/Boa_Vista': -240,
  'America/Campo_Grande': -240,
  'America/Cuiaba': -240,
  'America/Manaus': -240,
  'America/Porto_Velho': -240,
  'America/Eirunepe': -300,
  'America/Rio_Branco': -300,
};

export type Fuso = string | null | undefined;

/** Campo ausente (Backend antigo) ou nome desconhecido: Sao Paulo, como no contrato. */
function minutosDoFuso(fuso: Fuso): number {
  return MINUTOS_DO_FUSO[fuso ?? FUSO_PADRAO] ?? MINUTOS_DO_FUSO[FUSO_PADRAO];
}

/** O relogio da parede da loja: um Date cujos campos locais (ano, mes, dia, hora) sao os da loja. So para ler. */
function paredeDaLoja(ms: number, fuso: Fuso): Date {
  const u = new Date(ms + minutosDoFuso(fuso) * 60_000);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes());
}

const dataCurta = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

/** O dia do calendario da loja naquele instante (meia-noite local, como os dias do seletor). */
export function diaNaLoja(ms: number, fuso: Fuso): Date {
  const p = paredeDaLoja(ms, fuso);
  return new Date(p.getFullYear(), p.getMonth(), p.getDate());
}

/**
 * O instante (ms) de "09:00" da loja no dia do calendario de `dia` (ou `diasDepois` adiante). `null` se a hora nao
 * for legivel. Com a loja e o aparelho no mesmo fuso, e o mesmo que montar a data no relogio dele.
 */
export function instanteDaLoja(dia: Date, hhmm: string | null | undefined, fuso: Fuso, diasDepois = 0): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  return Date.UTC(dia.getFullYear(), dia.getMonth(), dia.getDate() + diasDepois, h, m) - minutosDoFuso(fuso) * 60_000;
}

/** A loja e o celular marcam horas diferentes neste instante? Compara a hora, nao o nome (Manaus = Cuiaba). */
export function horaDiferente(ms: number, fuso: Fuso): boolean {
  if (Number.isNaN(ms)) return false;
  return -new Date(ms).getTimezoneOffset() !== minutosDoFuso(fuso);
}

/** "10:00" no relogio da loja. */
export function horaNaLoja(ms: number, fuso: Fuso): string {
  return formatClockTime(paredeDaLoja(ms, fuso));
}

/** "24/12" no calendario da loja. */
export function dataNaLoja(ms: number, fuso: Fuso): string {
  return dataCurta(paredeDaLoja(ms, fuso));
}

/** "24/12/2026" no calendario da loja. */
export function dataComAnoNaLoja(ms: number, fuso: Fuso): string {
  return `${dataNaLoja(ms, fuso)}/${paredeDaLoja(ms, fuso).getFullYear()}`;
}

/** "09:00", ou "23:30 de 24/12" quando no celular ainda (ou ja) e outro dia. */
function horaNoCelular(ms: number, fuso: Fuso): string {
  const d = new Date(ms);
  const data = dataCurta(d);
  return data === dataNaLoja(ms, fuso) ? formatClockTime(d) : `${formatClockTime(d)} de ${data}`;
}

/** "10:00", ou "10:00 (horário da loja) · 09:00 no seu celular" quando as horas diferem. */
export function textoDaHora(ms: number, fuso: Fuso): string {
  const loja = horaNaLoja(ms, fuso);
  return horaDiferente(ms, fuso) ? `${loja} (horário da loja) · ${horaNoCelular(ms, fuso)} no seu celular` : loja;
}

/** Onde as duas horas nao cabem em linha: "horário da loja · 09:00 no seu celular"; `null` quando a hora e a mesma. */
export function complementoDaHora(ms: number, fuso: Fuso): string | null {
  return horaDiferente(ms, fuso) ? `horário da loja · ${horaNoCelular(ms, fuso)} no seu celular` : null;
}

/**
 * Alvo (ms) para HOJE às HH:MM da loja, a partir do instante `refMs`. O cliente digita o horário que deseja
 * (Item 16 — formulário, sem sugestões), no relógio da loja (DEC-519).
 */
export function alvoNaLoja(refMs: number, hours: number, minutes: number, fuso: Fuso): number {
  return instanteDaLoja(diaNaLoja(refMs, fuso), `${hours}:${minutes}`, fuso) ?? NaN;
}

// i-do-fuso (DEC-524): os nomes que nao saem certos do proprio nome do fuso (acento).
const CIDADE_DO_FUSO: Record<string, string> = {
  'America/Noronha': 'Fernando de Noronha',
  'America/Araguaina': 'Araguaína',
  'America/Belem': 'Belém',
  'America/Maceio': 'Maceió',
  'America/Santarem': 'Santarém',
  'America/Sao_Paulo': 'São Paulo',
  'America/Cuiaba': 'Cuiabá',
  'America/Eirunepe': 'Eirunepé',
};

/** "America/Manaus", -240 -> "Manaus (UTC−4)"; sem nome, so "UTC−4". */
function nomeDoFuso(fuso: Fuso, minutos: number): string {
  const abs = Math.abs(minutos);
  const resto = abs % 60 ? `:${String(abs % 60).padStart(2, '0')}` : '';
  const utc = minutos === 0 ? 'UTC' : `UTC${minutos < 0 ? '−' : '+'}${Math.floor(abs / 60)}${resto}`;
  if (!fuso || !fuso.includes('/')) return utc;
  return `${CIDADE_DO_FUSO[fuso] ?? fuso.slice(fuso.lastIndexOf('/') + 1).replace(/_/g, ' ')} (${utc})`;
}

/** O nome do fuso do aparelho; o motor pode nao saber. */
function fusoDoCelular(): Fuso {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

/** O texto do "i": o fuso da loja e o do celular naquele instante. */
export function textoDosFusos(ms: number, fuso: Fuso): string {
  const daLoja = fuso && MINUTOS_DO_FUSO[fuso] != null ? fuso : FUSO_PADRAO;
  const celular = nomeDoFuso(fusoDoCelular(), -new Date(ms).getTimezoneOffset());
  return `Fuso da loja: ${nomeDoFuso(daLoja, minutosDoFuso(daLoja))}.\nFuso do seu celular: ${celular}.`;
}
