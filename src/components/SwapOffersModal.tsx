import { useEffect, useState, useCallback } from "react";
import { Modal, Alert } from "react-native";
import { VStack, HStack, Box, Text, Heading, Divider, Spinner } from "@gluestack-ui/themed";

import { Button } from "@components/Button";
import { CaixaDeModal } from "@components/CaixaDeModal";
import {
  acceptOfferErrorMessage,
  PEDIDO_INDISPONIVEL,
  pedidoEncerrado,
  acceptOfferText,
  myOfferText,
  textoDoHorarioDaTroca,
  textoDoHorarioDoMeuPedido,
  vagaNaFila,
} from "@domain/queue/swap";
import { avisarTrocaAceitaAqui } from "@domain/queue/trocaFeita";
import { queueService, QueueResponse } from "@services/queueService";
import { swapOfferService, SwapOfferResponse } from "@services/swapOfferService";
import { useAuthStore } from "@stores/authStore";
import { useConviteDeTrocaStore } from "@stores/conviteDeTrocaStore";
import { useTema } from "@hooks/useTema";

type Props = {
  visible: boolean;
  professionalId: string | null;
  // Com a loja, o pedido mostra o lugar e o horario da vaga (Andre, 26/09).
  establishmentId?: string | null;
  onClose: () => void;
  onChanged: () => void; // troca aceita/cancelada → o pai recarrega a fila
};

