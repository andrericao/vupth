import { useEffect, useMemo, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image, Modal, NativeModules, PanResponder, TouchableOpacity, TurboModuleRegistry, useWindowDimensions, View } from "react-native";
import { Box, Center, HStack, Text } from "@gluestack-ui/themed";

import type { FotoEscolhida, Recorte } from "@services/fotoDePerfil";
import { criarPartida, distancia, posicaoCentral, recorteDaPosicao, reposicionar, tamanhoCobrindo, toquesAtivos } from "@domain/foto/enquadramento";
import type { Enquadre } from "@domain/foto/enquadramento";
import { BarraDeStatusClara } from "@components/BarraDeStatusClara";

type Props = {
  foto: FotoEscolhida | null;
  /** Usar foto: o quadrado escolhido, em pixels da original (sem tamanho conhecido: undefined). */
  onUsar: (recorte: Recorte | undefined) => void;
  onCancelar: () => void;
  testID?: string;
  /** Injetável nos testes. Sem a prop: o gesture-handler real, se o build o tiver (senão, null: fica o PanResponder). */
  gh?: GestosNativos | null;
};

/** O que usamos do react-native-gesture-handler (zoom da foto, como no Partner). */
export type GestosNativos = {
  Gesture: { Pinch: () => Gesto; Pan: () => Gesto; Simultaneous: (...g: Gesto[]) => unknown };
  GestureDetector: React.ComponentType<{ gesture: never; children?: React.ReactNode }>;
  GestureHandlerRootView: React.ComponentType<{ style?: object; children?: React.ReactNode }>;
};
type Gesto = {
  runOnJS: (v: boolean) => Gesto;
  onBegin: (f: () => void) => Gesto;
  onUpdate: (f: (e: { scale: number; translationX: number; translationY: number }) => void) => Gesto;
  onFinalize: (f: () => void) => Gesto;
};

/**
 * O gesture-handler só serve se o build nativo o tiver: o APK anterior não tem o módulo e o app quebraria.
 * Sem ele, fica o PanResponder (arrasta e amplia, menos firme na pinça).
 */
export function carregarGestosNativos(
  nativo: unknown = TurboModuleRegistry.get("RNGestureHandlerModule") ?? NativeModules.RNGestureHandlerModule
): GestosNativos | null {
  try {
    if (!nativo) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("react-native-gesture-handler") as GestosNativos;
  } catch {
    return null;
  }
}

// foto-de-perfil (CLI-2): o "Ajuste a foto", como no Partner: tela escura, a foto num círculo, "Arraste para
// enquadrar no círculo", Cancelar e Usar foto. Só arrastar (a pinça pede o gesture-handler, que o Client não tem).
export function EnquadrarFoto({ foto, onUsar, onCancelar, testID = "foto", gh }: Props) {
  if (!foto) return null;
  // A chave troca o estado a cada foto nova (a posição volta ao meio, sem setState em efeito).
  return <Ajuste key={foto.uri} foto={foto} onUsar={onUsar} onCancelar={onCancelar} testID={testID} gh={gh} />;
}

