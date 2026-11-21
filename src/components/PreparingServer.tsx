import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, useWindowDimensions } from "react-native";
import { partesDoTitulo, sortearDicaDaAbertura, type DicaDaAbertura } from "@domain/frasesDaAbertura";
import { useTema } from "@hooks/useTema";
import { EASE, MS, movimentoReduzido } from "@utils/motion";

// Abertura do app enquanto o portão de readiness (PRD_BACKEND 18c) espera o
// backend. Tela da marca, sem citar servidor, API ou demora.
//
// abertura-dicas (CLI-23, André 21/11, DEC-232 e DEC-234): a opção 3 do mockup
// aprovado, na versão VERDE (vupth-docs, fontes/client/mockups-abertura-verde).
// Só tokens do tokens.json (tema claro): fundo forest (o do splash nativo), V e
// título em `background` (branco), corpo em `greenTint`, marca-texto branco com a
// palavra em forest na última palavra do título, barra de carregamento branca.
// O V fica PARADO na metade de cima; a dica fica no meio e RESPIRA (variação B):
// ciclo de 3,6 s, escala 1 a 1,025 e opacidade até 90%, ease in-out, em laço.
// Com "reduzir movimento" ligado, nada anima (a barra fica cheia).
//
// MÍNIMO DE 4 s (DEC-232): mesmo com a fonte e o backend prontos, a tela só
// começa a sair passados 4 s; vale o maior dos dois tempos.
const LOGO_V = require("../../assets/logo-v-branco.png");
const PROPORCAO_DO_LOGO = 256 / 306;
const ESCALA_B = 1.025;
const OPACIDADE_B = 0.9;
const LARGURA_DA_BARRA = 212;

// O splash nativo é o `splash.png` de 1284x2778 com `resizeMode: contain`, e o V
// nele mede 460 px de largura (medido no PNG). A escala do `contain` é a menor
// das duas razões; para qualquer celular em pé é a da largura.
const SPLASH = { largura: 1284, altura: 2778, larguraDoV: 460 };

export function tamanhoDoV(larguraDaTela: number, alturaDaTela: number) {
  const escala = Math.min(larguraDaTela / SPLASH.largura, alturaDaTela / SPLASH.altura);
  const width = Math.round(SPLASH.larguraDoV * escala);
  return { width, height: Math.round(width * PROPORCAO_DO_LOGO) };
}

type Props = {
  /** Fonte carregada e backend de pé: passados os 4 s mínimos, a tela sai e `onSaiu` avisa que já pode ser tirada. */
  pronto?: boolean;
  onSaiu?: () => void;
};

