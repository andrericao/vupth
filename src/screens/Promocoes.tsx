import { useCallback, useState } from "react";
import { Alert, TouchableOpacity } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { VStack, HStack, Box, Text, ScrollView } from "@gluestack-ui/themed";

import { ScreenHeader } from "@components/ScreenHeader";
import { Input2 } from "@components/Input2";
import { Button } from "@components/Button";
import { SeuLinkDeIndicacao } from "@components/SeuLinkDeIndicacao";
import { CartaoTicket } from "@components/CartaoTicket";
import { CartaoDeCampanha } from "@components/CartaoDeCampanha";
import { LinhaPassada } from "@components/SecaoDePromocoes";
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
import {
  abaInicial,
  textoDaAbaVazia,
  PASSADAS_POR_PAGINA,
  type AbaDasPromocoes,
} from "@domain/abasDasPromocoes";

// Perfil > Promocoes (cupom-no-app, cupom-em-configuracoes): adicionar o cupom e
// ver as promocoes, cada uma com a regra e a validade. Texto curto (DEC-63). So aparece com CUPOM_LIGADO.
// promocoes-em-secoes (André, 05/11, espelho do Partner): tres secoes. Ativas (o cupom ativado e o link em que
// participa), Disponiveis (no ar e ainda sem a pessoa, com o Participar da de link) e Passadas (usadas e vencidas).
// campanhas-abas-no-topo (CLI-20, André 14/11, proposta B, igual ao Partner): as secoes viram abas no topo, uma por
// vez, com o contador na aba; as Passadas mostram 20 por vez, com "Carregar mais".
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
  const nDisponiveis = disponiveis.length;
  const nPassadas = encerrados.length;
  const temAlguma = nAtivas + nDisponiveis + nPassadas > 0;
  // A aba que a pessoa tocou; sem toque, a aba sai dos dados (abaInicial).
  const [abaEscolhida, setAbaEscolhida] = useState<AbaDasPromocoes | null>(null);
  const aba = abaEscolhida ?? abaInicial(nAtivas, nDisponiveis);
  const [paginasDePassadas, setPaginasDePassadas] = useState(1);
  const passadasNaTela = encerrados.slice(0, paginasDePassadas * PASSADAS_POR_PAGINA);
  const vazia = temAlguma && ((aba === "ativas" && nAtivas === 0) || (aba === "disponiveis" && nDisponiveis === 0) || (aba === "passadas" && nPassadas === 0));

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
      setAbaEscolhida("ativas");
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
          {temAlguma && (
            <AbasDasPromocoes
              aba={aba}
              onMudar={setAbaEscolhida}
              contadores={{ ativas: nAtivas, disponiveis: nDisponiveis, passadas: nPassadas }}
            />
          )}
          {vazia && (
            <Text size="sm" color="$brandTextSecondary" textAlign="center" mt="$2" testID="promocoes-vazia">
              {textoDaAbaVazia(aba)}
            </Text>
          )}
          {/* O link (SeuLinkDeIndicacao) fica sempre montado, mesmo em outra aba: é ele que busca e conta as
              campanhas de link (o contador de Ativas). */}
          <VStack gap="$3" display={aba === "ativas" ? "flex" : "none"} testID="promocoes-ativas">
            {nAtivas > 0 && (
              <Text size="xs" color="$brandTextSecondary">
                Você participa. Toque para ver o código ou o link.
              </Text>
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
          {aba === "disponiveis" && nDisponiveis > 0 && (
            <VStack gap="$3" testID="promocoes-disponiveis">
              <Text size="xs" color="$brandTextSecondary">
                Entre com um toque.
              </Text>
              {disponiveis.map((c) => (
                <CartaoDeCampanha
                  key={c.id}
                  campanha={c}
                  aoParticipar={() => {
                    recarregarDisponiveis();
                    setRecarregarLinks((n) => n + 1);
                    setAbaEscolhida("ativas");
                  }}
                />
              ))}
            </VStack>
          )}
          {/* cupom-usado-some-da-selecao (André, 24/10): o usado sai da escolha do serviço e mora aqui, com o selo
              "Usado" ou "Vencido". */}
          {aba === "passadas" && nPassadas > 0 && (
            <VStack gap="$2" testID="promocoes-passadas">
              {passadasNaTela.map((c) => (
                <LinhaPassada key={c.id} cupom={c} />
              ))}
              {passadasNaTela.length < nPassadas && (
                <Button
                  title="Carregar mais"
                  variant="outline"
                  onPress={() => setPaginasDePassadas((n) => n + 1)}
                  testID="promocoes-passadas-carregar-mais"
                />
              )}
            </VStack>
          )}
        </VStack>
      </VStack>
    </ScrollView>
  );
}

const ABAS: { key: AbaDasPromocoes; rotulo: string; testID: string }[] = [
  { key: "ativas", rotulo: "Ativas", testID: "promocoes-ativas" },
  { key: "disponiveis", rotulo: "Disponíveis", testID: "promocoes-disponiveis" },
  { key: "passadas", rotulo: "Passadas", testID: "promocoes-passadas" },
];

// As abas em pilula (o mesmo par selecionado/onSelecionado da Aparência): "Ativas · 1".
function AbasDasPromocoes({
  aba,
  onMudar,
  contadores,
}: {
  aba: AbaDasPromocoes;
  onMudar: (aba: AbaDasPromocoes) => void;
  contadores: Record<AbaDasPromocoes, number>;
}) {
  return (
    <HStack bg="$brandSurface" borderRadius="$full" p="$1" gap="$0.5" mt="$4" testID="abas-das-promocoes">
      {ABAS.map((a) => {
        const ativa = aba === a.key;
        const cor = ativa ? "$onSelecionado" : "$brandTextSecondary";
        return (
          <TouchableOpacity
            key={a.key}
            onPress={() => onMudar(a.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: ativa }}
            testID={`aba-${a.testID}`}
            style={{ flex: 1 }}
          >
            <Box bg={ativa ? "$selecionado" : "transparent"} borderRadius="$full" py={8} alignItems="center">
              <HStack>
                <Text fontFamily="$heading" size="xs" color={cor} numberOfLines={1}>
                  {a.rotulo}
                </Text>
                <Text fontFamily="$heading" size="xs" color={cor}>
                  {" · "}
                </Text>
                <Text fontFamily="$heading" size="xs" color={cor} testID={`${a.testID}-contador`}>
                  {contadores[a.key]}
                </Text>
              </HStack>
            </Box>
          </TouchableOpacity>
        );
      })}
    </HStack>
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