function Ajuste({ foto, onUsar, onCancelar, testID, gh: ghInjetado }: { foto: FotoEscolhida; onUsar: Props["onUsar"]; onCancelar: () => void; testID: string; gh?: GestosNativos | null }) {
  const [gh] = useState(() => (ghInjetado === undefined ? carregarGestosNativos() : ghInjetado));
  const { width } = useWindowDimensions();
  // Os botões ficam acima da barra do sistema (navegação) e o título abaixo da barra de status.
  const insets = useSafeAreaInsets();
  const visor = Math.min(width - 32, 360);
  const conhecida = !!foto.width && !!foto.height;
  const tamanho = conhecida ? tamanhoCobrindo(foto.width!, foto.height!, visor) : { largura: visor, altura: visor };
  const [enquadre, setEnquadre] = useState<Enquadre>(() => ({ ...posicaoCentral(tamanho, visor), z: 1 }));

  // O que o gesto lê: sempre o estado mais novo (escrito em efeito, lido nos callbacks do gesto).
  // g: dedos do gesto, distância de partida, e a partida (x, y, z) e o arraste no momento em que ele (re)começou.
  const vivo = useRef({ enquadre, tamanho, visor, g: { dedos: 1, d0: 0, bx: 0, by: 0, partida: enquadre } });
  useEffect(() => {
    vivo.current = { ...vivo.current, enquadre, tamanho, visor };
  });

  // Os callbacks do PanResponder só rodam durante o gesto (nunca na renderização); a regra de refs não os distingue.
  // Um dedo arrasta; dois ampliam em torno do centro do visor. Ao mudar o número de dedos o gesto recomeça
  // (nova base), senão a foto pularia.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Ninguém leva o gesto no meio da pinça (o Modal do Android pode pedir o responder e a 2ª ponta se perde).
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        vivo.current.g = { dedos: 1, d0: 0, bx: 0, by: 0, partida: vivo.current.enquadre };
      },
      onPanResponderMove: (e, gs) => {
        const v = vivo.current;
        const toques = toquesAtivos(e as unknown as Parameters<typeof toquesAtivos>[0]);
        const dedos = toques.length >= 2 ? 2 : 1;
        const dist = dedos === 2 ? distancia(toques) || 1 : 0;
        if (dedos !== v.g.dedos) {
          v.g = { dedos, d0: dist, bx: gs.dx, by: gs.dy, partida: v.enquadre };
          return;
        }
        const nova = reposicionar(v.g.partida, dedos === 2 ? dist / v.g.d0 : 1, gs.dx - v.g.bx, gs.dy - v.g.by, v.tamanho, v.visor);
        v.enquadre = nova;
        setEnquadre(nova);
      },
    })
  );

  // Com o gesture-handler: pinça e arraste ao mesmo tempo. A partida (x, y, z) é tirada quando o primeiro gesto
  // começa, e cada quadro recalcula a partir dela.
  const [partida] = useState(criarPartida);
  useEffect(() => {
    partida.sincronizar(enquadre);
  }, [partida, enquadre]);
  const nativo = useMemo(() => {
    if (!gh) return null;
    // O estado novo chega a `vivo` pelo efeito acima (a cada renderização); aqui só se calcula e se grava.
    const aplicar = () => setEnquadre(partida.reposicionar(tamanho, visor));
    const pinca = gh.Gesture.Pinch()
      .runOnJS(true)
      .onBegin(partida.comecar)
      .onUpdate((e) => {
        partida.pinca(e.scale);
        aplicar();
      })
      .onFinalize(partida.terminar);
    const arraste = gh.Gesture.Pan()
      .runOnJS(true)
      .onBegin(partida.comecar)
      .onUpdate((e) => {
        partida.arrastar(e.translationX, e.translationY);
        aplicar();
      })
      .onFinalize(partida.terminar);
    return gh.Gesture.Simultaneous(pinca, arraste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gh, partida, tamanho.largura, tamanho.altura, visor]);

  const visorDaFoto = (comPan: boolean) => (
    <View
      testID={`${testID}-visor`}
      {...(comPan ? pan.panHandlers : {})}
      style={{ width: visor, height: visor, overflow: "hidden", borderRadius: visor / 2 }}
    >
      <Image
        source={{ uri: foto.uri }}
        testID={`${testID}-imagem`}
        style={{ position: "absolute", left: enquadre.x, top: enquadre.y, width: tamanho.largura * enquadre.z, height: tamanho.altura * enquadre.z }}
      />
    </View>
  );

  const usar = () => onUsar(conhecida ? recorteDaPosicao(vivo.current.enquadre, foto.width!, foto.height!, visor, vivo.current.enquadre.z) : undefined);

  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={onCancelar}>
      <BarraDeStatusClara />
      {/* tema-fixo: a tela do ajuste é um visor de foto, forest com texto branco nos dois temas (como no Partner) */}
      <Box flex={1} bg="$forest" alignItems="center" justifyContent="space-between" px="$4" style={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}>
        <Center mt="$10" gap="$1">
          {/* tema-fixo: titulo branco sobre o forest */}
          <Text fontFamily="$heading" fontSize="$lg" color="$white">
            Ajuste a foto
          </Text>
          <Text size="sm" color="$greenTint">
            Arraste e use dois dedos para ampliar
          </Text>
        </Center>

        {nativo && gh ? (
          <gh.GestureHandlerRootView style={{ width: visor, height: visor }}>
            <gh.GestureDetector gesture={nativo as never}>
              {visorDaFoto(false)}
            </gh.GestureDetector>
          </gh.GestureHandlerRootView>
        ) : (
          visorDaFoto(true)
        )}

        <HStack gap="$3" alignSelf="stretch" mb="$2">
          <TouchableOpacity
            onPress={onCancelar}
            accessibilityRole="button"
            testID={`${testID}-cancelar`}
            style={{ flex: 1 }}
          >
            {/* tema-fixo: contorno branco sobre o forest */}
            <Center py="$4" borderRadius="$xl" borderWidth="$2" borderColor="$white">
              {/* tema-fixo: texto branco sobre o forest */}
              <Text fontFamily="$heading" color="$white">
                Cancelar
              </Text>
            </Center>
          </TouchableOpacity>
          <TouchableOpacity onPress={usar} accessibilityRole="button" testID={`${testID}-usar`} style={{ flex: 1 }}>
            <Center py="$4" borderRadius="$xl" bg="$green">
              <Text fontFamily="$heading" color="$onGreen">
                Usar foto
              </Text>
            </Center>
          </TouchableOpacity>
        </HStack>
      </Box>
    </Modal>
  );
}