export function PreparingServer({ pronto = false, onSaiu }: Props) {
  const { width, height } = useWindowDimensions();
  const { cores } = useTema();
  const v = tamanhoDoV(width, height);
  const [respiracao] = useState(() => new Animated.Value(0));
  const [saida] = useState(() => new Animated.Value(0));
  const [saindo, setSaindo] = useState(false);
  const laco = useRef<Animated.CompositeAnimation | null>(null);
  const vivo = useRef(true);
  const aoSair = useRef(onSaiu);
  const [dica, setDica] = useState<DicaDaAbertura | null>(null);
  const [aparecer] = useState(() => new Animated.Value(0));
  const [minimoCumprido, setMinimoCumprido] = useState(false);
  const [barra] = useState(() => new Animated.Value(0));

  // O callback é lido na hora de sair, não na de montar: quem passa uma função
  // nova a cada render não pode fazer a saída avisar a antiga.
  useEffect(() => {
    aoSair.current = onSaiu;
  }, [onSaiu]);

  // Os 4 s mínimos contam da montagem da tela.
  useEffect(() => {
    const t = setTimeout(() => setMinimoCumprido(true), MS.aberturaMinima);
    return () => clearTimeout(t);
  }, []);

  // A barra branca enche em 4 s, o tempo mínimo (sem movimento: já cheia).
  useEffect(() => {
    let ativo = true;
    movimentoReduzido().then((reduzido) => {
      if (!ativo) return;
      if (reduzido) {
        barra.setValue(1);
        return;
      }
      Animated.timing(barra, { toValue: 1, duration: MS.aberturaMinima, easing: Easing.linear, useNativeDriver: true }).start();
    });
    return () => {
      ativo = false;
    };
  }, [barra]);

  // A dica chega quando o armazenamento responder e entra num fade: nunca atrasa o V nem a saída (DEC-145).
  useEffect(() => {
    let ativo = true;
    sortearDicaDaAbertura().then((d) => {
      if (!ativo) return;
      setDica(d);
      Animated.timing(aparecer, { toValue: 1, duration: MS.respiracao, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
    });
    return () => {
      ativo = false;
    };
  }, [aparecer]);

  // A respiração só começa depois de saber se a pessoa pediu para reduzir o movimento.
  useEffect(() => {
    vivo.current = true;
    movimentoReduzido().then((reduzido) => {
      if (!vivo.current || reduzido) return;
      const meia = { duration: MS.respiracao, easing: Easing.inOut(Easing.ease), useNativeDriver: true };
      laco.current = Animated.loop(
        Animated.sequence([
          Animated.timing(respiracao, { ...meia, toValue: 1 }),
          Animated.timing(respiracao, { ...meia, toValue: 0 }),
        ])
      );
      laco.current.start();
    });
    return () => {
      vivo.current = false;
      laco.current?.stop();
    };
  }, [respiracao]);

  const podeSair = pronto && minimoCumprido;
  useEffect(() => {
    if (!podeSair) return;
    movimentoReduzido().then((reduzido) => {
      if (!vivo.current) return;
      laco.current?.stop();
      if (reduzido) {
        aoSair.current?.();
        return;
      }
      setSaindo(true);
      Animated.timing(saida, { toValue: 1, duration: MS.saida, easing: EASE.saida, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished && vivo.current) aoSair.current?.();
        }
      );
    });
  }, [podeSair, saida]);

  const [inicio, ultima] = dica ? partesDoTitulo(dica.titulo) : ["", ""];

  return (
    <Animated.View
      testID="abertura"
      accessibilityLabel="Carregando"
      style={[
        StyleSheet.absoluteFill,
        {
          // Enquanto sai, o toque atravessa: a Home já está montada embaixo.
          pointerEvents: saindo ? "none" : "auto",
          alignItems: "center",
          backgroundColor: cores.forest,
          opacity: saida.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        },
      ]}
    >
      {/* O V, parado, na metade de cima (centro a 22% da altura). */}
      <Animated.Image
        testID="abertura-v"
        source={LOGO_V}
        resizeMode="contain"
        style={[v, { position: "absolute", top: Math.round(height * 0.22 - v.height / 2), tintColor: cores.background }]}
      />
      {dica ? (
        <Animated.View
          testID="abertura-dica"
          style={{
            position: "absolute",
            left: 28,
            right: 28,
            top: Math.round(height * 0.5),
            opacity: Animated.multiply(
              aparecer,
              respiracao.interpolate({ inputRange: [0, 1], outputRange: [1, OPACIDADE_B] })
            ),
            transform: [{ scale: respiracao.interpolate({ inputRange: [0, 1], outputRange: [1, ESCALA_B] }) }],
          }}
        >
          {/* lineHeight folgado: a caixa do marca-texto cobre a linha inteira e a palavra sozinha na 2ª linha, com acento, não corta. */}
          <Text testID="abertura-titulo" style={{ fontFamily: "Archivo_800ExtraBold", fontSize: 25, lineHeight: 38, color: cores.background }}>
            {inicio}
            <Text testID="abertura-marca" style={{ backgroundColor: cores.background, color: cores.forest }}>
              {` ${ultima} `}
            </Text>
          </Text>
          <Text style={{ fontSize: 14, marginTop: 10, color: cores.greenTint }}>{dica.corpo}</Text>
        </Animated.View>
      ) : null}
      <Animated.View
        testID="abertura-barra"
        style={{
          position: "absolute",
          bottom: 56,
          width: LARGURA_DA_BARRA,
          height: 3,
          borderRadius: 3,
          overflow: "hidden",
          backgroundColor: cores.forestSoft,
        }}
      >
        <Animated.View
          testID="abertura-barra-cheia"
          style={{
            width: LARGURA_DA_BARRA,
            height: 3,
            backgroundColor: cores.background,
            transform: [{ translateX: barra.interpolate({ inputRange: [0, 1], outputRange: [-LARGURA_DA_BARRA, 0] }) }],
          }}
        />
      </Animated.View>
    </Animated.View>
  );
}
