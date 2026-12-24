import { Alert } from "react-native";
import { VStack, HStack, Text, Pressable, Box } from "@gluestack-ui/themed";

import { Grupo } from "@components/MenuDoPerfil";
import { Fuso, textoDaHora } from "@domain/establishment/fusoDaLoja";
import { monitoramentosAtivos } from "@domain/vaga/vaga";
import { mensagemDoErro } from "@domain/erros/mensagemDoErro";
import { useMonitoramentosDeVaga, useMudarMonitoramentoDeVaga } from "@hooks/useVagas";
import { useEstablishment } from "@hooks/useEstablishments";
import type { MonitoramentoDeVaga } from "@services/vagaService";

// vagas-e-monitoramento (CLI-1, DEC-191): no Perfil, os "Avisar se abrir vaga" que ainda valem, com o Cancelar de
// cada um. Valem ate o fim do expediente; sem nenhum, o grupo nem aparece.

// A hora da loja (DEC-519).
function ate(iso: string | null, fuso: Fuso): string {
  const ms = Date.parse(iso ?? "");
  return Number.isNaN(ms) ? "só hoje" : `até ${textoDaHora(ms, fuso)}`;
}

function Linha({ aviso, ultimo, onCancelar }: { aviso: MonitoramentoDeVaga; ultimo: boolean; onCancelar: (id: string) => void }) {
  const { data: loja } = useEstablishment(aviso.establishmentId);
  return (
    <HStack
      px="$4"
      py="$3"
      alignItems="center"
      gap="$3"
      borderBottomWidth={ultimo ? 0 : 1}
      borderColor="$brandBorder"
      testID={`aviso-de-vaga-${aviso.id}`}
    >
      <VStack flex={1}>
        <Text size="sm" color="$brandTextPrimary" numberOfLines={1}>
          {loja?.name ?? "Loja"}
        </Text>
        <Text size="xs" color="$brandTextSecondary">
          {`Avisar se abrir vaga · ${ate(aviso.until, loja?.time_zone)}`}
        </Text>
      </VStack>
      <Pressable onPress={() => onCancelar(aviso.id)} accessibilityRole="button" hitSlop={8} testID={`aviso-de-vaga-cancelar-${aviso.id}`}>
        <Text size="xs" fontFamily="$heading" color="$brandDanger">
          Cancelar
        </Text>
      </Pressable>
    </HStack>
  );
}

export function AvisosDeVaga() {
  const { data } = useMonitoramentosDeVaga();
  const { parar } = useMudarMonitoramentoDeVaga();
  const ativos = monitoramentosAtivos(data);
  if (ativos.length === 0) return null;

  const onCancelar = (id: string) =>
    parar.mutate(id, {
      onError: (erro) => Alert.alert("Aviso de vaga", mensagemDoErro(erro, "Não foi possível cancelar agora. Tente de novo.")),
    });

  return (
    <Box mt="$6" testID="avisos-de-vaga">
      <Grupo label="Avisos de vaga">
        {ativos.map((a, i) => (
          <Linha key={a.id} aviso={a} ultimo={i === ativos.length - 1} onCancelar={onCancelar} />
        ))}
      </Grupo>
    </Box>
  );
}
