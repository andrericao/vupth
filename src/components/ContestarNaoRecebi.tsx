import { useState, type ReactElement } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { MOTIVO_DA_CONTESTACAO_MAX, Pagamento, mensagemDaContestacao } from "@domain/pagamento/pendencia";
import { paymentService } from "@services/paymentService";
import { escolherArquivo, escolherComprovante, type Anexo } from "@services/comprovante";
import { fs } from "@stores/fonteStore";
import { useTema } from "@hooks/useTema";

/**
 * contestar-nao-recebi (DEC-304, BAK-16): o profissional disse que nao recebeu e o cliente pagou. O formulario
 * (motivo e comprovante, os dois opcionais) chega por e-mail ao VUPTH. O cliente nao fica bloqueado.
 */
export function ContestarNaoRecebi({ attendanceId, accessToken, onContestado, Botao }: {
  attendanceId: string;
  accessToken: string;
  onContestado: (p: Pagamento) => void;
  Botao: (p: { titulo: string; onPress: () => void; claro?: boolean; testID: string; desligado?: boolean }) => ReactElement;
}) {
  const { cores } = useTema();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [comprovante, setComprovante] = useState<Anexo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!aberto) {
    return <Botao titulo="Eu paguei: contestar" claro testID="contestar-nao-recebi" onPress={() => setAberto(true)} />;
  }

  async function anexar(escolher: () => Promise<Anexo | null>, falha: string) {
    setErro(null);
    try {
      const anexo = await escolher();
      if (anexo) setComprovante(anexo);
    } catch (e) {
      setErro(e instanceof Error ? e.message : falha);
    }
  }

  async function enviar() {
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      const { data } = await paymentService.contestarNaoRecebi(attendanceId, accessToken, { motivo, comprovante });
      onContestado({ ...data, contested: true });
    } catch (e) {
      setErro(mensagemDaContestacao(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View testID="contestar-nao-recebi-form" style={{ gap: 10 }}>
      <Text style={{ color: cores.textPrimary, fontSize: fs(14), lineHeight: fs(20) }}>
        Conte o que aconteceu. A equipe do VUPTH recebe e analisa. Você segue usando o app normalmente.
      </Text>
      <TextInput
        testID="contestar-nao-recebi-motivo"
        value={motivo}
        onChangeText={setMotivo}
        maxLength={MOTIVO_DA_CONTESTACAO_MAX}
        multiline
        placeholder="O que aconteceu? (opcional)"
        placeholderTextColor={cores.textPlaceholder}
        style={{ minHeight: 80, textAlignVertical: "top", color: cores.textPrimary, borderWidth: 1, borderColor: cores.textSecondary, borderRadius: 12, padding: 10 }}
      />
      {comprovante ? (
        <Text testID="contestar-nao-recebi-anexo" style={{ color: cores.textPrimary, fontSize: fs(14) }}>
          Anexado: {comprovante.nome}
        </Text>
      ) : null}
      <Pressable
        onPress={() => anexar(escolherComprovante, "Não foi possível abrir a galeria.")}
        accessibilityRole="button"
        testID="contestar-nao-recebi-anexar"
        hitSlop={8}
      >
        <Text style={{ color: cores.textPrimary, fontSize: fs(14), textDecorationLine: "underline" }}>
          {comprovante ? "Trocar por uma foto" : "Anexar foto do comprovante (opcional)"}
        </Text>
      </Pressable>
      <Pressable
        onPress={() => anexar(escolherArquivo, "Não foi possível abrir os arquivos.")}
        accessibilityRole="button"
        testID="contestar-nao-recebi-arquivo"
        hitSlop={8}
      >
        <Text style={{ color: cores.textPrimary, fontSize: fs(14), textDecorationLine: "underline" }}>
          {comprovante ? "Trocar por um arquivo" : "Anexar arquivo, como PDF (opcional)"}
        </Text>
      </Pressable>
      {erro ? (
        <Text testID="contestar-nao-recebi-erro" style={{ color: cores.danger, fontSize: fs(13) }}>{erro}</Text>
      ) : null}
      <Botao titulo="Enviar contestação" testID="contestar-nao-recebi-enviar" desligado={enviando} onPress={enviar} />
      <Botao titulo="Voltar" claro testID="contestar-nao-recebi-voltar" onPress={() => setAberto(false)} />
    </View>
  );
}
