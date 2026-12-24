import { useEffect, useRef, useState } from "react";
import { Alert, Modal, Pressable, Text, View } from "react-native";
import { ArrowRight, X } from "lucide-react-native";

import { desenhoDaTroca, textoDoConvite } from "@domain/queue/conviteDeTroca";
import { swapOfferService } from "@services/swapOfferService";
import { acceptOfferErrorMessage, PEDIDO_INDISPONIVEL, pedidoEncerrado } from "@domain/queue/swap";
import { avisarTrocaAceitaAqui } from "@domain/queue/trocaFeita";
import { useAuthStore } from "@stores/authStore";
import { useConviteDeTrocaStore } from "@stores/conviteDeTrocaStore";
import { useQueueStore } from "@stores/queueStore";
import { InfoDoFuso } from "@components/InfoDoFuso";
import { useTema } from "@hooks/useTema";
import { fs } from "@stores/fonteStore";

/**
 * A tela da troca (pedido-unico-de-troca, DEC-294; antes o convite de 5 s da D16): quem pode aceitar ve o desenho
 * da troca (o horario de hoje e o horario com a troca), com Aceitar e Recusar. Nao some sozinha. O X, o voltar do
 * Android e o toque fora deixam para depois: o pedido segue em "Pedidos de troca". Mesmo desenho do DialogoVupth.
 */
