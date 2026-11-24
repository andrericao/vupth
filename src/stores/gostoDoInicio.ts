import type { ServiceType } from "@domain/establishment/types";

/**
 * O gosto escolhido na apresentação: a categoria que a pessoa disse procurar.
 *
 * Não é um `zustand` store porque ninguém precisa REAGIR a ele — é um recado de
 * mão única, do onboarding para o primeiro Início: guarda, o Início pega uma
 * vez e esquece. Se virasse preferência persistida, a pessoa abriria o app
 * amanhã com um filtro ligado que ela não pediu de novo (e o chip da Home
 * apareceria marcado sem explicação).
 */
export type CategoriaDoInicio = ServiceType | "ALL";

let gosto: CategoriaDoInicio = "ALL";

/** O onboarding guarda a escolha (ou "ALL" quando a pessoa seguiu sem escolher). */
export function guardarGostoDoInicio(categoria: CategoriaDoInicio): void {
  gosto = categoria === "ALL" ? "ALL" : categoria;
}

/**
 * O Início pega a escolha e apaga. Devolve "ALL" quando não houve escolha —
 * o chamador aplica o filtro só quando vale a pena.
 */
export function consumirGostoDoInicio(): CategoriaDoInicio {
  const lido = gosto;
  gosto = "ALL";
  return lido;
}

/** Só para teste: zera o recado entre um caso e outro. */
export function esquecerGostoDoInicio(): void {
  gosto = "ALL";
}
