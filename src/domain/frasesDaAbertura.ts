import AsyncStorage from "@react-native-async-storage/async-storage";

// abertura-frases-esboco (CLI-23, DEC-240) e frases-abertura-27-11 (DEC-246/247): as frases da abertura sao as do
// Andre, nesta ordem (as novas primeiro; o slogan da DEC-246 entra no lugar do "Vupth, tempo de qualidade..."). Lista em arquivo
// unico: so entra frase nova com o Andre. Cada frase diz qual palavra leva o marca-texto (`marca`).
export type DicaDaAbertura = { texto: string; marca: string };

// abertura-sem-punicao (DEC-235): durante o teste, nenhuma dica sobre multa, bloqueio, cobranca ou punicao.
// Para religar depois do teste: mover a dica de DICAS_ADIADAS para DICAS_DA_ABERTURA (o teste de dominio
// confere que a lista ativa nao fala disso).
export const DICAS_DA_ABERTURA: readonly DicaDaAbertura[] = [
  { texto: "Entre na fila do seu estabelecimento de casa ou do trabalho", marca: "casa" },
  { texto: "Tempo sem fila. Tempo pra vida", marca: "vida" },
  { texto: "Troque de lugar caso não consiga chegar a tempo", marca: "lugar" },
  { texto: "Fique atento à disponibilidade de vagas caso algum cliente na fila desista", marca: "vagas" },
  { texto: "Seu feedback é importante, nos ajude a melhorar", marca: "feedback" },
  { texto: "Consulte promoções em configurações", marca: "promoções" },
];

/** Dicas aprovadas que ficam fora da abertura durante o teste (DEC-235). Nao entram no sorteio. */
export const DICAS_ADIADAS: readonly DicaDaAbertura[] = [
  { texto: "Pagou a multa? Seu acesso à fila volta na hora.", marca: "multa" },
];

/** Tema proibido na abertura durante o teste: multa, bloqueio, cobranca, punicao. */
export const TEMA_PROIBIDO_NA_ABERTURA = /multa|bloque|cobran|cobrar|puni|penalidade/i;

export type PartesDaDica = {
  antes: string;
  marca: string;
  depois: string;
  /** Ha um espaco de folga do marca-texto antes da palavra (ele toma o espaco que separava a palavra). */
  folgaAntes: boolean;
  /** Idem, depois da palavra. Palavra seguida de pontuacao ou no fim da frase nao tem folga depois. */
  folgaDepois: boolean;
};

/** A frase separada em [antes, palavra marcada, depois]. Marca que nao esta na frase: a ultima palavra. */
export function partesDaDica(dica: DicaDaAbertura): PartesDaDica {
  let i = dica.texto.indexOf(dica.marca);
  let marca = dica.marca;
  if (i < 0 || !marca) {
    i = dica.texto.lastIndexOf(" ") + 1;
    marca = dica.texto.slice(i);
  }
  let antes = dica.texto.slice(0, i);
  let depois = dica.texto.slice(i + marca.length);
  const folgaAntes = antes.endsWith(" ");
  const folgaDepois = depois.startsWith(" ");
  if (folgaAntes) antes = antes.slice(0, -1);
  if (folgaDepois) depois = depois.slice(1);
  return { antes, marca, depois, folgaAntes, folgaDepois };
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
