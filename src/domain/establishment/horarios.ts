// Horário de funcionamento POR DIA da semana (C22) — contrato do backend de
// 16/09, no ar em staging desde 17/09.
//
// Até aqui a tela da loja só sabia dizer "Aberto agora" / "Fechada agora": o
// contrato antigo trazia um booleano e nada mais. Quem chegava fora do horário
// não tinha como saber QUANDO a loja reabre — e a decisão do modelo híbrido
// (04/09) depende disso para o agendar fazer sentido.

import { formatClockTime } from "@domain/queue/types";

import { diaNaLoja, Fuso, horaDiferente, instanteDaLoja, textoDaHora } from "./fusoDaLoja";

export type DiaDaSemana =
  | "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";

/** Uma faixa de atendimento. `closed` verdadeiro nunca leva horário. */
export interface FaixaDeHorario {
  closed: boolean;
  /** "HH:mm", no fuso da loja (`time_zone`, DEC-519). */
  opens?: string | null;
  closes?: string | null;
}

export interface DiaDaSemanaHorario extends FaixaDeHorario {
  day: DiaDaSemana;
}

export interface ExcecaoDeData extends FaixaDeHorario {
  /** "YYYY-MM-DD" — só de hoje em diante. */
  date: string;
}

export interface DiaResolvido extends FaixaDeHorario {
  date: string;
  day: DiaDaSemana;
  /** O horário deste dia veio de uma exceção, não da regra da semana. */
  exception?: boolean;
}

export interface HorariosDaLoja {
  /** `false` = a loja ainda não definiu a semana. Não inventar horário. */
  configured: boolean;
  /** fuso-da-loja (DEC-519): "America/Manaus". Ausente (Backend antigo) = America/Sao_Paulo. */
  time_zone?: string | null;
  weekly: DiaDaSemanaHorario[];
  exceptions: ExcecaoDeData[];
  /** Os próximos dias já resolvidos (exceção > regra da semana). */
  upcoming: DiaResolvido[];
}

export const NOME_DO_DIA: Record<DiaDaSemana, string> = {
  MONDAY: "Segunda",
  TUESDAY: "Terça",
  WEDNESDAY: "Quarta",
  THURSDAY: "Quinta",
  FRIDAY: "Sexta",
  SATURDAY: "Sábado",
  SUNDAY: "Domingo",
};

const ORDEM: DiaDaSemana[] = [
  "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY",
];

/** `Date.getDay()` é domingo=0; a semana do contrato começa na segunda. */
export function diaDaData(data: Date): DiaDaSemana {
  return ORDEM[(data.getDay() + 6) % 7];
}

/**
 * O texto de uma faixa. As três formas vêm do contrato: fechado não leva
 * horário; `opens` igual a `closes` é 24 horas; `closes` antes de `opens` vira
 * a meia-noite — e aí a tela precisa dizer isso, senão "22:00 às 02:00" lê como
 * erro de digitação.
 *
 * Sempre no horário da loja (DEC-519).
 */
export function textoDaFaixa(faixa: FaixaDeHorario): string {
  if (faixa.closed) return "Fechado";
  const abre = faixa.opens ?? "";
  const fecha = faixa.closes ?? "";
  if (!abre || !fecha) return "Fechado";
  if (abre === fecha) return "24 horas";
  const viraODia = fecha < abre;
  return `${abre} às ${fecha}${viraODia ? " (vira o dia)" : ""}`;
}

/** As 7 linhas da semana, na ordem do contrato, no horário da loja, marcando o dia de hoje na loja. */
export function semanaParaExibir(
  horarios: HorariosDaLoja | null | undefined,
  agora: Date,
): { dia: DiaDaSemana; nome: string; texto: string; ehHoje: boolean }[] {
  if (!horarios?.configured) return [];
  const hojeDia = diaDaData(diaNaLoja(agora.getTime(), horarios.time_zone));
  const porDia = new Map(horarios.weekly.map((d) => [d.day, d]));
  return ORDEM.filter((d) => porDia.has(d)).map((dia) => ({
    dia,
    nome: NOME_DO_DIA[dia],
    texto: textoDaFaixa(porDia.get(dia)!),
    ehHoje: dia === hojeDia,
  }));
}

/** Data local em "YYYY-MM-DD" — o formato que o contrato usa. */
export function dataISO(data: Date): string {
  const mes = `${data.getMonth() + 1}`.padStart(2, "0");
  const dia = `${data.getDate()}`.padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}

