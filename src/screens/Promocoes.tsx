import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { VStack, Text, ScrollView } from "@gluestack-ui/themed";

import { ScreenHeader } from "@components/ScreenHeader";
import { Input2 } from "@components/Input2";
import { Button } from "@components/Button";
import { SeuLinkDeIndicacao } from "@components/SeuLinkDeIndicacao";
import { CartaoTicket } from "@components/CartaoTicket";
import { CartaoDeCampanha } from "@components/CartaoDeCampanha";
import { CabecalhoDaSecao, LinhaPassada, SecaoDePromocoes } from "@components/SecaoDePromocoes";
import { useCampanhasDisponiveis } from "@hooks/useCampanhasAtivas";
import { useAuthStore } from "@stores/authStore";
import { avisoDeFimDaCampanha } from "@utils/avisoDeFimDaCampanha";
import { campaignService, Campanha } from "@services/campaignService";
import {
  avisoDeValidade,
  cupomDigitado,
  fimDoErro,
  mensagemDoCupom,
  nomeDaCampanha,
  regraDoCupom,
  saibaMaisDoCupom,
  separarCupons,
  validadeDoCupom,
  validadeDoTicket,
  valorDoTicket,
} from "@domain/campanhas";

// Perfil > Promocoes (cupom-no-app, cupom-em-configuracoes): adicionar o cupom e
// ver as promocoes, cada uma com a regra e a validade. Texto curto (DEC-63). So aparece com CUPOM_LIGADO.
// promocoes-em-secoes (André, 05/11, espelho do Partner): tres secoes. Ativas (o cupom ativado e o link em que
// participa), Disponiveis (no ar e ainda sem a pessoa, com o Participar da de link) e Passadas (usadas e vencidas).
export function Promocoes() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [cupom, setCupom] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [meus, setMeus] = useState<Campanha[]>([]);
  const { ativos, encerrados } = separarCupons(meus);
  const { campanhas: disponiveis, recarregar: recarregarDisponiveis } = useCampanhasDisponiveis();
  // Depois de Participar, o link novo aparece em Ativas.
  const [recarregarLinks, setRecarregarLinks] = useState(0);
  const [quantosLinks, setQuantosLinks] = useState(0);
  const nAtivas = ativos.length + quantosLinks;

  const carregar = useCallback(async () => {
    if (!accessToken) return;
    try {
      const { data } = await campaignService.listMine(accessToken);
      setMeus(Array.isArray(data) ? data : []);
    } catch {
      // sem a lista, a tela segue com o campo do cupom.
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  async function usar() {
    const code = cupomDigitado(cupom);
    if (!accessToken || !code) return;
    setEnviando(true);
    try {
      const { data } = await campaignService.redeem(code, accessToken);
      setCupom("");
      // campanha-encerrada-esgotada-e-validade (DEC-124): o prazo logo na ativacao, com o Saiba mais.
      const validade = avisoDeValidade(data);
      Alert.alert(
        "Cupom ativado",
        [nomeDaCampanha(data), validade].filter(Boolean).join("\n"),
        validade
          ? [
              { text: "Saiba mais", onPress: () => Alert.alert(nomeDaCampanha(data), saibaMaisDoCupom(data)) },
              { text: "Ok" },
            ]
          : undefined,
      );
      carregar();
      recarregarDisponiveis();
    } catch (erro) {
      const fim = fimDoErro(erro);
      if (fim) avisoDeFimDaCampanha(fim);
      else Alert.alert("Cupom", mensagemDoCupom(erro));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <ScrollView flex={1} bg="$brandBackground" contentContainerStyle={{ flexGrow: 1 }}>
      <VStack flex={1} pb={30} px={16}>
        <ScreenHeader title="PROMOÇÕES" />
        <VStack pt={24} gap="$4">
          <VStack gap="$1">
            <Text size="sm" color="$brandTextSecondary">Cupom</Text>
            <Input2
              placeholder="Digite o cupom"
              value={cupom}
              onChangeText={setCupom}
              autoCapitalize="characters"
              testID="cupom-campo"
            />
          </VStack>
          <Button
            title="Ativar"
            onPress={usar}
            isLoading={enviando}
            isDisabled={enviando || !cupomDigitado(cupom)}
            testID="cupom-usar"
          />
          {/* campanhas-visual (CLI-4, opção A): cada seção com título, contador e legenda; as Passadas em linhas
              compactas. O link (SeuLinkDeIndicacao) fica sempre montado: é ele que busca e conta as campanhas de link. */}
          <VStack gap="$3" mt={nAtivas > 0 ? "$4" : "$0"} testID="promocoes-ativas">
            {nAtivas > 0 && (
              <CabecalhoDaSecao
                titulo="Ativas"
                contador={nAtivas}
                legenda="Você participa. Toque para ver o código ou o link."
                testID="promocoes-ativas"
              />
            )}
            {/* promocoes-ativas-clicaveis (André, 24/10): o cupom abre o código que o valida, o link abre o QR e o
                link (SeuLinkDeIndicacao). */}
            {ativos.length > 0 && (
              <VStack gap="$3" testID="cupons-meus">
                {ativos.map((c) => (
                  <CartaoDoCupom key={c.id} cupom={c} />
                ))}
              </VStack>
            )}
            <SeuLinkDeIndicacao titulo={null} recarregar={recarregarLinks} aoCarregar={setQuantosLinks} />
          </VStack>
          {disponiveis.length > 0 && (
            <SecaoDePromocoes
              titulo="Disponíveis"
              contador={disponiveis.length}
              legenda="Entre com um toque."
              testID="promocoes-disponiveis"
            >
              {disponiveis.map((c) => (
                <CartaoDeCampanha
                  key={c.id}
                  campanha={c}
                  aoParticipar={() => {
                    recarregarDisponiveis();
                    setRecarregarLinks((n) => n + 1);
                  }}
                />
              ))}
            </SecaoDePromocoes>
          )}
          {/* cupom-usado-some-da-selecao (André, 24/10): o usado sai da escolha do serviço e mora aqui, com o selo
              "Usado" ou "Vencido". */}
          {encerrados.length > 0 && (
            <SecaoDePromocoes titulo="Passadas" contador={encerrados.length} testID="promocoes-passadas" gap="$2">
              {encerrados.map((c) => (
                <LinhaPassada key={c.id} cupom={c} />
              ))}
            </SecaoDePromocoes>
          )}
        </VStack>
      </VStack>
    </ScrollView>
  );
}

// card-ticket-pontilhado (André, 24/10): o cupom ativo é um ticket, com o valor grande e a validade. O usado e o
// vencido moram em Passadas, em LinhaPassada (campanhas-visual).
function CartaoDoCupom({ cupom }: { cupom: Campanha }) {
  return (
    <CartaoTicket
      testID={`cupom-${cupom.id}`}
      rotulo={regraDoCupom(cupom) || undefined}
      valor={valorDoTicket(cupom)}
      nome={nomeDaCampanha(cupom)}
      detalhe={validadeDoTicket(cupom) || validadeDoCupom(cupom)}
      codigo={cupom.code}
      onPress={() => Alert.alert(nomeDaCampanha(cupom), cupom.code ? `Código: ${cupom.code}` : undefined)}
    />
  );
}
