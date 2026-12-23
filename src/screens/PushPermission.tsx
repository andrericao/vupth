import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { BellRing, Check } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@components/Button";
import { useFirstRunStore } from "@stores/firstRunStore";
import { fs } from "@stores/fonteStore";
import { recusarAvisoDePush } from "@hooks/ofertaDePush";
import { useTema } from "@hooks/useTema";
import { bordasDaEntrada } from "@utils/bordasDaEntrada";

const PROMESSAS = [
  "Avisamos faltando 2 pessoas",
  "Avisamos quando for sua vez",
  "Nada além disso",
];

/**
 * Contexto ANTES do alerta do sistema (Pencil CLIENT · 10 Permissao).
 *
 * O alerta nativo aparece UMA vez: quem nega ali nao pode mais ser perguntado
 * pelo app — teria de ir nas configuracoes do celular. Por isso a explicacao
 * vem antes, enquanto ainda da pra convencer, e o titulo diz o BENEFICIO
 * ("pode fechar o app") em vez do mecanismo ("ative as notificacoes").
 *
 * A terceira promessa — "nada alem disso" — e o que responde a desconfianca
 * real de quem ja levou spam de outro app.
 *
 * nativewind-no-app-de-teste (DEC-454): no NativeWind.
 */
export function PushPermission() {
  const { cores } = useTema();
  const markPushAsked = useFirstRunStore((s) => s.markPushAsked);
  // Por cima de tudo, fora do navegador (routes/index): nada reserva as bordas.
  // Sem as insets, no Android de ponta a ponta o "Prefiro acompanhar pelo app"
  // caia atras da barra do celular (print do Andre, 10/10 16h). O mesmo piso
  // da entrada, que tambem fica fora das abas.
  const { top, bottom } = bordasDaEntrada(useSafeAreaInsets());

  // Os dois caminhos marcam como perguntado: recusar tambem e resposta, e
  // repetir a tela depois seria insistir em cima de um "nao". Aceitar deixa o
  // `usePushRegistration` mostrar a caixa do sistema; recusar a dispensa.
  async function aceitar() {
    await markPushAsked();
  }
  async function recusar() {
    await recusarAvisoDePush();
    await markPushAsked();
  }

  return (
    // Rolagem obrigatoria (regra do projeto): o circulo de 260px mais a lista
    // de promessas nao cabe em telefone pequeno.
    <ScrollView
      className="flex-1 bg-vupth-background"
      contentContainerStyle={{ flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
    >
      <View className="flex-1 bg-vupth-background" style={{ paddingTop: top }}>
        <View className="flex-1 items-center justify-center px-4">
          <View className="h-[260px] w-[260px] items-center justify-center rounded-full bg-vupth-greenTint">
            <BellRing size={92} color={cores.onGreenTint} />
          </View>
        </View>

        <View className="gap-3 px-4">
          <Text
            className="font-display text-f32 tracking-[-1.4px] text-vupth-textPrimary"
            style={{ lineHeight: fs(34) }}
          >
            PODE FECHAR O APP
          </Text>
          <Text className="font-body text-md text-vupth-textSecondary" style={{ lineHeight: fs(23) }}>
            Avisamos quando faltarem 2 pessoas. Sem isso, mantenha o app aberto.
          </Text>
          <View className="mt-1.5 gap-2.5">
            {PROMESSAS.map((p) => (
              <View key={p} className="flex-row items-center gap-2.5">
                <Check size={16} color={cores.textPrimary} />
                <Text className="shrink font-body text-sm font-medium text-vupth-textPrimary">{p}</Text>
              </View>
            ))}
          </View>
        </View>

        <View
          className="items-center gap-3 px-4 pt-7"
          style={{ paddingBottom: bottom + 32 }}
          testID="push-rodape"
        >
          {/* Nao pedimos a permissao aqui: quem pede e o `usePushRegistration`,
              assim que esta tela e respondida. Ela aparece na primeira entrada
              numa fila (ligar-push-permission, 05/10), sobre a tela da fila. */}
          <Button title="Avisar" onPress={aceitar} testID="push-accept" />
          <TouchableOpacity onPress={recusar} testID="push-skip">
            <Text className="font-body text-sm font-semibold text-vupth-textSecondary">Agora não</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}