/** O dia (do calendário da loja) já resolvido: a exceção da data ganha da regra da semana. */
export function horarioDeHoje(
  horarios: HorariosDaLoja | null | undefined,
  hoje: Date,
): DiaResolvido | null {
  if (!horarios?.configured) return null;
  const iso = dataISO(hoje);
  const doUpcoming = horarios.upcoming.find((d) => d.date === iso);
  if (doUpcoming) return doUpcoming;

  const excecao = horarios.exceptions.find((e) => e.date === iso);
  const dia = diaDaData(hoje);
  if (excecao) return { ...excecao, day: dia, exception: true };

  const daSemana = horarios.weekly.find((d) => d.day === dia);
  return daSemana ? { ...daSemana, date: iso, exception: false } : null;
}

/** A mesma faixa no relógio do celular: "08:00 às 17:00". `null` quando a hora é a mesma, ou é 24 horas. */
function faixaNoCelular(faixa: FaixaDeHorario, dia: Date, fuso: Fuso): string | null {
  const abre = instanteDaLoja(dia, faixa.opens, fuso);
  const fecha = instanteDaLoja(dia, faixa.closes, fuso);
  if (abre == null || fecha == null || abre === fecha || !horaDiferente(abre, fuso)) return null;
  return `${formatClockTime(new Date(abre))} às ${formatClockTime(new Date(fecha))}`;
}

/** "Hoje, 08:00 às 18:00" · "Fechada hoje". Sem semana definida, nada. Fusos diferentes: as duas horas (DEC-519). */
export function resumoDeHoje(
  horarios: HorariosDaLoja | null | undefined,
  agora: Date,
): string | null {
  const hoje = diaNaLoja(agora.getTime(), horarios?.time_zone);
  const dia = horarioDeHoje(horarios, hoje);
  if (!dia) return null;
  if (dia.closed) return "Fechada hoje";
  const celular = faixaNoCelular(dia, hoje, horarios?.time_zone);
  return `Hoje, ${textoDaFaixa(dia)}${celular ? ` (horário da loja) · ${celular} no seu celular` : ""}`;
}

/**
 * Quando reabre — o que a pessoa que chega fora do horário quer saber. Olha só
 * os dias JÁ RESOLVIDOS (`upcoming`), porque é neles que a exceção da data já
 * está aplicada: dizer "reabre sábado" por causa da regra da semana, num sábado
 * que o dono fechou por exceção, é pior que não dizer nada.
 */
export function proximaAbertura(
  horarios: HorariosDaLoja | null | undefined,
  agora: Date,
): string | null {
  if (!horarios?.configured) return null;
  const hoje = diaNaLoja(agora.getTime(), horarios.time_zone);
  const iso = dataISO(hoje);
  const proximo = horarios.upcoming.find((d) => d.date > iso && !d.closed && d.opens);
  if (!proximo) return null;
  const amanha = dataISO(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1));
  const [ano, mes, dia] = proximo.date.split("-").map(Number);
  const ms = instanteDaLoja(new Date(ano, mes - 1, dia), proximo.opens, horarios.time_zone);
  if (ms == null) return null;
  const quando = proximo.date === amanha ? "amanhã" : NOME_DO_DIA[proximo.day].toLowerCase();
  return `Reabre ${quando}, ${textoDaHora(ms, horarios.time_zone)}`;
}

/**
 * horario-na-listagem (CLI-24): o texto do card da loja fechada, a partir do `next_open` da listagem.
 * "Abre hoje, 09:00" / "Abre amanhã, 09:00" / "Abre quinta, 09:00". Sem horario publicado (ou valor
 * estragado), nada: inventar um horario seria pior do que omitir.
 */
export function textoDaProximaAbertura(
  proxima: { date: string; opens: string } | null | undefined,
  agora: Date,
  fuso?: Fuso,
): string | null {
  if (!proxima || typeof proxima.date !== "string" || typeof proxima.opens !== "string") return null;
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(proxima.date);
  const hora = /^(\d{2}):(\d{2})/.exec(proxima.opens);
  if (!partes || !hora) return null;
  const dia = new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
  const ms = instanteDaLoja(dia, proxima.opens, fuso);
  if (ms == null) return null;
  const hoje = diaNaLoja(agora.getTime(), fuso);
  const iso = dataISO(hoje);
  const amanha = dataISO(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1, 12));
  const quando =
    proxima.date === iso ? "hoje" : proxima.date === amanha ? "amanhã" : NOME_DO_DIA[diaDaData(dia)].toLowerCase();
  return `Abre ${quando}, ${textoDaHora(ms, fuso)}`;
}
