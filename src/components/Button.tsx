import { Button as GluestackButton, ButtonSpinner, Text } from "@gluestack-ui/themed";
import { ComponentProps } from "react";

// Omit o `variant` do Gluestack (que tem união própria) para não anular o nosso.
type Props = Omit<ComponentProps<typeof GluestackButton>, "variant"> & {
  title: string;
  variant?: "solid" | "outline" | "destructive";
  isLoading?: boolean;
};

// [marca-vupth] Botao: pilula (rounded full), altura 54, texto Archivo
// ($heading). Outline = acoes secundarias; destructive = pilula vermelha
// vazada (ex.: "Sair da fila"). Fundo solido usa $brandGreen (claro) com texto
// $forest por cima — nunca branco, porque brandGreen e claro demais pra
// sustentar texto branco (regra de contraste da marca).
//
// SEM SOMBRA: o `Button/Primary` do Pencil tem `effect: NENHUMA`. A pilula ja
// tem presenca pela cor e pelo tamanho; sombra em botao era invencao nossa.

export function Button({
  title,
  variant = "solid",
  isLoading = false,
  isDisabled = false,
  ...rest
}: Props) {
  const isOutline = variant === "outline";
  const isDestructive = variant === "destructive";
  const isGhost = isOutline || isDestructive; // fundo transparente + borda
  // O rotulo (e a borda do vazado) e o par do fundo: onGreen sobre o green do
  // solido, textPrimary sobre a tela no vazado, danger no destrutivo. `$forest`
  // fixo daria forest sobre forest no escuro (o vazado some).
  const accent = isDestructive ? "$brandDanger" : isOutline ? "$brandTextPrimary" : "$onGreen";

  return (
    <GluestackButton
      w="$full"
      // Altura MINIMA, nao cravada: o app honra o ajuste de fonte do aparelho
      // (allowFontScaling nunca e desligado), e caixa travada CORTA o rotulo
      // quando a fonte cresce. No tamanho padrao nada muda — 54 ja era maior
      // que o conteudo. Mesmo idioma do ScreenHeader. Ver DS4 no
      // HANDOFF_DESIGN do partner.
      style={{ minHeight: 54 }}
      // cancelar-do-feedback-ainda-cortado (bateria 10/11 09:27, 16.00e; mesma raiz do Partner f2e4031, DEC-68):
      // o tamanho md do Gluestack crava h=40 e o estilo dele vem DEPOIS do `style` do chamador. O pai
      // reservava 40, o botao desenhava 54 e cada botao invadia 14 dp do padding de baixo da caixa (dois
      // botoes: o Cancelar saia 28 dp para fora do cartao). A altura fixa sai aqui, na raiz.
      h="auto"
      rounded="$full"
      bg={isGhost ? "transparent" : "$brandGreen"}
      $active-bg={isDestructive ? "$brandDangerTint" : isOutline ? "$greenTint" : "$brandSuccess"}
      borderWidth={isGhost ? "$2" : "$0"}
      borderColor={accent}
      // O toque encolhe a pilula um pouco, alem de trocar o fundo. Escala estatica
      // no pressionado: nao ha Reanimated no app, e uma transicao pediria um.
      sx={{ ":active": { transform: [{ scale: 0.97 }] } }}
      // `isDisabled` do Gluestack e so ESTADO VISUAL: deixa o botao apagado mas
      // o toque continua disparando o `onPress` (descoberto em 2026-08-07, pelo
      // teste do DeleteAccountModal). Quem escapou disso ate hoje escapou por
      // acaso, porque os handlers tinham guarda interna. Aqui o `disabled` de
      // verdade (o do Pressable) e amarrado junto, entao desabilitado nao clica.
      isDisabled={isDisabled}
      disabled={isLoading || isDisabled}
      {...rest}
    >
      {isLoading ? (
        <ButtonSpinner color={accent} />
      ) : (
        <Text fontFamily="$heading" fontSize="$md" color={accent}>
          {title}
        </Text>
      )}
    </GluestackButton>
  );
}
