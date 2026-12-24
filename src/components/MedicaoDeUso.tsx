import { useEffect, useState } from "react";
import { Alert, Switch } from "react-native";
import { Box, HStack, Text, VStack } from "@gluestack-ui/themed";
import { ChartNoAxesColumn } from "lucide-react-native";

import { useTema } from "@hooks/useTema";
import { ligarMedicao, medicaoDisponivel, medicaoLigadaPelaPessoa } from "@services/medicao";

// tema-fixo: a bolinha do interruptor e branca nos dois temas
const THUMB = "#FFFFFF";

/**
 * posthog-no-app (DEC-493): "Medição de uso" no Perfil, ligada por padrao. Desligada, nada e enviado. So aparece com a
 * medicao ligada neste pacote: antes disso nada e medido e o interruptor nao teria efeito.
 */
export function MedicaoDeUso() {
  const { cores } = useTema();
  const disponivel = medicaoDisponivel();
  // null = a escolha guardada ainda nao foi lida.
  const [ligada, setLigada] = useState<boolean | null>(null);

  useEffect(() => {
    if (!disponivel) return;
    let montado = true;
    void medicaoLigadaPelaPessoa().then((v) => montado && setLigada(v));
    return () => {
      montado = false;
    };
  }, [disponivel]);

  if (!disponivel) return null;

  async function trocar(v: boolean) {
    setLigada(v);
    if (await ligarMedicao(v)) return;
    Alert.alert("Escolha não guardada", "Ela vale até você fechar o app. Tente de novo.");
  }

  return (
    <>
      <HStack px={16} py={12} gap="$3" alignItems="center">
        <ChartNoAxesColumn size={20} color={cores.textPrimary} />
        <VStack flex={1}>
          <Text size="xs" color="$brandTextSecondary">
            Medição de uso
          </Text>
          <Text size="xs" color="$brandTextSecondary">
            Mostra onde o app atrapalha. Vai sem o seu nome nem contato.
          </Text>
        </VStack>
        <Switch
          value={ligada ?? true}
          disabled={ligada === null}
          onValueChange={(v) => void trocar(v)}
          trackColor={{ false: cores.border, true: cores.green }}
          thumbColor={THUMB}
          accessibilityRole="switch"
          accessibilityLabel="Medição de uso"
          testID="medicao-de-uso"
        />
      </HStack>
      <Box height={1} bg="$brandBorder" />
    </>
  );
}
