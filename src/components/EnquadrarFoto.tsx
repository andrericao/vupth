import { useEffect, useRef, useState } from "react";
import { Image, Modal, PanResponder, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { Box, Center, HStack, Text } from "@gluestack-ui/themed";

import type { FotoEscolhida, Recorte } from "@services/fotoDePerfil";
import { distancia, posicaoCentral, recorteDaPosicao, reposicionar, tamanhoCobrindo, toquesAtivos } from "@domain/foto/enquadramento";
import type { Enquadre } from "@domain/foto/enquadramento";

type Props = {
  foto: FotoEscolhida | null;
  /** Usar foto: o quadrado escolhido, em pixels da original (sem tamanho conhecido: undefined). */
  onUsar: (recorte: Recorte | undefined) => void;
  onCancelar: () => void;
  testID?: string;
};

// foto-de-perfil (CLI-2): o "Ajuste a foto", como no Partner: tela escura, a foto num círculo, "Arraste para
// enquadrar no círculo", Cancelar e Usar foto. Só arrastar (a pinça pede o gesture-handler, que o Client não tem).
export function EnquadrarFoto({ foto, onUsar, onCancelar, testID = "foto" }: Props) {
  if (!foto) return null;
  // A chave troca o estado a cada foto nova (a posição volta ao meio, sem setState em efeito).
  return <Ajuste key={foto.uri} foto={foto} onUsar={onUsar} onCancelar={onCancelar} testID={testID} />;
}

function Ajuste({ foto, onUsar, onCancelar, testID }: { foto: FotoEscolhida; onUsar: Props["onUsar"]; onCancelar: () => void; testID: string }) {
  const { width } = useWindowDimensions();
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

  const usar = () => onUsar(conhecida ? recorteDaPosicao(vivo.current.enquadre, foto.width!, foto.height!, visor, vivo.current.enquadre.z) : undefined);

  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={onCancelar}>
      {/* tema-fixo: a tela do ajuste é um visor de foto, forest com texto branco nos dois temas (como no Partner) */}
      <Box flex={1} bg="$forest" alignItems="center" justifyContent="space-between" p="$4">
        <Center mt="$10" gap="$1">
          {/* tema-fixo: titulo branco sobre o forest */}
          <Text fontFamily="$heading" fontSize="$lg" color="$white">
            Ajuste a foto
          </Text>
          <Text size="sm" color="$greenTint">
            Arraste e use dois dedos para ampliar
          </Text>
        </Center>

        <View
          testID={`${testID}-visor`}
          {...pan.panHandlers}
          style={{ width: visor, height: visor, overflow: "hidden", borderRadius: visor / 2 }}
        >
          <Image
            source={{ uri: foto.uri }}
            testID={`${testID}-imagem`}
            style={{ position: "absolute", left: enquadre.x, top: enquadre.y, width: tamanho.largura * enquadre.z, height: tamanho.altura * enquadre.z }}
          />
        </View>

        <HStack gap="$3" alignSelf="stretch" mb="$6">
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
