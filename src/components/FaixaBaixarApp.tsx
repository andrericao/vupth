import { useState } from "react";
import { Linking, TouchableOpacity } from "react-native";
import { HStack, Text } from "@gluestack-ui/themed";

import { ehNavegador } from "@utils/ehNavegador";
import { APK_NO_AR, ehAndroid, ehIOS, linkDeAbrirNoApp, linkDeBaixar, lojaDoLink } from "@domain/divulgacao";
import { copiarTexto } from "@utils/copiar";
import { raizDoSite } from "@routes/linking";
import { API_ENV } from "@services/api";
import { fs } from "@stores/fonteStore";

const CHAVE = "vupth.faixaBaixarApp.fechada";

/** Largura que a frase "O VUPTH é melhor no app." pede antes de os botões passarem para a linha de baixo. */
export const LARGURA_MINIMA_DA_FRASE = 120;

// O navegador pode negar o localStorage (aba anonima, dados bloqueados): ai a
// faixa so volta na proxima visita, sem quebrar nada.
function fechadaAntes(): boolean {
  try {
    return globalThis.localStorage?.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
}

function lembrarFechada() {
  try {
    globalThis.localStorage?.setItem(CHAVE, "1");
  } catch {
    // sem armazenamento: so nesta visita
  }
}

/**
 * Faixa do link-de-divulgacao (Andre, 05/10): em toda visita na web, "Baixar o
 * app" ou "Continuar na web", como no mercado. "Continuar" fecha e nao volta.
 * No iPhone nao aparece (nao ha app para iOS); no app, nunca.
 */
export function FaixaBaixarApp({ apkNoAr = APK_NO_AR }: { apkNoAr?: boolean }) {
  const [fechada, setFechada] = useState(fechadaAntes);

  if (!ehNavegador() || !apkNoAr || fechada) return null;
  if (ehIOS(globalThis.navigator?.userAgent)) return null;

  function continuar() {
    lembrarFechada();
    setFechada(true);
  }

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
        <TouchableOpacity onPress={continuar} accessibilityRole="button" testID="continuar-na-web">
          {/* tema-fixo: branco sobre a faixa forest, nos dois temas */}
          <Text color="$white" fontSize={fs(13)}>
            Continuar na web
          </Text>
        </TouchableOpacity>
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
          onPress={() => levarOLink(linkDeBaixar(raizDoSite(API_ENV)))}
          accessibilityRole="button"
          testID="baixar-o-app"
        >
          <HStack bg="$brandGreen" borderRadius="$full" px={14} py={6}>
            <Text color="$onGreen" fontFamily="$heading" fontSize={fs(13)}>
              Baixar o app
            </Text>
          </HStack>
        </TouchableOpacity>
      </HStack>
    </HStack>
  );
}