// Modal da troca (C13): lista as ofertas que EU posso aceitar + as MINHAS (para
// cancelar). Abre pelo botão "Trocar" da fila. Busca fresco ao abrir.
export function SwapOffersModal({ visible, professionalId, establishmentId, onClose, onChanged }: Props) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const { cores } = useTema();
  const [acceptable, setAcceptable] = useState<SwapOfferResponse[]>([]);
  const [mine, setMine] = useState<SwapOfferResponse[]>([]);
  const [loading, setLoading] = useState(false);
  // pedido-de-troca-nao-aparece-ao-outro-cliente (André, 08/11): a falha da busca nao pode parecer lista vazia.
  const [falhou, setFalhou] = useState(false);
  const [fila, setFila] = useState<QueueResponse | null>(null);
  const [lidoEm, setLidoEm] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [recusandoId, setRecusandoId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken || !professionalId) return;
    setLoading(true);
    setFalhou(false);
    try {
      const [a, m] = await Promise.all([
        swapOfferService.listAcceptable(professionalId, accessToken),
        swapOfferService.listMine(accessToken),
      ]);
      setAcceptable(a.data);
      setMine(m.data);
      // A fila so serve para dizer o lugar e o horario — sem ela, o pedido
      // aparece como antes.
      if (establishmentId) {
        const f = await queueService.getQueue(professionalId, establishmentId, accessToken).catch(() => null);
        setFila(f?.data ?? null);
        setLidoEm(Date.now());
      }
    } catch {
      setFalhou(true);
    } finally {
      setLoading(false);
    }
  }, [accessToken, professionalId, establishmentId]);

  useEffect(() => {
    // Busca fresco ao abrir. O setState (loading) roda dentro de load() — disable
    // igual ao padrão do repo (Home) p/ fetch-on-mount intencional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visible) load();
  }, [visible, load]);

  // bolinha-nos-pedidos-de-troca: a lista abriu, a bolinha de Opções e de "Pedidos de troca" apaga.
  const marcarVistas = useConviteDeTrocaStore((s) => s.marcarVistas);
  useEffect(() => {
    if (visible) marcarVistas();
  }, [visible, marcarVistas]);

  async function accept(id: string) {
    if (!accessToken || busyId) return;
    setBusyId(id);
    try {
      const r = await swapOfferService.accept(id, accessToken);
      avisarTrocaAceitaAqui(Alert.alert, undefined, acceptable.find((o) => o.id === id), r?.data);
      onChanged();
      onClose();
    } catch (error: any) {
      Alert.alert("Não foi possível aceitar", acceptOfferErrorMessage(error.response?.data?.code));
      load();
    } finally {
      setBusyId(null);
    }
  }

  // pedido-unico-de-troca (DEC-294, 7): recusar tira o pedido da lista na hora; ele segue aberto aos outros. Se o
  // servidor falhar, some daqui do mesmo jeito (a pessoa disse nao). Encerrado antes: o aviso de sempre.
  const encerrar = useConviteDeTrocaStore((s) => s.encerrar);
  async function refuse(id: string) {
    if (!accessToken || busyId) return;
    setBusyId(id);
    setRecusandoId(id);
    try {
      await swapOfferService.refuse(id, accessToken);
    } catch (error) {
      if (pedidoEncerrado(error)) Alert.alert("Pedido de troca", PEDIDO_INDISPONIVEL);
    } finally {
      encerrar(id);
      setAcceptable((lista) => lista.filter((o) => o.id !== id));
      setBusyId(null);
      setRecusandoId(null);
    }
  }

  async function cancel(id: string) {
    if (!accessToken || busyId) return;
    setBusyId(id);
    try {
      await swapOfferService.cancel(id, accessToken);
      onChanged();
      load();
    } catch (error) {
      // ciclo-do-pedido-de-troca (DEC-282): o pedido ja encerrou; a lista recarrega sem ele.
      if (pedidoEncerrado(error)) Alert.alert("Pedido de troca", PEDIDO_INDISPONIVEL);
      else Alert.alert("Erro", "Não foi possível cancelar o pedido.");
      load();
    } finally {
      setBusyId(null);
    }
  }

  const empty = !loading && !falhou && acceptable.length === 0 && mine.length === 0;

  const rodape = (
    <Button title="Fechar" variant="outline" onPress={onClose} />
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <CaixaDeModal raio="card" rodape={rodape}>
        <Heading fontFamily="$heading" fontSize="$lg">
          Trocar de lugar
        </Heading>

        {loading && (
          <HStack alignItems="center" gap="$2" mt="$4">
            <Spinner color={cores.textPrimary} />
            <Text size="sm" color="$brandTextSecondary">Carregando ofertas...</Text>
          </HStack>
        )}

        {!loading && falhou && (
          <VStack gap="$2" mt="$3" testID="trocas-falhou">
            <Text size="sm" color="$brandTextSecondary">
              Não foi possível carregar as ofertas de troca.
            </Text>
            <Button title="Tentar de novo" variant="outline" onPress={load} testID="trocas-tentar-de-novo" />
          </VStack>
        )}

        {empty && (
          <Text size="sm" color="$brandTextSecondary" mt="$3">
            Nenhuma oferta de troca no momento. Publique a sua tocando em Mudar
            minha vez.
          </Text>
        )}

        {acceptable.length > 0 && (
          <VStack gap="$3" mt="$4">
            <Text size="xs" color="$brandTextSecondary" fontFamily="$heading">PODE ACEITAR</Text>
            {acceptable.map((o) => (
              <Box key={o.id} bg="$sobrePainel" borderRadius="$card" p="$3">
                <Text size="sm" color="$brandTextPrimary">{acceptOfferText(o.direction)}</Text>
                {(() => {
                  const vaga = fila ? vagaNaFila(fila, o.requesterAttendanceId, lidoEm) : null;
                  // pedido-de-troca-mostra-horario: o horario do Backend (offeredTime) vale primeiro.
                  const horario = textoDoHorarioDaTroca(o.offeredTime, vaga, o.time_zone);
                  return horario ? (
                    <Text size="sm" fontFamily="$heading" color="$brandTextPrimary" mt="$1" testID={`vaga-${o.id}`}>
                      {horario}
                    </Text>
                  ) : null;
                })()}
                <Button
                  title={busyId === o.id && recusandoId !== o.id ? "Aceitando..." : "Aceitar troca"}
                  mt="$2"
                  isDisabled={!!busyId}
                  onPress={() => accept(o.id)}
                />
                <Button
                  title={recusandoId === o.id ? "Recusando..." : "Recusar"}
                  variant="outline"
                  mt="$2"
                  isDisabled={!!busyId}
                  onPress={() => refuse(o.id)}
                  testID={`recusar-${o.id}`}
                />
              </Box>
            ))}
          </VStack>
        )}

        {mine.length > 0 && (
          <VStack gap="$3" mt="$4">
            <Divider bg="$brandBorder" />
            <Text size="xs" color="$brandTextSecondary" fontFamily="$heading">MEUS PEDIDOS</Text>
            {mine.map((o) => (
              <HStack key={o.id} alignItems="center" justifyContent="space-between">
                <VStack flex={1}>
                  <Text size="sm" color="$brandTextPrimary">{myOfferText(o.direction)}</Text>
                  {textoDoHorarioDoMeuPedido(o.offeredTime, o.time_zone) && (
                    <Text size="xs" color="$brandTextSecondary" testID={`meu-horario-${o.id}`}>
                      {textoDoHorarioDoMeuPedido(o.offeredTime, o.time_zone)}
                    </Text>
                  )}
                </VStack>
                <Button
                  title={busyId === o.id ? "..." : "Cancelar"}
                  variant="outline"
                  isDisabled={!!busyId}
                  onPress={() => cancel(o.id)}
                />
              </HStack>
            ))}
          </VStack>
        )}
      </CaixaDeModal>
    </Modal>
  );
}
