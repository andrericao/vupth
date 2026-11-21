import AsyncStorage from "@react-native-async-storage/async-storage";

// abertura-dicas (CLI-23, DEC-230/232): dicas da abertura, as do mockup aprovado pelo Andre (fontes/client/mockups-abertura-3).
// Lista em arquivo unico: so entra dica nova com o Andre. O titulo ganha o marca-texto na ULTIMA palavra.
export type DicaDaAbertura = { titulo: string; corpo: string };

export const DICAS_DA_ABERTURA: readonly DicaDaAbertura[] = [
  { titulo: "Entre na fila de casa", corpo: "e chegue só na sua vez." },
  { titulo: "Avise e troque o turno", corpo: "se o horário apertar, sem perder o lugar." },
  { titulo: "Pagou a multa?", corpo: "Seu acesso à fila volta na hora." },
  { titulo: "Peça a vez no balcão", corpo: "sem formulário: é só tocar em Entrar na fila." },
];

/** O titulo separado em [inicio, ultima palavra]: a ultima leva o marca-texto. */
export function partesDoTitulo(titulo: string): [string, string] {
  const i = titulo.lastIndexOf(" ");
  return i < 0 ? ["", titulo] : [titulo.slice(0, i + 1), titulo.slice(i + 1)];
}

const CHAVE = "vupth:abertura:frase";

/** Dica da abertura de numero `n` (rotacao: a cada abertura, a seguinte). */
export function dicaDaAbertura(n: number): DicaDaAbertura {
  const total = DICAS_DA_ABERTURA.length;
  return DICAS_DA_ABERTURA[((Math.floor(n) % total) + total) % total];
}

/**
 * Le o contador desta abertura, grava o proximo e devolve a dica. Nunca rejeita: sem armazenamento, a
 * primeira dica — a abertura nao espera por isso.
 */
export async function sortearDicaDaAbertura(): Promise<DicaDaAbertura> {
  let n = 0;
  try {
    const salvo = await AsyncStorage.getItem(CHAVE);
    const lido = salvo == null ? 0 : parseInt(salvo, 10);
    n = Number.isFinite(lido) ? lido : 0;
    await AsyncStorage.setItem(CHAVE, String((n + 1) % DICAS_DA_ABERTURA.length));
  } catch {
    n = 0;
  }
  return dicaDaAbertura(n);
}
