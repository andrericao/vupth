import fs from 'fs';
import path from 'path';
import Svg, { G, Path } from 'react-native-svg';

import { QrDoPix } from '@components/QrDoPix';
import { lerQr, type Matriz } from '../utils/lerQr';
import { renderWithProviders } from '../utils/renderWithProviders';

// v-no-qr-do-cliente (DEC-538): o QR pronto, com o V por cima, tem de dar o mesmo Pix.
const ESTATICO =
  '00020126360014BR.GOV.BCB.PIX0114+5511999999999520400005303986540532.905802BR5907RICARDO6009SAO PAULO62070503***63041D3D';
const DO_ASAAS =
  '00020101021226820014br.gov.bcb.pix2560qrpix-h.exemplo.com/v2/cobv/3b1c7a54-0d5e-4e0f-9a3a-6f0f6f1c2d3e5204000053039865802BR5925VUPTH TECNOLOGIA DA INFOR6009SAO PAULO61080131010062070503***6304ABCD';
const CONTORNO = 42;

function desenho(codigo: string) {
  const t = renderWithProviders(<QrDoPix codigo={codigo} />);
  const [, contorno, letra] = t.UNSAFE_getAllByType(Path).map((p) => p.props);
  const v = t.UNSAFE_getAllByType(Svg).map((s) => s.props).find((s) => s.testID === 'qr-do-pix-v');
  const qr = t.UNSAFE_getAllByType(Svg)[0].props;
  const lado = Number(String(qr.viewBox).split(' ')[2]);
  const m: Matriz = Array.from({ length: lado }, () => Array(lado).fill(false));
  const d: string = t.UNSAFE_getAllByType(Path)[0].props.d;
  for (const [, j, i, q] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g))
    for (let k = 0; k < Number(q); k += 1) m[Number(i)][Number(j) + k] = true;
  const espelho = t.UNSAFE_queryAllByType(G).map((g) => g.props.transform).find(Boolean);
  return { espelho, m, lado, celula: qr.width / lado, contorno, letra, v };
}

/** Os modulos sob a caixa inteira do V (letra e contorno): mais do que ele cobre de verdade. */
function cobertos(lado: number, celula: number, caixa: number): [number, number][] {
  const meio = (lado * celula) / 2;
  const de = Math.floor((meio - caixa / 2) / celula);
  const ate = Math.ceil((meio + caixa / 2) / celula);
  const r: [number, number][] = [];
  for (let i = de; i < ate; i += 1) for (let j = de; j < ate; j += 1) r.push([i, j]);
  return r;
}

describe('QrDoPix', () => {
  it.each([
    ['do profissional', ESTATICO],
    ['do Asaas', DO_ASAAS],
  ])('Pix %s: lido com o V por cima, o código é o mesmo', (_nome, codigo) => {
    const { m, lado, celula, v } = desenho(codigo);
    expect(lerQr(m)).toBe(codigo);
    // Da versao 14 a 20 nao ha quadradinho de alinhamento no centro; com ele sob o V, a libzbar nao lia.
    const versao = (lado - 17) / 4;
    expect(versao).toBeGreaterThanOrEqual(14);
    expect(versao).toBeLessThanOrEqual(20);
    const sob = cobertos(lado, celula, Number(v?.width));
    expect(sob.length).toBeGreaterThan(100);
    expect(sob.length / (lado * lado)).toBeLessThan(0.2);
    // Tudo apagado, tudo escuro e, o pior caso, tudo trocado.
    for (const troca of [() => false, () => true, (x: boolean) => !x]) {
      const com = m.map((l) => [...l]);
      for (const [i, j] of sob) com[i][j] = troca(com[i][j]);
      expect(com).not.toEqual(m);
      expect(lerQr(com)).toBe(codigo);
    }
  });

  it('código que só cabe em versão com o centro ocupado: sai sem o V, e a leitura segue', () => {
    const longo = `${DO_ASAAS}${'x'.repeat(250)}`;
    const { m, lado, v } = desenho(longo);
    expect((lado - 17) / 4).toBeGreaterThan(20);
    expect(v).toBeUndefined();
    expect(lerQr(m)).toBe(longo);
  });

  it('o leitor do teste recusa um QR estragado além da correção', () => {
    const { m, lado } = desenho(ESTATICO);
    const ruim = m.map((l, i) => l.map((x, j) => (i > 8 && j > 8 && i < lado - 9 ? !x : x)));
    expect(() => lerQr(ruim)).toThrow(/ilegivel/);
  });

  it('o V é o da marca, sem placa: só a letra e o contorno branco dela', () => {
    const { contorno, letra, espelho } = desenho(ESTATICO);
    const marca = fs.readFileSync(path.resolve(__dirname, '../../../assets/marca/v.svg'), 'utf8');
    expect(letra.d).toBe(/ d="([^"]+)"/.exec(marca)?.[1]);
    // DEC-546: riscos a esquerda, o mesmo espelho do arquivo.
    expect(marca).toContain(`<g transform="${espelho}">`);
    expect(contorno).toMatchObject({ d: letra.d, fill: '#FFFFFF', stroke: '#FFFFFF', strokeWidth: CONTORNO });
  });

  it('quem usa leitor de tela ouve o que é a imagem', () => {
    const t = renderWithProviders(<QrDoPix codigo={ESTATICO} />);
    expect(t.getByLabelText('QR Code do Pix')).toBeTruthy();
  });
});
