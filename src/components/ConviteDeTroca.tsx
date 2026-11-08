import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, Modal, Pressable, Text, View } from "react-native";
import { X } from "lucide-react-native";

import { DURACAO_DO_CONVITE_MS, textoDoConvite } from "@domain/queue/conviteDeTroca";
import { swapOfferService } from "@services/swapOfferService";
import { acceptOfferErrorMessage, textoDoHorarioDaTroca } from "@domain/queue/swap";
import { avisarTrocaAceitaAqui } from "@domain/queue/trocaFeita";
import { useAuthStore } from "@stores/authStore";
import { useConviteDeTrocaStore } from "@stores/conviteDeTrocaStore";
import { useTema } from "@hooks/useTema";
import { fs } from "@stores/fonteStore";

/**
 * Os 5 segundos à vista (Andre, 26/09: "algo visual que demonstre os 5 segundos
 * sendo contados, pode ser uma barra esvaziando"). Linear, do cheio ao vazio, no
 * mesmo tempo em que o convite fecha sozinho.
 */
export function BarraDoTempo({ duracaoMs, chave }: { duracaoMs: number; chave: string }) {
  const { cores } = useTema();
  const [resto] = useState(() => new Animated.Value(1));
  useEffect(() => {
    resto.setValue(1);
    const anim = Animated.timing(resto, {
      toValue: 0,
      duration: duracaoMs,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [chave, duracaoMs, resto]);
  const largura = resto.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
  return (
    <View
      testID="convite-tempo"
      accessibilityLabel="Tempo para aceitar"
      // `trilho`: o vazio da barra (border no claro; no escuro o border e um verde vivo e o trilho berraria)
      style={{ height: 6, borderRadius: 3, backgroundColor: cores.trilho, overflow: "hidden" }}
    >
      <Animated.View style={{ height: 6, width: largura, backgroundColor: cores.textPrimary, borderRadius: 3 }} />
    </View>
  );
}

/**
 * O convite de troca na tela (D16, Andre 24/09): aparece por 5 segundos, com
 * "Aceitar"; fecha pelo X, pelo voltar do Android e por um toque fora. Mesmo
 * desenho do DialogoVupth, para nao parecer outro app. Depois dos 5 s a
 * oferta continua disponivel na tela da fila.
 */
export function ConviteDeTroca() {
  const atual = useConviteDeTrocaStore((s) => s.atual);
  const fechar = useConviteDeTrocaStore((s) => s.fechar);
  const accessToken = useAuthStore((s) => s.accessToken);
  const [aceitando, setAceitando] = useState(false);
  const aceitandoRef = useRef(false);
  const { cores, veu } = useTema();

  // Some sozinho em 5 s — a nao ser que a pessoa ja tenha tocado em Aceitar.
  useEffect(() => {
    if (!atual) return;
    const t = setTimeout(() => {
      if (!aceitandoRef.current) fechar();
    }, DURACAO_DO_CONVITE_MS);
    return () => clearTimeout(t);
  }, [atual, fechar]);

  if (!atual) return null;
  const texto = textoDoConvite(atual.direction);

  async function aceitar() {
    if (!accessToken || aceitandoRef.current || !atual) return;
    aceitandoRef.current = true;
    setAceitando(true);
    try {
      await swapOfferService.accept(atual.id, accessToken);
      fechar();
      avisarTrocaAceitaAqui(Alert.alert);
    } catch (error: any) {
      fechar();
      Alert.alert("Não foi possível aceitar", acceptOfferErrorMessage(error?.response?.data?.code));
    } finally {
      aceitandoRef.current = false;
      setAceitando(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={fechar}>
      {/* Toque fora fecha: o convite e oferta, nao pergunta obrigatoria. */}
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
          {/* pedido-de-troca-mostra-horario (André, 08/11): o horario que quem aceita passa a ter. */}
          {textoDoHorarioDaTroca(atual.offeredTime, null) && (
            <Text
              testID="convite-horario"
              style={{ fontFamily: "Inter_600SemiBold", fontSize: fs(14), lineHeight: fs(20), color: cores.textPrimary }}
            >
              {textoDoHorarioDaTroca(atual.offeredTime, null)}
            </Text>
          )}
          <BarraDoTempo duracaoMs={DURACAO_DO_CONVITE_MS} chave={atual.id} />
          <Pressable
            onPress={aceitar}
            disabled={aceitando}
            accessibilityRole="button"
            testID="convite-aceitar"
            style={{
              minHeight: 50,
              borderRadius: 999,
              backgroundColor: cores.green,
              alignItems: "center",
              justifyContent: "center",
              opacity: aceitando ? 0.6 : 1,
            }}
          >
            <Text style={{ fontFamily: "Archivo_700Bold", fontSize: fs(16), color: cores.onGreen }}>
              {aceitando ? "Aceitando..." : "Aceitar"}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
