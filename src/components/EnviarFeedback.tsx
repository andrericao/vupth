import { useState } from "react";
import { Alert, Modal, Platform, TextInput } from "react-native";
import Constants from "expo-constants";
import * as Updates from "expo-updates";

import { Button } from "@components/Button";
import { CaixaDeModal } from "@components/CaixaDeModal";
import { Box, Heading, Text, VStack } from "@gluestack-ui/themed";
import { commitDoApp, rotuloDaVersao } from "@domain/versao";
import { useTema } from "@hooks/useTema";
import { feedbackAppService } from "@services/feedbackAppService";
import { useAuthStore } from "@stores/authStore";

// O teto do Backend (FeedbackRequest, @Size(max = 1000)).
const LIMITE = 1000;
// feedback-caixa-maior (André, 07/11): umas 5 linhas de cara, para nao parecer um campo de uma linha.
// cancelar-do-feedback-ainda-cortado (André, 08/11; espelha o Partner 34d845d, DEC-68): crescendo sem teto, o
// Cancelar saia pela borda de baixo. Teto de umas 6 linhas: passou disso, o texto rola dentro da caixa.
const ALTURA_DA_CAIXA = 112;
const TETO_DA_CAIXA = 136;
const AVISAR_A_PARTIR_DE = 900;

/** O contador so aparece perto do teto: antes disso, nada de sugerir que o texto precisa ser curto. */
export function contadorDoFeedback(tamanho: number): string | null {
  return tamanho >= AVISAR_A_PARTIR_DE ? `${tamanho} de ${LIMITE}` : null;
}

/** A mensagem de cada falha do POST /feedback: o limite diario ganha frase gentil (BAK-14). */
export function mensagemDoFeedback(erro: unknown): string {
  const e = erro as { response?: { status?: number; data?: { code?: string } } } | null;
  if (e?.response?.status === 429 || e?.response?.data?.code === "FEEDBACK_LIMIT") {
    return "Você já mandou bastante feedback hoje. Obrigado! Amanhã você pode enviar mais.";
  }
  return "Não foi possível enviar agora. Tente de novo em instantes.";
}

// feedback-no-app (DEC-167): em Perfil, "Enviar feedback": caixa de texto e enviar, sem sair do app; confirma
// "Obrigado". Sem login, nao aparece (o Perfil so mostra o item logado; aqui o token e conferido de novo).
export function EnviarFeedback({ visivel, onFechar }: { visivel: boolean; onFechar: () => void }) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const { cores } = useTema();
  const contador = contadorDoFeedback(texto.length);
  const accessToken = useAuthStore((s) => s.accessToken);

  const fechar = () => {
    setTexto("");
    onFechar();
  };

  const enviar = async () => {
    const text = texto.trim();
    if (!text || !accessToken || enviando) return;
    setEnviando(true);
    try {
      await feedbackAppService.enviar(
        {
          text,
          app: "CLIENT",
          app_version: rotuloDaVersao(Updates.runtimeVersion, null, commitDoApp(Constants.expoConfig?.extra)),
          device: `${Platform.OS} ${Platform.Version}`,
        },
        accessToken,
      );
      fechar();
      Alert.alert("Obrigado!", "Recebemos o seu feedback.");
    } catch (erro) {
      // O texto fica na caixa: quem escreveu nao perde o que digitou.
      Alert.alert("Não enviou", mensagemDoFeedback(erro));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={fechar}>
      <CaixaDeModal
        gap={12}
        rodape={
          <VStack gap="$3">
            <Button
              title="Enviar"
              onPress={enviar}
              isLoading={enviando}
              isDisabled={!texto.trim() || enviando}
              testID="feedback-enviar"
            />
            <Button title="Cancelar" variant="outline" onPress={fechar} isDisabled={enviando} testID="feedback-cancelar" />
          </VStack>
        }
      >
        <Heading fontFamily="$heading" fontSize="$lg">
          Queremos ouvir você
        </Heading>
        <Text size="sm" color="$brandTextSecondary">
          O app está em teste. Conte o que gostou, o que atrapalhou ou o que falta.
        </Text>
        <Box borderWidth="$1" borderColor="$brandBorder" borderRadius="$xl" px="$3" py="$2">
          <TextInput
            placeholder="Conte o que você pensa, o que faltou ou o que poderia ser melhor. Pode escrever à vontade."
            placeholderTextColor={cores.textPlaceholder}
            value={texto}
            onChangeText={setTexto}
            multiline
            maxLength={LIMITE}
            autoCapitalize="sentences"
            style={{ minHeight: ALTURA_DA_CAIXA, maxHeight: TETO_DA_CAIXA, textAlignVertical: "top", color: cores.textPrimary }}
            testID="feedback-texto"
          />
        </Box>
        {contador && (
          <Text size="xs" color="$brandTextSecondary" textAlign="right" testID="feedback-contador">
            {contador}
          </Text>
        )}
      </CaixaDeModal>
    </Modal>
  );
}
