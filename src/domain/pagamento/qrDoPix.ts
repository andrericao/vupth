import QRCode from 'qrcode';

// v-no-qr-do-cliente (DEC-538). Nas versoes 7 a 13 do QR ha um quadradinho de alinhamento bem no centro; com o "V"
// por cima dele, parte dos leitores nao le (medido com zbar). Da 14 a 20 o centro e livre: por isso o minimo 14.
const VERSAO_MINIMA = 14;
const ULTIMA_COM_O_CENTRO_LIVRE = 20;

export type QrDesenhado = { modulos: number; desenho: string; comV: boolean };

function criar(codigo: string) {
  const menor = QRCode.create(codigo, { errorCorrectionLevel: 'H' });
  return menor.version >= VERSAO_MINIMA
    ? menor
    : QRCode.create(codigo, { errorCorrectionLevel: 'H', version: VERSAO_MINIMA });
}

/** O QR do codigo "copia e cola", com 1 unidade por modulo. `comV`: o centro aceita a letra sem atrapalhar a leitura. */
export function matrizDoPix(codigo: string): QrDesenhado {
  const { version, modules } = criar(codigo);
  const n = modules.size;
  let desenho = '';
  for (let i = 0; i < n; i += 1)
    for (let j = 0; j < n; j += 1) {
      if (!modules.data[i * n + j]) continue;
      const de = j;
      while (j + 1 < n && modules.data[i * n + j + 1]) j += 1;
      desenho += `M${de} ${i}h${j + 1 - de}v1h-${j + 1 - de}z`;
    }
  return { modulos: n, desenho, comV: version <= ULTIMA_COM_O_CENTRO_LIVRE };
}
