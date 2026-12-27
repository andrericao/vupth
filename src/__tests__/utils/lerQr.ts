/* eslint-disable @typescript-eslint/no-require-imports */
// Leitor de QR para teste: le os modulos desenhados, desfaz a mascara, corrige com Reed-Solomon e devolve o texto.
// So as tabelas da norma vem da biblioteca `qrcode`; a correcao e a leitura sao daqui.
const GF = require('qrcode/lib/core/galois-field');
const EC = require('qrcode/lib/core/error-correction-code');
const { getSymbolTotalCodewords } = require('qrcode/lib/core/utils');
const Alinhamento = require('qrcode/lib/core/alignment-pattern');
const Formato = require('qrcode/lib/core/format-info');
const Nivel = require('qrcode/lib/core/error-correction-level');

export type Matriz = boolean[][];
const NIVEIS: Record<number, 'L' | 'M' | 'Q' | 'H'> = { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' };

const MASCARAS: ((i: number, j: number) => boolean)[] = [
  (i, j) => (i + j) % 2 === 0,
  (i) => i % 2 === 0,
  (_i, j) => j % 3 === 0,
  (i, j) => (i + j) % 3 === 0,
  (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
  (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
  (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
  (i, j) => (((i * j) % 3) + ((i + j) % 2)) % 2 === 0,
];

const inverso = (a: number): number => GF.exp(255 - GF.log(a));
/** Polinomio com o menor grau primeiro. */
const valor = (p: number[], x: number): number => p.reduceRight((s, c) => GF.mul(s, x) ^ c, 0);

/** Corrige o bloco (dados + correcao); lanca se houver mais erros do que a norma corrige. */
export function corrigir(bloco: number[], nc: number): number[] {
  const n = bloco.length;
  const r = [...bloco].reverse(); // r[k] = coeficiente de x^k
  const sindromes = Array.from({ length: nc }, (_, i) => valor(r, GF.exp(i)));
  if (sindromes.every((s) => s === 0)) return bloco;
  // Berlekamp-Massey
  let c = [1];
  let b = [1];
  let L = 0;
  let m = 1;
  let bb = 1;
  for (let k = 0; k < nc; k += 1) {
    let d = sindromes[k];
    for (let i = 1; i <= L; i += 1) d ^= GF.mul(c[i] ?? 0, sindromes[k - i]);
    if (d === 0) {
      m += 1;
      continue;
    }
    const antes = [...c];
    const f = GF.mul(d, inverso(bb));
    b.forEach((coef, i) => {
      c[i + m] = (c[i + m] ?? 0) ^ GF.mul(f, coef);
    });
    c = Array.from(c, (x) => x ?? 0);
    if (2 * L <= k) {
      L = k + 1 - L;
      b = antes;
      bb = d;
      m = 1;
    } else {
      m += 1;
    }
  }
  const posicoes = Array.from({ length: n }, (_, k) => k).filter((k) => valor(c, GF.exp((255 - k) % 255)) === 0);
  if (L > nc / 2 || posicoes.length !== L) throw new Error('QR ilegivel: erros demais no bloco');
  // Forney
  const omega = Array.from({ length: nc }, (_, k) =>
    c.reduce((s, coef, i) => (i <= k ? s ^ GF.mul(coef, sindromes[k - i]) : s), 0),
  );
  const derivada = c.map((coef, i) => (i % 2 ? coef : 0)).slice(1);
  for (const k of posicoes) {
    const xInv = GF.exp((255 - k) % 255);
    r[k] ^= GF.mul(GF.exp(k), GF.mul(valor(omega, xInv), inverso(valor(derivada, xInv))));
  }
  if (!Array.from({ length: nc }, (_, i) => valor(r, GF.exp(i))).every((s) => s === 0)) throw new Error('QR ilegivel');
  return r.reverse();
}

function reservado(n: number, versao: number): Matriz {
  const f: Matriz = Array.from({ length: n }, () => Array(n).fill(false));
  const pinta = (i0: number, j0: number, a: number, l: number) => {
    for (let i = i0; i < i0 + a; i += 1) for (let j = j0; j < j0 + l; j += 1) f[i][j] = true;
  };
  pinta(0, 0, 9, 9);
  pinta(0, n - 8, 9, 8);
  pinta(n - 8, 0, 8, 9);
  pinta(6, 0, 1, n);
  pinta(0, 6, n, 1);
  for (const [i, j] of Alinhamento.getPositions(versao)) pinta(i - 2, j - 2, 5, 5);
  if (versao >= 7) {
    pinta(0, n - 11, 6, 3);
    pinta(n - 11, 0, 3, 6);
  }
  return f;
}

export function lerQr(m: Matriz): string {
  const n = m.length;
  const versao = (n - 17) / 4;
  // Formato: os 15 bits ao lado do canto de cima, a esquerda.
  let bits = 0;
  for (let i = 0; i < 15; i += 1) {
    const linha = i < 6 ? i : i < 8 ? i + 1 : n - 15 + i;
    if (m[linha][8]) bits |= 1 << i;
  }
  let nivel: 'L' | 'M' | 'Q' | 'H' | undefined;
  let mascara = -1;
  for (const [bit, letra] of Object.entries(NIVEIS))
    for (let k = 0; k < 8; k += 1)
      if (Formato.getEncodedBits({ bit: Number(bit) }, k) === bits) {
        nivel = letra;
        mascara = k;
      }
  if (!nivel) throw new Error('QR ilegivel: formato');
  const fixo = reservado(n, versao);
  const lidos: number[] = [];
  let sobe = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let k = 0; k < n; k += 1) {
      const i = sobe ? n - 1 - k : k;
      for (const j of [col, col - 1]) if (!fixo[i][j]) lidos.push(m[i][j] !== MASCARAS[mascara](i, j) ? 1 : 0);
    }
    sobe = !sobe;
  }
  const total: number = getSymbolTotalCodewords(versao);
  const palavras = Array.from({ length: total }, (_, k) => parseInt(lidos.slice(k * 8, k * 8 + 8).join(''), 2));
  const ecl = Nivel[nivel]; // a tabela compara o objeto, nao o numero
  const blocos: number = EC.getBlocksCount(versao, ecl);
  const nc: number = EC.getTotalCodewordsCount(versao, ecl) / blocos;
  const longos = total % blocos;
  const curto = Math.floor(total / blocos) - nc;
  const tamanho = (b: number) => curto + (b >= blocos - longos ? 1 : 0);
  const partes: number[][] = Array.from({ length: blocos }, () => []);
  let p = 0;
  for (let k = 0; k <= curto; k += 1) for (let b = 0; b < blocos; b += 1) if (k < tamanho(b)) partes[b].push(palavras[p++]);
  for (let k = 0; k < nc; k += 1) for (let b = 0; b < blocos; b += 1) partes[b].push(palavras[p++]);
  const dados = partes.flatMap((bloco, b) => corrigir(bloco, nc).slice(0, tamanho(b)));
  const fluxo = dados.map((x) => x.toString(2).padStart(8, '0')).join('');
  return texto(fluxo, versao);
}

function texto(fluxo: string, versao: number): string {
  const ALFA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  const faixa = versao < 10 ? 0 : versao < 27 ? 1 : 2;
  let p = 0;
  const pega = (q: number) => parseInt(fluxo.slice(p, (p += q)), 2);
  const bytes: number[] = [];
  const poe = (s: string) => bytes.push(...Buffer.from(s));
  while (p + 4 <= fluxo.length) {
    const modo = pega(4);
    if (modo === 0) break;
    if (modo === 1) {
      let q = pega([10, 12, 14][faixa]);
      for (; q > 0; q -= 3) {
        const d = Math.min(q, 3);
        poe(String(pega([0, 4, 7, 10][d])).padStart(d, '0'));
      }
    } else if (modo === 2) {
      let q = pega([9, 11, 13][faixa]);
      for (; q > 1; q -= 2) {
        const par = pega(11);
        poe(ALFA[Math.floor(par / 45)] + ALFA[par % 45]);
      }
      if (q === 1) poe(ALFA[pega(6)]);
    } else if (modo === 4) {
      const q = pega([8, 16, 16][faixa]);
      for (let k = 0; k < q; k += 1) bytes.push(pega(8));
    } else {
      throw new Error(`QR ilegivel: modo ${modo}`);
    }
  }
  return Buffer.from(bytes).toString('utf8');
}
