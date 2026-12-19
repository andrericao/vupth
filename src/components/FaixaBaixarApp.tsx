import { useState } from "react";
import { Image, Linking, TouchableOpacity } from "react-native";
import { HStack, Icon, Text } from "@gluestack-ui/themed";
import { X } from "lucide-react-native";

import { ehNavegador } from "@utils/ehNavegador";
import { APP_NO_AR, LINK_DA_PLAY, ehAndroid, ehIOS, linkDeAbrirNoApp, lojaDoLink } from "@domain/divulgacao";
import { copiarTexto } from "@utils/copiar";
import { raizDoSite } from "@routes/linking";
import { API_ENV } from "@services/api";
import { fs } from "@stores/fonteStore";
import iconeDaPlay from "@assets/google-play-icone.png";

/** Largura que a frase "O VUPTH é melhor no app." pede antes de os botões passarem para a linha de baixo. */
export const LARGURA_MINIMA_DA_FRASE = 120;

/**
 * Faixa do link-de-divulgacao (Andre, 05/10): em toda visita na web, oferece o app. faixa-baixar-app-play (André,
 * 18/12): leva a Google Play e fecha no X, so ate o proximo carregamento da pagina (nada fica gravado).
 * No iPhone nao aparece (nao ha app para iOS); no app, nunca.
 */
export function FaixaBaixarApp({ appNoAr = APP_NO_AR }: { appNoAr?: boolean }) {
  const [fechada, setFechada] = useState(false);

  if (!ehNavegador() || !appNoAr || fechada) return null;
  if (ehIOS(globalThis.navigator?.userAgent)) return null;

  // Com o app instalado, abre nele; so o app de producao recebe estes links.
  const podeAbrir = API_ENV === "prod" && ehAndroid(globalThis.navigator?.userAgent);

  // O link da loja segue na area de transferencia para o app recem-instalado.
  async function levarOLink(destino: string) {
    const pagina = globalThis.location?.href ?? "";
    if (lojaDoLink(pagina, raizDoSite(API_ENV))) await copiarTexto(pagina);
    await Linking.openURL(destino);
  }

  // A faixa e uma peca de divulgacao da marca: forest com texto branco e o botao
  // green, os mesmos nos dois temas. Nao e a surface do escuro nem o textPrimary
  // dele: o texto branco sobre o forest nao troca com o tema.
  //
  // Em tela estreita a linha QUEBRA em duas em vez de espremer a frase: a mensagem pede ao menos LARGURA_MINIMA_DA_FRASE
  // e os dois botoes andam juntos (um grupo so), entao quando nao cabem lado a lado os botoes descem. Antes a frase
  // dividia a linha (`flex={1}`, base 0) com os botoes e, a 320 px, ficava numa coluna de ~50 px: "O / VUPTH / é / melhor
  // / no app.". Os dois botoes tambem quebram entre si quando nem eles cabem juntos (tela no minimo com a letra no maior passo).
  return (
    // tema-fixo: faixa forest da divulgacao, a mesma nos dois temas
    <HStack bg="$forest" px={16} py={10} gap="$3" alignItems="center" flexWrap="wrap" testID="faixa-baixar-app">
      {/* tema-fixo: branco sobre a faixa forest, nos dois temas */}
      <Text flexGrow={1} flexShrink={1} flexBasis={LARGURA_MINIMA_DA_FRASE} color="$white" fontSize={fs(13)}>
        O VUPTH é melhor no app.
      </Text>
      <HStack
        gap="$3"
        alignItems="center"
        justifyContent="flex-end"
        flexWrap="wrap"
        flexShrink={1}
        maxWidth="100%"
        marginLeft="auto"
        testID="faixa-baixar-app-botoes"
      >
        {podeAbrir && (
          <TouchableOpacity
            onPress={() => levarOLink(linkDeAbrirNoApp(globalThis.location?.href ?? "", raizDoSite(API_ENV)))}
            accessibilityRole="button"
            testID="abrir-no-app"
          >
            {/* tema-fixo: branco sobre a faixa forest, nos dois temas */}
            <Text color="$white" fontSize={fs(13)}>
              Abrir no app
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => levarOLink(LINK_DA_PLAY)}
          accessibilityRole="link"
          accessibilityLabel="Baixar o VUPTH no Google Play"
          testID="baixar-o-app"
        >
          <HStack bg="$brandGreen" borderRadius="$full" px={14} py={6} gap="$2" alignItems="center">
            <Image source={iconeDaPlay} style={{ width: 18, height: 18 }} testID="icone-da-play" />
            <Text color="$onGreen" fontFamily="$heading" fontSize={fs(13)}>
              Baixar no Google Play
            </Text>
          </HStack>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setFechada(true)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
          testID="fechar-faixa-baixar-app"
        >
          {/* tema-fixo: branco sobre a faixa forest, nos dois temas */}
          <Icon as={X} size="sm" color="$white" />
        </TouchableOpacity>
      </HStack>
    </HStack>
  );
}
