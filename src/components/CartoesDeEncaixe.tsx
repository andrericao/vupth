import { useState } from "react";
import { Alert } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { HStack, Text, VStack } from "@gluestack-ui/themed";

import { Button } from "@components/Button";
import { PedirEncaixeModal } from "@components/PedirEncaixeModal";
import { cartaoDoEncaixe, horarioDoEncaixe, mensagemDoEncaixe } from "@domain/encaixe/pedido";
import { CHAVE_DOS_ENCAIXES, useEncaixesAbertos } from "@hooks/useEncaixes";
import { encaixeService, PedidoDeEncaixe } from "@services/encaixeService";
import { useAuthStore } from "@stores/authStore";
import { useEncaixeStore } from "@stores/encaixeStore";
import { formatarReais } from "@utils/formatarReais";

type Erro = { response?: { data?: { code?: string } } };

/**
 * pedir-encaixe (CLI-25, mockup ③ aprovado, DEC-143): o card "Encaixe" em Atendimentos, um por pedido aberto. Só
 * aqui o cliente acompanha (nada na tela Aguardando). Aguardando: "Cancelar pedido". Contraproposta: "Aceitar",
 * "Contrapor" e "Desistir". Com a chave 'encaixe' desligada não aparece nada.
 */
export function CartoesDeEncaixe() {
  const { abertos } = useEncaixesAbertos();
  const accessToken = useAuthStore((s) => s.accessToken);
  const lembrancas = useEncaixeStore((s) => s.lembrancas);
  const lembrar = useEncaixeStore((s) => s.lembrar);
  const queryClient = useQueryClient();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [contrapondo, setContrapondo] = useState<PedidoDeEncaixe | null>(null);

  if (!abertos.length) return null;

  const agir = async (id: string, acao: () => Promise<unknown>, depois?: () => void) => {
    if (!accessToken || ocupado) return;
    setOcupado(id);
    try {
      await acao();
      depois?.();
    } catch (e) {
      Alert.alert("Encaixe", mensagemDoEncaixe((e as Erro)?.response?.data?.code));
    } finally {
      setOcupado(null);
      queryClient.invalidateQueries({ queryKey: CHAVE_DOS_ENCAIXES });
    }
  };

  return (
    <VStack px={16} mt="$5" gap="$2" testID="encaixes">
      {abertos.map((p) => {
        const lembranca = lembrancas[p.id];
        const c = cartaoDoEncaixe(p, lembranca?.ofertaDoCliente);
        const esse = ocupado === p.id;
        return (
          <VStack key={p.id} bg="$brandSurface" borderRadius="$card" p="$4" gap="$2" testID={`encaixe-${p.id}`}>
            <HStack justifyContent="space-between" alignItems="center">
              <Text fontFamily="$heading" size="sm">
                Encaixe
              </Text>
              <Text size="xs" fontFamily="$heading" color="$brandTextSecondary" testID={`encaixe-estado-${p.id}`}>
                {c.rotulo}
              </Text>
            </HStack>
            <Text size="sm" testID={`encaixe-onde-${p.id}`}>
              {[p.establishment_name ?? lembranca?.loja, horarioDoEncaixe(p.desired_time)].filter(Boolean).join(" · ")}
            </Text>
            <Text fontFamily="$heading" size="sm" testID={`encaixe-valor-${p.id}`}>
              {c.valor}
            </Text>
            <Text size="xs" color="$brandTextSecondary">
              {c.nota}
            </Text>
            {c.vezDoCliente ? (
              <VStack gap="$2" mt="$1">
                <Button
                  title={`Aceitar ${formatarReais(p.current_extra)}`}
                  onPress={() => agir(p.id, () => encaixeService.aceitar(p.id, accessToken!), () =>
                    Alert.alert("Encaixe aceito", "Você entrou na fila. Acompanhe em Atendimentos."),
                  )}
                  isLoading={esse}
                  isDisabled={!!ocupado}
                  testID={`encaixe-aceitar-${p.id}`}
                />
                <Button title="Contrapor" variant="outline" onPress={() => setContrapondo(p)} isDisabled={!!ocupado} testID={`encaixe-contrapor-${p.id}`} />
                <Button
                  title="Desistir"
                  variant="destructive"
                  onPress={() => agir(p.id, () => encaixeService.cancelar(p.id, accessToken!))}
                  isDisabled={!!ocupado}
                  testID={`encaixe-desistir-${p.id}`}
                />
              </VStack>
            ) : (
              <Button
                title="Cancelar pedido"
                variant="outline"
                onPress={() => agir(p.id, () => encaixeService.cancelar(p.id, accessToken!))}
                isLoading={esse}
                isDisabled={!!ocupado}
                testID={`encaixe-cancelar-${p.id}`}
              />
            )}
          </VStack>
        );
      })}
      <PedirEncaixeModal
        visivel={!!contrapondo}
        titulo="Contrapor"
        loja={contrapondo ? (contrapondo.establishment_name ?? lembrancas[contrapondo.id]?.loja) : null}
        detalhe={contrapondo ? horarioDoEncaixe(contrapondo.desired_time) : null}
        textoDoBotao="Enviar proposta"
        valorInicial={contrapondo?.current_extra ?? null}
        enviando={!!contrapondo && ocupado === contrapondo.id}
        onFechar={() => setContrapondo(null)}
        onEnviar={(valor) => {
          const p = contrapondo;
          if (!p) return;
          agir(p.id, () => encaixeService.contrapor(p.id, valor, accessToken!), () => {
            lembrar(p.id, { ofertaDoCliente: valor });
            setContrapondo(null);
          });
        }}
      />
    </VStack>
  );
}
