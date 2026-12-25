import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import { copiarTexto } from "@utils/copiar";
import { COPIAR_PIX_FALHOU } from "@domain/erros/mensagemDoErro";

import {
  Pagamento,
  avisoDaPendencia,
  chavePixLegivel,
  pixDoPagamento,
  podeAvisarQuePagou,
  podeContestarNaoRecebi,
  precisaConfirmarRecebi,
  reais,
  textoDoStatus,
} from "@domain/pagamento/pendencia";
import { CHAVE_PENDENTES } from "@hooks/usePagamentosPendentes";
import { paymentService } from "@services/paymentService";
import { medir } from "@services/medicao";
import { useAuthStore } from "@stores/authStore";
import { usePendenciaStore } from "@stores/pendenciaStore";
import { fs } from "@stores/fonteStore";
import { FaixaESelo } from "@components/FaixaESelo";
import { SaibaMaisDoPreco } from "@components/SaibaMaisDoPreco";
import { useTema } from "@hooks/useTema";
import { ContestarNaoRecebi } from "@components/ContestarNaoRecebi";

// tema-fixo: o leitor do banco nao le o codigo invertido; o QR e branco nos dois temas.
export const FUNDO_DO_QR = "#FFFFFF";

function Botao({ titulo, onPress, claro, testID, desligado }: {
  titulo: string; onPress: () => void; claro?: boolean; testID: string; desligado?: boolean;
}) {
  const { cores } = useTema();
  // O primario e green + onGreen nos dois temas; o "claro" (vazado) e painel + o texto do tema.
  const rotulo = claro ? cores.textPrimary : cores.onGreen;
  return (
    <Pressable
      onPress={onPress}
      disabled={desligado}
      testID={testID}
      accessibilityRole="button"
      // Escala estatica no pressionado (sem Reanimated no app): o toque encolhe o botao.
      style={({ pressed }) => ({
        backgroundColor: claro ? cores.painel : cores.green,
        borderWidth: claro ? 1 : 0,
        borderColor: cores.textPrimary,
        borderRadius: 999,
        paddingVertical: 12,
        alignItems: "center",
        opacity: desligado ? 0.5 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ color: rotulo, fontFamily: "Inter_600SemiBold", fontSize: fs(15) }}>{titulo}</Text>
      </View>
    </Pressable>
  );
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  const { cores } = useTema();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text style={{ color: cores.textSecondary, fontSize: fs(14) }}>{rotulo}</Text>
      <Text style={{ color: cores.textPrimary, fontSize: fs(14), fontWeight: forte ? "700" : "500" }}>{valor}</Text>
    </View>
  );
}

/**
 * pendencia-de-pagamento (CLI-30): o aviso do 409 PAYMENT_PENDING (um MODAL,
 * nao uma tela, com o "Pagar") e o Pix do atendimento — valor, copia-e-cola e
 * "Já paguei". Um so na arvore (App), como o ConviteDeTroca.
 */
