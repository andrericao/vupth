import { useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { matrizDoPix } from "@domain/pagamento/qrDoPix";
import { useTema } from "@hooks/useTema";

// tema-fixo: QR escuro sobre branco nos dois temas; o leitor do banco nao le o codigo invertido.
const FUNDO_DO_QR = "#FFFFFF";
const MARGEM = 12;
/** O que o modal tira da largura da tela: 24 fora e 22 dentro, de cada lado. */
const BORDAS_DO_MODAL = 2 * (24 + 22);
const LADO = 208;
/** O V do mockup aprovado: 7 de 33 modulos. */
const PARTE_DO_V = 7 / 33;
/** O contorno branco que apaga so os quadradinhos atras da letra, na medida do viewBox. */
const CONTORNO = 42;
// O mesmo desenho e o mesmo espelho de assets/marca/v.svg: riscos a esquerda, no caimento do italico (DEC-546).
const ESPELHO = "matrix(-1 0 -0.176327 1 350.687413 0)";
const V_DA_MARCA =
  "M1.14 0.01 L0.00 1.15 L19.49 38.15 L76.80 152.15 L128.84 254.15 L130.14 255.59 L172.85 168.15 L175.14 165.78 L177.14 164.82 L189.14 163.46 L190.64 161.15 L190.54 159.15 L188.14 156.98 L165.14 156.47 L162.97 155.15 L162.48 152.15 L164.14 149.87 L168.14 148.85 L186.14 147.88 L187.89 147.15 L189.46 145.15 L188.64 142.15 L186.14 140.83 L168.14 140.58 L165.62 138.15 L166.14 135.27 L170.14 133.01 L217.14 132.91 L219.14 131.84 L220.32 130.15 L219.58 127.15 L217.14 125.65 L189.14 125.48 L186.14 124.29 L185.38 121.15 L187.14 118.80 L191.14 117.85 L200.14 117.66 L202.47 116.15 L203.27 114.15 L202.38 112.15 L200.14 110.75 L183.14 110.40 L180.90 109.15 L180.24 107.15 L180.66 105.15 L182.14 103.85 L184.14 103.48 L238.14 103.48 L240.45 102.15 L241.53 100.15 L240.48 97.15 L238.14 96.08 L192.14 95.33 L190.14 93.93 L189.46 92.15 L189.78 90.15 L192.14 88.26 L194.14 87.70 L217.14 87.51 L219.14 86.67 L220.53 85.15 L220.38 82.15 L219.14 80.81 L217.14 80.31 L186.14 79.94 L184.14 79.34 L182.98 78.15 L182.71 75.15 L185.14 72.86 L187.14 72.49 L252.14 72.49 L255.36 70.15 L255.45 67.15 L254.14 65.67 L252.14 64.98 L215.14 64.73 L213.14 64.16 L211.85 63.15 L211.32 61.15 L211.81 59.15 L213.14 57.97 L227.14 56.58 L229.25 54.15 L229.01 52.15 L228.14 50.80 L226.14 49.86 L206.14 49.55 L203.81 48.15 L203.17 46.15 L203.78 44.15 L205.14 42.90 L207.14 42.44 L302.14 42.43 L304.14 41.53 L305.62 39.15 L304.42 36.15 L302.14 35.12 L220.14 34.58 L216.14 33.45 L214.98 32.15 L214.58 30.15 L215.41 28.15 L217.14 26.66 L220.14 25.82 L255.14 25.68 L256.93 25.15 L258.38 24.15 L259.26 22.15 L258.14 19.40 L255.14 18.28 L243.14 17.58 L240.90 15.15 L240.90 13.15 L242.14 11.31 L246.14 9.59 L281.14 8.59 L283.29 7.15 L284.57 4.15 L283.14 1.21 L281.14 0.01 L217.14 0.00 L210.14 1.77 L204.14 4.75 L197.69 10.15 L192.86 17.15 L131.14 156.95 L129.84 156.15 L73.31 18.15 L69.37 11.15 L65.14 6.81 L61.14 3.90 L54.14 0.95 L49.14 0.03 Z M257.14 96.93 L255.77 98.15 L255.48 101.15 L258.14 103.51 L267.14 103.49 L269.63 101.15 L269.39 98.15 L267.14 96.64 Z";

/**
 * v-no-qr-do-cliente (DEC-538): o QR do Pix com o "V" da marca no centro, sem placa. A correcao de erro H
 * devolve o que a letra cobre; os tres cantos ficam livres. Sem versao que deixe o centro livre, sai sem o V.
 */
export function QrDoPix({ codigo }: { codigo: string }) {
  const { cores } = useTema();
  const { width } = useWindowDimensions();
  const { modulos, desenho, comV } = useMemo(() => matrizDoPix(codigo), [codigo]);
  const lado = Math.min(LADO, width - BORDAS_DO_MODAL - 2 * MARGEM);
  // A caixa cresce com o contorno; a letra segue com 7/33 do lado.
  const v = lado * PARTE_DO_V * (398.69 / 350.69);
  return (
    <View
      testID="qr-do-pix"
      accessible
      accessibilityRole="image"
      accessibilityLabel="QR Code do Pix"
      style={{ alignSelf: "center", padding: MARGEM, backgroundColor: FUNDO_DO_QR, borderRadius: 12 }}
    >
      <Svg width={lado} height={lado} viewBox={`0 0 ${modulos} ${modulos}`}>
        <Path testID="qr-do-pix-modulos" d={desenho} fill={cores.forest} />
      </Svg>
      {comV && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
          <Svg testID="qr-do-pix-v" width={v} height={v} viewBox="-24 -21 398.69 297.59">
            <G transform={ESPELHO}>
              <Path d={V_DA_MARCA} fill={FUNDO_DO_QR} stroke={FUNDO_DO_QR} strokeWidth={CONTORNO} strokeLinejoin="round" />
              <Path d={V_DA_MARCA} fill={cores.forest} fillRule="evenodd" />
            </G>
          </Svg>
        </View>
      )}
    </View>
  );
}
