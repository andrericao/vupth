import { useEffect, useState } from "react";
import { AppState, BackHandler, Modal } from "react-native";
import { Box, Text, VStack } from "@gluestack-ui/themed";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "@stores/authStore";
import { Button } from "@components/Button";
import { TermosEPrivacidade } from "@screens/Terms";
import { mensagemDoErro } from "@domain/erros/mensagemDoErro";
import { fs } from "@stores/fonteStore";
import { leituraDosTermosService } from "@services/leituraDosTermosService";
import {
  CHAVE_LEITURA,
  MENSAGEM_FALHA_AO_REGISTRAR,
  MENSAGEM_VERSAO_VELHA,
  MOTIVO_DA_LEITURA,
  VERSAO_DOS_TERMOS,
  ehVersaoVelha,
  precisaLer,
} from "@domain/termos/leituraDosTermos";

type Deps = { sair?: () => void };

// leitura-obrigatoria-dos-termos (CLI-25, DEC-324/325): versão nova dos termos e a tela dos Termos e
// da Privacidade cobre o app até o "Li". Sem saída: não há voltar na tela; o Voltar do Android
// fecha o app (o "voltar" da DEC-324). A mesma do Partner (PortaoDosTermos, DEC-323). Cliente novo
// já lê no cadastro (DEC-325): o servidor não exige a leitura de quem acabou de aceitar.
export function PortaoDosTermos({ sair = () => BackHandler.exitApp() }: Deps = {}) {
  const logado = useAuthStore((s) => s.isAuthenticated && !!s.accessToken);
  const qc = useQueryClient();
  // botao-li-acima-da-barra (André, 13/12, no celular): o "Li" ficava por baixo da barra do Android.
  const insets = useSafeAreaInsets();
  const [registrando, setRegistrando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { data: leitura, refetch } = useQuery({
    queryKey: CHAVE_LEITURA,
    queryFn: leituraDosTermosService.buscar,
    enabled: logado,
    staleTime: 5 * 60_000,
  });

  const visivel = logado && precisaLer(leitura);

  // Voltou ao app (outro dia, ou termos novos): pergunta de novo.
  useEffect(() => {
    if (!logado) return;
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void refetch();
    });
    return () => sub.remove();
  }, [logado, refetch]);

  async function concordar() {
    if (registrando) return;
    setRegistrando(true);
    setErro(null);
    try {
      await leituraDosTermosService.registrar(VERSAO_DOS_TERMOS);
      await qc.invalidateQueries({ queryKey: CHAVE_LEITURA });
    } catch (e) {
      setErro(ehVersaoVelha(e) ? MENSAGEM_VERSAO_VELHA : mensagemDoErro(e, MENSAGEM_FALHA_AO_REGISTRAR));
    } finally {
      setRegistrando(false);
    }
  }

  return (
    <Modal visible={visivel} animationType="slide" onRequestClose={sair}>
      {visivel && (
        <Box flex={1} bg="$brandBackground" testID="portao-dos-termos">
          <Box flex={1}>
            <TermosEPrivacidade semVoltar />
          </Box>
          <VStack px={16} pt={12} pb={16 + insets.bottom} gap="$2" testID="portao-dos-termos-rodape" borderTopWidth={1} borderColor="$brandBorder">
            <Text testID="portao-dos-termos-motivo" fontSize={fs(13)} color="$brandTextSecondary">
              {MOTIVO_DA_LEITURA}
            </Text>
            {erro ? (
              <Text testID="portao-dos-termos-erro" fontSize={fs(13)} color="$brandDanger">
                {erro}
              </Text>
            ) : null}
            <Button title="Concordar" onPress={concordar} isLoading={registrando} isDisabled={registrando} testID="portao-dos-termos-li" />
          </VStack>
        </Box>
      )}
    </Modal>
  );
}