export function ModalDePagamento() {
  const aviso = usePendenciaStore((s) => s.aviso);
  const pagando = usePendenciaStore((s) => s.pagando);
  const pagar = usePendenciaStore((s) => s.pagar);
  const recusadoPeloPush = usePendenciaStore((s) => s.recusado);
  const fechar = usePendenciaStore((s) => s.fechar);
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const { cores, veu } = useTema();
  const [pagamento, setPagamento] = useState<Pagamento | null>(null);
  const [erro, setErro] = useState(false);
  const [enviando, setEnviando] = useState(false);
  // pagamento-ja-paguei: o profissional recusou (AWAITING_CONFIRMATION voltou a PENDING).
  const [recusadoAoVivo, setRecusadoAoVivo] = useState(false);
  const statusAnterior = useRef<string | null>(null);
  // confirmar-ou-contestar-recebi (F4): o motivo e opcional; "contestando" abre o campo.
  const [contestando, setContestando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [erroRecebi, setErroRecebi] = useState(false);
  const [pixCopiado, setPixCopiado] = useState(false);
  const [copiaFalhou, setCopiaFalhou] = useState(false);
  // contestar-some-ao-fechar (DEC-304): quem fechou o modal e voltou depois da recusa so a conhece pelo refused_at.
  const recusado = recusadoPeloPush || recusadoAoVivo || !!pagamento?.refused_at;

  useEffect(() => {
    if (!pagando || !accessToken) return;
    let vivo = true;
    paymentService
      .get(pagando, accessToken)
      .then((r) => vivo && setPagamento(r.data))
      .catch(() => vivo && setErro(true));
    return () => {
      vivo = false;
      setPagamento(null);
      setErro(false);
      setRecusadoAoVivo(false);
      setContestando(false);
      setMotivo("");
      setErroRecebi(false);
      setPixCopiado(false);
      setCopiaFalhou(false);
      statusAnterior.current = null;
    };
  }, [pagando, accessToken]);

  // modal-mostra-pix-do-profissional (DEC-438, sobre a DEC-78 e a DEC-129): com a chave cadastrada, o QR e o "Copiar Pix"
  // do profissional. So sem chave nenhuma o modal fica na confirmacao "ja pagou ou nao". "Já paguei" e "Fechar" a vista.
  // pagamento-pelo-asaas (DEC-119): com `gateway`, a confirmacao e automatica (webhook).
  const pix = pixDoPagamento(pagamento);
  const chave = pix.viaAsaas ? null : chavePixLegivel(pagamento?.pix_key, pagamento?.key_type);
  // Do gateway, ate o webhook dizer PAID. Do profissional, so enquanto falta pagar: depois do "Já paguei" ou da
  // contestacao, o QR na tela faria pagar duas vezes.
  const mostraPix =
    pagamento != null &&
    !!pix.codigo &&
    (pix.viaAsaas ? pagamento.status !== "PAID" : podeAvisarQuePagou(pagamento.status) && !pagamento.contested);
  async function copiarPix() {
    if (!pix.codigo) return;
    const copiou = await copiarTexto(pix.codigo);
    setPixCopiado(copiou);
    setCopiaFalhou(!copiou); // DEC-512
  }

  // pagamento-ja-paguei: o Asaas (webhook) e o profissional ("recebi" ou recusa) mudam o status por
  // fora; o modal confere de tempos em tempos ate o "Pago". Sem Asaas, so enquanto espera o profissional.
  const aguardandoWebhook = pagamento != null && pagamento.status !== "PAID" && (pix.viaAsaas || pagamento.status === "AWAITING_CONFIRMATION");
  useEffect(() => {
    if (!pagando || !accessToken || !aguardandoWebhook) return;
    const id = setInterval(() => {
      paymentService
        .get(pagando, accessToken)
        .then((r) => {
          if (statusAnterior.current === "AWAITING_CONFIRMATION" && r.data?.status === "PENDING") setRecusadoAoVivo(true);
          statusAnterior.current = r.data?.status ?? null;
          setPagamento(r.data);
          if (r.data?.status === "PAID") queryClient.invalidateQueries({ queryKey: CHAVE_PENDENTES });
        })
        .catch(() => {});
    }, 5000);
    return () => clearInterval(id);
  }, [pagando, accessToken, aguardandoWebhook, queryClient]);

  if (!aviso && !pagando) return null;

  async function jaPaguei() {
    if (!pagando || !accessToken || enviando) return;
    setEnviando(true);
    try {
      const { data } = await paymentService.claim(pagando, accessToken);
      void medir("informou_pagamento", {});
      setRecusadoAoVivo(false);
      statusAnterior.current = data?.status ?? "AWAITING_CONFIRMATION";
      setPagamento((p) => ({ ...(p ?? data), ...data, status: data?.status ?? "AWAITING_CONFIRMATION" }));
      queryClient.invalidateQueries({ queryKey: CHAVE_PENDENTES });
    } catch {
      setErro(true);
    } finally {
      setEnviando(false);
    }
  }

  // O "Recebi" do profissional vale como declarado ate o cliente responder; o atendimento nao reabre (BAK-16).
  async function responderRecebi(acao: "confirmar" | "contestar") {
    if (!pagando || !accessToken || enviando) return;
    setEnviando(true);
    setErroRecebi(false);
    try {
      const { data } =
        acao === "confirmar"
          ? await paymentService.acknowledge(pagando, accessToken)
          : await paymentService.contest(pagando, accessToken, motivo);
      setPagamento((p) => ({ ...(p as Pagamento), ...data }));
      setContestando(false);
      setMotivo("");
    } catch {
      setErroRecebi(true);
    } finally {
      setEnviando(false);
    }
  }

  const texto = aviso ? avisoDaPendencia(aviso) : null;
  const servicos = Number(pagamento?.services_value) || 0;
  const multas = Number(pagamento?.penalties_value) || 0;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={fechar}>
      <View style={{ flex: 1, backgroundColor: veu, justifyContent: "center", paddingHorizontal: 24 }}>
        <View
          accessibilityViewIsModal
          testID={aviso ? "aviso-de-pendencia" : "pix-do-atendimento"}
          style={{ backgroundColor: cores.painel, borderRadius: 20, padding: 22, gap: 14, width: "100%", maxWidth: 420, alignSelf: "center" }}
        >
          {/* O aviso de pendencia e dinheiro: faixa e selo dizem isso antes do texto.
              O Pix em si nao ganha selo (e a tela de pagar, nao um aviso). */}
          {texto ? <FaixaESelo tipo="dinheiro" selo="Pagamento" /> : null}
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
            <Text style={{ flex: 1, fontFamily: "Archivo_800ExtraBold", fontSize: fs(18), color: cores.textPrimary }}>
              {texto ? texto.titulo : "Pagamento"}
            </Text>
            <Pressable onPress={fechar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fechar" testID="pagamento-fechar">
              <X size={20} color={cores.textPrimary} />
            </Pressable>
          </View>

          {texto ? (
            <>
              <Text style={{ color: cores.textSecondary, fontSize: fs(14), lineHeight: fs(20) }}>{texto.mensagem}</Text>
              {aviso && aviso.length > 0 ? (
                <Botao titulo="Pagar" testID="pendencia-pagar" onPress={() => pagar(aviso[0].attendance_id)} />
              ) : null}
              <Botao titulo="Agora não" claro testID="pendencia-agora-nao" onPress={fechar} />
            </>
          ) : erro ? (
            <Text style={{ color: cores.textSecondary, fontSize: fs(14) }}>Não foi possível carregar o pagamento. Tente de novo.</Text>
          ) : !pagamento ? (
            <Text style={{ color: cores.textSecondary, fontSize: fs(14) }}>Carregando...</Text>
          ) : (
            <>
              {/* pagamento-pelo-asaas: no sandbox nao ha dinheiro real, e a faixa diz isso antes do resto. */}
              {pix.teste ? (
                <View testID="pagamento-de-teste" style={{ gap: 6 }}>
                  <FaixaESelo tipo="atencao" selo="Pagamento de teste" />
                  <Text style={{ color: cores.textSecondary, fontSize: fs(13) }}>Sem dinheiro real.</Text>
                </View>
              ) : null}
              <Text testID="pix-status" style={{ color: cores.textPrimary, fontSize: fs(14), fontWeight: "600" }}>
                {textoDoStatus(pagamento.status)}
              </Text>
              {servicos > 0 ? <Linha rotulo="Serviço" valor={reais(servicos)} /> : null}
              {multas > 0 ? <Linha rotulo="Multa" valor={reais(multas)} /> : null}
              <Linha rotulo="Total" valor={reais(pagamento.amount)} forte />
              {/* politica-de-preco-saiba-mais (DEC-91): o total inclui a taxa de pagamento. */}
              <View style={{ alignItems: "flex-start" }} testID="pix-preco-saiba-mais">
                <SaibaMaisDoPreco />
              </View>
              {pagamento.holder_name ? (
                <Text style={{ color: cores.textSecondary, fontSize: fs(13) }}>Para: {pagamento.holder_name}</Text>
              ) : null}
              {/* o profissional nao confirmou: o atendimento segue pendente e o cliente pode tocar de novo */}
              {recusado && podeAvisarQuePagou(pagamento.status) ? (
                <Text testID="pix-recusado" style={{ color: cores.danger, fontSize: fs(13), lineHeight: fs(18) }}>
                  O profissional não confirmou o pagamento. Confira se ele saiu da sua conta.
                </Text>
              ) : null}
              {/* contestar-nao-recebi (DEC-304): enviado, o cliente nao fica bloqueado */}
              {pagamento.status === "PENDING" && pagamento.contested ? (
                <Text testID="contestacao-enviada" style={{ color: cores.textSecondary, fontSize: fs(13), lineHeight: fs(18) }}>
                  Contestação enviada. A equipe do VUPTH vai analisar, e você segue usando o app normalmente.
                </Text>
              ) : null}
              {pagando && accessToken && podeContestarNaoRecebi(pagamento, recusado) ? (
                <ContestarNaoRecebi
                  attendanceId={pagando}
                  accessToken={accessToken}
                  Botao={Botao}
                  onContestado={(p) => {
                    setPagamento((atual) => ({ ...(atual as Pagamento), ...p }));
                    queryClient.invalidateQueries({ queryKey: CHAVE_PENDENTES });
                  }}
                />
              ) : null}
              {/* modal-com-gateway (DEC-337): com o Asaas ligado, o QR e o "Copiar Pix" da cobranca do gateway; o Pix do
                  profissional ou da loja nao aparece aqui. Sem gateway, o Pix do profissional, se houver chave (DEC-438). */}
              {mostraPix && pix.codigo ? (
                <View testID={pix.viaAsaas ? "pix-do-gateway" : "pix-do-profissional"} style={{ gap: 10 }}>
                  {/* tema-fixo: QR escuro sobre branco nos dois temas; o leitor do banco nao le o codigo invertido */}
                  <View style={{ alignSelf: "center", padding: 8, backgroundColor: FUNDO_DO_QR, borderRadius: 12 }}>
                    <QRCode value={pix.codigo} size={180} color={cores.forest} backgroundColor={FUNDO_DO_QR} />
                  </View>
                  {chave ? (
                    <Text selectable testID="pix-chave" style={{ color: cores.textPrimary, fontSize: fs(14), textAlign: "center" }}>
                      Chave Pix: {chave}
                    </Text>
                  ) : null}
                  <Botao titulo={pixCopiado ? "Copiado" : "Copiar Pix"} testID="pix-copiar" onPress={copiarPix} />
                  {copiaFalhou ? (
                    <Text testID="pix-copiar-erro" accessibilityLiveRegion="polite" style={{ color: cores.danger, fontSize: fs(13), textAlign: "center" }}>
                      {COPIAR_PIX_FALHOU}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {pix.viaAsaas && pagamento.status !== "PAID" ? (
                <Text testID="pix-automatico" style={{ color: cores.textSecondary, fontSize: fs(13) }}>
                  A confirmação é automática.
                </Text>
              ) : null}
              {/* confirmar-ou-contestar-recebi (F4): o profissional marcou "Recebi"; so o cliente confirma ou contesta. */}
              {precisaConfirmarRecebi(pagamento) || pagamento.contested ? (
                <View testID="pix-recebi" style={{ gap: 10 }}>
                  <Text style={{ color: cores.textPrimary, fontSize: fs(14), lineHeight: fs(20) }}>
                    {pagamento.contested
                      ? "Você contestou: o profissional marcou como recebido, mas você disse que não. Vamos olhar."
                      : "O profissional marcou este pagamento como recebido. Foi isso mesmo?"}
                  </Text>
                  {contestando ? (
                    <TextInput
                      testID="pix-contestar-motivo"
                      value={motivo}
                      onChangeText={setMotivo}
                      maxLength={300}
                      multiline
                      placeholder="O que aconteceu? (opcional)"
                      placeholderTextColor={cores.textPlaceholder}
                      style={{ minHeight: 64, textAlignVertical: "top", color: cores.textPrimary, borderWidth: 1, borderColor: cores.textSecondary, borderRadius: 12, padding: 10 }}
                    />
                  ) : null}
                  {erroRecebi ? (
                    <Text testID="pix-recebi-erro" style={{ color: cores.danger, fontSize: fs(13) }}>
                      Não foi possível enviar agora. Tente de novo.
                    </Text>
                  ) : null}
                  {contestando ? (
                    <>
                      <Botao titulo="Enviar contestação" testID="pix-contestar-enviar" desligado={enviando} onPress={() => responderRecebi("contestar")} />
                      <Botao titulo="Voltar" claro testID="pix-contestar-voltar" onPress={() => setContestando(false)} />
                    </>
                  ) : (
                    <>
                      <Botao titulo="Confirmar" testID="pix-confirmar-recebi" desligado={enviando} onPress={() => responderRecebi("confirmar")} />
                      {pagamento.contested ? null : (
                        <Botao titulo="Contestar" claro testID="pix-contestar" desligado={enviando} onPress={() => setContestando(true)} />
                      )}
                    </>
                  )}
                </View>
              ) : null}
              {/* as duas vias quitam o mesmo atendimento: com o Asaas, o "Já paguei" segue valendo e some no PAID */}
              {podeAvisarQuePagou(pagamento.status) && !pagamento.contested ? (
                <Botao titulo="Já paguei" testID="pix-ja-paguei" desligado={enviando} onPress={jaPaguei} />
              ) : null}
              {/* "Fechar" sempre a vista (antes so sem "Já paguei" ou com o Asaas) */}
              <Botao titulo="Fechar" claro testID="pix-ok" onPress={fechar} />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}
