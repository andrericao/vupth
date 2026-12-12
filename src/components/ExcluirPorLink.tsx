import { useEffect, useState } from "react";
import { Text, VStack } from "@gluestack-ui/themed";

import { Button } from "@components/Button";
import { Input2 } from "@components/Input2";
import { authService } from "@services/authService";
import {
  AVISO_DO_LINK_ENVIADO,
  CONTA_EXCLUIDA,
  LINK_INVALIDO,
  emailValido,
  mensagemDaExclusaoPorLink,
} from "@domain/conta/exclusaoPorLink";
import { fs } from "@stores/fonteStore";

/**
 * excluir-pela-web (CLI-16, Backend exclusao-por-link): a pagina /excluir-conta exclui de verdade, sem o app.
 * Sem token: pede o e-mail e manda o link. Com ?token= (o link do e-mail): mostra de qual conta e, pede a senha
 * e exclui.
 */
export function ExcluirPorLink({ token }: { token?: string }) {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [conta, setConta] = useState<string | null>(null);
  const [linkRuim, setLinkRuim] = useState(false);
  const [senha, setSenha] = useState("");
  const [excluida, setExcluida] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    authService
      .conferirLinkDeExclusao(token)
      .then(({ data }) => vivo && setConta(data.email))
      .catch(() => vivo && setLinkRuim(true));
    return () => {
      vivo = false;
    };
  }, [token]);

  async function pedirLink() {
    if (!emailValido(email)) {
      setErro("Digite um e-mail válido.");
      return;
    }
    setErro(null);
    setOcupado(true);
    try {
      await authService.pedirLinkDeExclusao(email);
      setEnviado(true);
    } catch {
      setErro("Não foi possível enviar agora. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  async function excluir() {
    if (!token || !senha) return;
    setErro(null);
    setOcupado(true);
    try {
      await authService.confirmarExclusao(token, senha);
      setExcluida(true);
    } catch (e) {
      const msg = mensagemDaExclusaoPorLink(e);
      if (msg === LINK_INVALIDO) setLinkRuim(true);
      setErro(msg);
    } finally {
      setOcupado(false);
    }
  }

  const titulo = (t: string) => (
    <Text fontFamily="$heading" fontSize={fs(15)} color="$brandTextPrimary">
      {t}
    </Text>
  );

  if (excluida) {
    return (
      <VStack gap="$2" testID="exclusao-concluida">
        {titulo("Conta excluída")}
        <Text size="sm" color="$brandTextSecondary">{CONTA_EXCLUIDA}</Text>
      </VStack>
    );
  }

  if (token && !linkRuim) {
    return (
      <VStack gap="$3" testID="exclusao-pelo-link">
        {titulo("Excluir a conta pelo link")}
        <Text size="sm" color="$brandTextSecondary" testID="exclusao-conta">
          {conta ? `Conta: ${conta}. Digite a senha para confirmar.` : "Conferindo o link..."}
        </Text>
        <Input2
          isPassword
          value={senha}
          onChangeText={setSenha}
          placeholder="Senha"
          testID="exclusao-senha"
        />
        {erro ? <Text size="sm" color="$brandDanger" testID="exclusao-erro">{erro}</Text> : null}
        <Button
          title="Excluir conta"
          variant="destructive"
          isLoading={ocupado}
          isDisabled={!conta || !senha || ocupado}
          onPress={excluir}
          testID="exclusao-confirmar"
        />
      </VStack>
    );
  }

  return (
    <VStack gap="$3" testID="exclusao-pedir-link">
      {titulo("Excluir pelo e-mail")}
      {linkRuim ? <Text size="sm" color="$brandDanger" testID="exclusao-link-ruim">{LINK_INVALIDO}</Text> : null}
      {enviado ? (
        <Text size="sm" color="$brandTextSecondary" testID="exclusao-link-enviado">{AVISO_DO_LINK_ENVIADO}</Text>
      ) : (
        <>
          <Text size="sm" color="$brandTextSecondary">
            Digite o e-mail da conta. Mandamos um link; nele você confirma com a senha.
          </Text>
          <Input2
            value={email}
            onChangeText={setEmail}
            placeholder="E-mail"
            keyboardType="email-address"
            autoCapitalize="none"
            testID="exclusao-email"
          />
          {erro ? <Text size="sm" color="$brandDanger" testID="exclusao-erro">{erro}</Text> : null}
          <Button title="Enviar link" isLoading={ocupado} isDisabled={ocupado} onPress={pedirLink} testID="exclusao-enviar-link" />
        </>
      )}
    </VStack>
  );
}