export function ConviteDeTroca() {
  const atual = useConviteDeTrocaStore((s) => s.atual);
  const fechar = useConviteDeTrocaStore((s) => s.fechar);
  const encerrar = useConviteDeTrocaStore((s) => s.encerrar);
  const accessToken = useAuthStore((s) => s.accessToken);
  const minhaEspera = useQueueStore((s) => s.activeQueue?.estimatedMinutes);
  const [ocupado, setOcupado] = useState<"aceitar" | "recusar" | null>(null);
  const ocupadoRef = useRef(false);
  const [agora, setAgora] = useState(() => Date.now());
  const { cores, veu } = useTema();

  // DEC-294 (4): a tela abriu = "viu". O Backend tira este cliente das proximas ondas de push. Falhar nao importa.
  const atualId = atual?.id;
  useEffect(() => {
    if (!atualId || !accessToken) return;
    // O "hoje" do desenho e lido quando a tela abre.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAgora(Date.now());
    swapOfferService.markSeen(atualId, accessToken).catch(() => {});
  }, [atualId, accessToken]);

  if (!atual) return null;
  const texto = textoDoConvite(atual.direction);
  const desenho = desenhoDaTroca(minhaEspera, atual.offeredTime, agora, atual.time_zone);

  async function aceitar() {
    if (!accessToken || ocupadoRef.current || !atual) return;
    ocupadoRef.current = true;
    setOcupado("aceitar");
    try {
      const r = await swapOfferService.accept(atual.id, accessToken);
      fechar();
      avisarTrocaAceitaAqui(Alert.alert, undefined, atual, r?.data);
    } catch (error: any) {
      fechar();
      Alert.alert("Não foi possível aceitar", acceptOfferErrorMessage(error?.response?.data?.code));
    } finally {
      ocupadoRef.current = false;
      setOcupado(null);
    }
  }

  // DEC-294 (7): recusar tira o pedido daqui (e das listas) ja; o pedido segue aberto aos outros. Se o servidor
  // falhar, o pedido some daqui do mesmo jeito: a pessoa disse nao. Encerrado antes: o aviso de sempre.
  async function recusar() {
    if (!accessToken || ocupadoRef.current || !atual) return;
    ocupadoRef.current = true;
    setOcupado("recusar");
    const id = atual.id;
    try {
      await swapOfferService.refuse(id, accessToken);
    } catch (error) {
      if (pedidoEncerrado(error)) Alert.alert("Pedido de troca", PEDIDO_INDISPONIVEL);
    } finally {
      encerrar(id);
      ocupadoRef.current = false;
      setOcupado(null);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={fechar}>
      {/* Toque fora deixa para depois: o pedido segue em "Pedidos de troca". */}
      <Pressable
        testID="convite-fundo"
        onPress={fechar}
        style={{
          flex: 1,
          backgroundColor: veu,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 24,
        }}
      >
        <Pressable
          // Toque DENTRO do cartao nao fecha.
          onPress={() => {}}
          accessibilityViewIsModal
          accessibilityLabel={texto.titulo}
          testID="convite-de-troca"
          style={{
            backgroundColor: cores.painel,
            borderRadius: 20,
            padding: 22,
            gap: 16,
            width: "100%",
            maxWidth: 420,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
            <Text
              style={{
                flex: 1,
                fontFamily: "Archivo_800ExtraBold",
                fontSize: fs(18),
                letterSpacing: -0.4,
                color: cores.textPrimary,
              }}
            >
              {texto.titulo}
            </Text>
            <Pressable
              onPress={fechar}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              testID="convite-fechar"
            >
              <X size={20} color={cores.textPrimary} />
            </Pressable>
          </View>
          <Text style={{ fontFamily: "Inter_400Regular", fontSize: fs(14), lineHeight: fs(20), color: cores.textSecondary }}>
            {texto.mensagem}
          </Text>
          {/* DEC-294 (5): o desenho da troca. Sem dizer quem pediu. */}
          {desenho.comATroca && (
            <View testID="convite-desenho" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              {desenho.hoje && (
                <>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: "Inter_400Regular", fontSize: fs(12), color: cores.textSecondary }}>Hoje</Text>
                    <Text testID="convite-hoje" style={{ fontFamily: "Archivo_700Bold", fontSize: fs(18), color: cores.textSecondary }}>
                      {desenho.hoje}
                    </Text>
                  </View>
                  <ArrowRight size={20} color={cores.textSecondary} />
                </>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: "Inter_400Regular", fontSize: fs(12), color: cores.textSecondary }}>Com a troca</Text>
                <Text testID="convite-horario" style={{ fontFamily: "Archivo_700Bold", fontSize: fs(18), color: cores.textPrimary }}>
                  {desenho.comATroca}
                </Text>
              </View>
            </View>
          )}
          {/* fuso-da-loja (DEC-519 e 524): só com o celular em outra hora. */}
          {desenho.noCelular && atual.offeredTime && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text testID="convite-no-celular" style={{ flexShrink: 1, fontFamily: "Inter_400Regular", fontSize: fs(12), color: cores.textSecondary }}>
                {desenho.noCelular}
              </Text>
              <InfoDoFuso ms={Date.parse(atual.offeredTime)} fuso={atual.time_zone} />
            </View>
          )}
          <Pressable
            onPress={aceitar}
            disabled={!!ocupado}
            accessibilityRole="button"
            testID="convite-aceitar"
            style={{
              minHeight: 50,
              borderRadius: 999,
              backgroundColor: cores.green,
              alignItems: "center",
              justifyContent: "center",
              opacity: ocupado ? 0.6 : 1,
            }}
          >
            <Text style={{ fontFamily: "Archivo_700Bold", fontSize: fs(16), color: cores.onGreen }}>
              {ocupado === "aceitar" ? "Aceitando..." : "Aceitar"}
            </Text>
          </Pressable>
          <Pressable
            onPress={recusar}
            disabled={!!ocupado}
            accessibilityRole="button"
            testID="convite-recusar"
            style={{
              minHeight: 50,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: cores.border,
              alignItems: "center",
              justifyContent: "center",
              opacity: ocupado ? 0.6 : 1,
            }}
          >
            <Text style={{ fontFamily: "Archivo_700Bold", fontSize: fs(16), color: cores.textPrimary }}>
              {ocupado === "recusar" ? "Recusando..." : "Recusar"}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
