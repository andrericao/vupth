import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VStack, HStack, Text, Box, Center, ScrollView } from "@gluestack-ui/themed";
import { Users } from "lucide-react-native";

import { goToLoginAfterOnboarding } from "@routes/navigationRef";
import { Button } from "@components/Button";
import { BotaoTermos, LinksLegais } from "@components/LinksLegais";
import { BrandMark } from "@components/BrandMark";
import { VersaoDoApp } from "@components/VersaoDoApp";
import { useFirstRunStore } from "@stores/firstRunStore";
import { useEstablishments } from "@hooks/useEstablishments";
import { isEffectivelyOpen } from "@domain/establishment/types";
import { fs } from "@stores/fonteStore";
import { bordasDaEntrada } from "@utils/bordasDaEntrada";

// O piso das bordas (insets zeradas na primeira abertura) mora em
// @utils/bordasDaEntrada: a tela 10 tambem fica fora do navegador e usa o mesmo.
export { bordasDaEntrada, PISO_BARRA_DE_NAVEGACAO } from "@utils/bordasDaEntrada";

/**
 * Abertura do app na PRIMEIRA vez (Pencil CLIENT · 02 Onboarding).
 *
 * Uma tela so, nao um carrossel: o que a pessoa precisa saber pra decidir cabe
 * em uma frase, e cada passo a mais e uma chance de desistir antes de ver o
 * produto.
 */
export function Onboarding() {
  const markOnboardingSeen = useFirstRunStore((s) => s.markOnboardingSeen);
  const { top, bottom } = bordasDaEntrada(useSafeAreaInsets());
  const { data: establishments = [] } = useEstablishments();

  // Prova social com dado REAL: quantas lojas estao abertas agora. O Pencil
  // desenha "1.284 pessoas na fila agora", mas o backend nao expoe contagem
  // global de gente em fila — inventar um numero desses e o tipo de coisa que
  // destroi confianca quando alguem percebe. Se nem isso houver, a linha some.
  const openNow = establishments.filter(isEffectivelyOpen).length;

  // Marcar como visto DESMONTA esta tela e monta o navegador (routes/index).
  // Quem escolheu "entrar" segue pro login assim que ele existir.
  async function go(to: "home" | "login") {
    await markOnboardingSeen();
    if (to === "login") goToLoginAfterOnboarding();
  }

  return (
    <VStack flex={1} bg="$brandBackground">
      {/* Rolagem obrigatoria (regra do projeto, nasceu de bug em device): a arte
          tem 330px fixos e num telefone pequeno o texto passa da altura util. So
          a arte e o texto rolam; o rodape fica fixo embaixo (rodape-fixo). */}
      <ScrollView
        flex={1}
        bg="$brandBackground"
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        testID="onboarding-rolagem"
      >
        {/* O Pencil usa uma foto de barbearia aqui. Nao entrou porque nao ha
            arte de onboarding no projeto — e ir buscar uma foto de banco de
            imagem por conta propria seria escolher a cara da marca sem combinar.
            No lugar, o painel usa o "V" sobre o verde-claro: e material que ja
            e nosso. Quando a arte existir, ela entra neste Box. */}
        <Box px={16} style={{ paddingTop: top + 8 }}>
          <Center height={330} borderRadius={28} overflow="hidden" bg="$greenTint">
            <BrandMark size={104} />
          </Center>
        </Box>

        <VStack flex={1} px={16} pt="$7" gap="$3">
          <Text
            fontFamily="$display"
            fontSize={fs(38)}
            lineHeight={fs(39)}
            letterSpacing={-1.7}
            color="$forest"
          >
            CHEGA DE FILA
          </Text>
          <Text size="md" color="$brandTextSecondary" lineHeight={fs(23)}>
            Veja quem está livre perto de você e entre na fila.
          </Text>
          {openNow > 0 && (
            <HStack gap="$2" alignItems="center" mt="$1">
              <Users size={16} color="#163300" />
              <Text size="sm" fontWeight="$semibold" color="$brandTextPrimary">
                {openNow === 1
                  ? "1 lugar aberto agora perto de você"
                  : `${openNow} lugares abertos agora perto de você`}
              </Text>
            </HStack>
          )}
        </VStack>
      </ScrollView>

      {/* Esta tela fica FORA do navegador (routes/index): nao ha tab bar nem
          cabecalho reservando as bordas. Sem as insets, no Android de ponta a
          ponta o "Entrar" nascia atras da barra de navegacao do celular e o
          toque nao chegava (Andre, 05/10, no aparelho).
          Fixo, fora da rolagem (entrar-atras-da-barra, Andre 09/10): dentro
          dela, o rodape descia ate a barra quando a inset chegava depois da
          primeira pintura. A inset ja vem pronta (initialMetrics no
          SafeAreaProvider) e o rodape nao depende do tamanho do conteudo.
          Os Termos e a Privacidade abrem a tela do app por cima, num modal
          (termos-telas-no-app, DEC-205): esta tela esta fora das abas. */}
      <VStack px={16} pt="$3" gap="$3" alignItems="center" style={{ paddingBottom: bottom + 32 }} testID="onboarding-rodape">
        <Button title="Ver filas" onPress={() => go("home")} testID="onboarding-start" />
        {/* O par de botoes e o mesmo do Partner (design-entrada, 17/10): duas
            pilulas da MESMA altura, a primaria e a secundaria. "Entrar" era um
            link de 14 px e o toque errava. O `Button` do Client nao tem a
            variante secundaria; o contorno vira o fundo `surface` do desenho. */}
        <Button
          title="Entrar"
          variant="outline"
          bg="$brandSurface"
          borderWidth="$0"
          $active-bg="$brandBorder"
          onPress={() => go("login")}
          testID="onboarding-login"
        />
        {/* termos-telas-no-app (CLI-2, DEC-205): o botão de acesso fácil, logo abaixo do "Entrar". */}
        <BotaoTermos />
        {/* termos-sempre-no-rodape (André, 14/11): os links são o último elemento da tela, em todos os fronts. */}
        <VersaoDoApp testID="versao-entrada" />
        <LinksLegais />
      </VStack>
    </VStack>
  );
}
