import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, useWindowDimensions } from "react-native";
import { partesDaDica, sortearDicaDaAbertura, type DicaDaAbertura } from "@domain/frasesDaAbertura";
import { useTema } from "@hooks/useTema";
import { EASE, MS, movimentoReduzido } from "@utils/motion";
import { BarraDeStatusClara } from "@components/BarraDeStatusClara";

// contraste-no-escuro (prints de 11/12): o V e a frase sao brancos sobre o forest nos dois temas. Com o
// `background`, no escuro saiam quase pretos sobre o verde-escuro.
// tema-fixo: branco sobre o forest, o mesmo hex nos dois temas
const BRANCO_DA_ABERTURA = "#FFFFFF";

// Abertura do app enquanto o portão de readiness (PRD_BACKEND 18c) espera o
// backend. Tela da marca, sem citar servidor, API ou demora.
//
// abertura-dicas (CLI-23, André 21/11, DEC-232 e DEC-234): a opção 3 do mockup
// aprovado, na versão VERDE (vupth-docs, fontes/client/mockups-abertura-verde).
// Só tokens do tokens.json (tema claro): fundo forest (o do splash nativo), V e
// título em `background` (branco), corpo em `greenTint`, marca-texto branco com a
// palavra em forest na última palavra do título (sem barra de carregamento, DEC-237).
// O V fica PARADO na metade de cima; a dica fica no meio e RESPIRA (variação B):
// ciclo de 3,6 s, escala 1 a 1,025 e opacidade até 90%, ease in-out, em laço.
// Com "reduzir movimento" ligado, nada anima.
//
// MÍNIMO DE 4 s (DEC-232): mesmo com a fonte e o backend prontos, a tela só
// começa a sair passados 4 s; vale o maior dos dois tempos.
const LOGO_V = require("../../assets/logo-v-branco.png");
const PROPORCAO_DO_LOGO = 256 / 306;
// DEC-238: ninguem via a respiracao com 1 a 1,025 e 90% (mexia ~0,6 px no texto e 10% de opacidade, e o
// fade-in da dica, de 1,8 s, escondia a primeira meia volta; agora ele dura 450 ms). Subiu um degrau: escala 1 a 1,04 e opacidade ate 80%.
export const RESPIRACAO = { cicloMs: 3600, escalaMaxima: 1.04, opacidadeMinima: 0.8 };

// DEC-239: o marca-texto se DESENHA da esquerda para a direita, como uma caneta sobre a palavra: 0 a 100% da
// largura em 600 ms (ease-out), comecando 300 ms depois de a dica aparecer, uma vez por dica. O Partner copia.
export const MARCA_TEXTO = { duracaoMs: 600, atrasoMs: 300 };

/**
 * Em que instante (ms, desde o fim do atraso) cada uma das `n` pecas da palavra passa a ter o fundo: a largura
 * cresce em ease-out quadratico, f(t) = 1 - (1 - t/T)^2, e a peca `i` entra quando f chega a (i+1)/n. A ultima
 * entra exatamente em `duracaoMs`.
 */
export function temposDoMarcaTexto(n: number, duracaoMs = MARCA_TEXTO.duracaoMs): number[] {
  return Array.from({ length: n }, (_, i) => Math.round(duracaoMs * (1 - Math.sqrt(1 - (i + 1) / n))));
}

// O LAYOUT da abertura, em um lugar so: o Partner copia estes numeros (DEC-238), so trocando as cores.
export const LAYOUT_DA_ABERTURA = {
  /** Centro do V, como fracao da altura da tela (o V tem o tamanho do V do splash: 35,8% da largura). */
  centroDoV: 0.22,
  /** Topo do bloco da dica, como fracao da altura da tela. */
  topoDaDica: 0.5,
  /** Margem lateral do bloco da dica. */
  margemLateral: 28,
  fonteDoTitulo: "Archivo_800ExtraBold",
  tamanhoDoTitulo: 25,
  alturaDaLinhaDoTitulo: 38,
};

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
  // Quantas pecas do marca-texto ja tem fundo (a palavra, com um espaco de folga de cada lado quando ha).
  const [marcadas, setMarcadas] = useState(0);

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

  // A dica chega quando o armazenamento responder e entra num fade: nunca atrasa o V nem a saída (DEC-145).
  useEffect(() => {
    let ativo = true;
    sortearDicaDaAbertura().then((d) => {
      if (!ativo) return;
      setDica(d);
      Animated.timing(aparecer, { toValue: 1, duration: MS.entrada, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
    });
    return () => {
      ativo = false;
    };
  }, [aparecer]);

  // O marca-texto se desenha uma vez por dica. A palavra segue legivel o tempo todo: a peca sem fundo e branca
  // sobre o forest, e a que ganha o fundo vira forest sobre branco. Com movimento reduzido ja vem inteiro.
  useEffect(() => {
    if (!dica) return;
    const p = partesDaDica(dica);
    const pecas = p.marca.length + (p.folgaAntes ? 1 : 0) + (p.folgaDepois ? 1 : 0);
    let ativo = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    movimentoReduzido().then((reduzido) => {
      if (!ativo) return;
      if (reduzido) {
        setMarcadas(pecas);
        return;
      }
      temposDoMarcaTexto(pecas).forEach((t, i) => {
        timers.push(setTimeout(() => ativo && setMarcadas(i + 1), MARCA_TEXTO.atrasoMs + t));
      });
    });
    return () => {
      ativo = false;
      timers.forEach(clearTimeout);
    };
  }, [dica]);

  // A respiração só começa depois de saber se a pessoa pediu para reduzir o movimento.
  useEffect(() => {
    vivo.current = true;
    movimentoReduzido().then((reduzido) => {
      if (!vivo.current || reduzido) return;
      const meia = { duration: RESPIRACAO.cicloMs / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true };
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

  const partes = dica ? partesDaDica(dica) : null;
  const pecasDaMarca = partes ? [...(partes.folgaAntes ? [" "] : []), ...partes.marca.split(""), ...(partes.folgaDepois ? [" "] : [])] : [];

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
      {/* Topo forest: icones claros na barra de status (status-bar-visivel). */}
      <BarraDeStatusClara />
      {/* O V, parado, na metade de cima (centro a 22% da altura). */}
      <Animated.Image
        testID="abertura-v"
        source={LOGO_V}
        resizeMode="contain"
        style={[v, { position: "absolute", top: Math.round(height * LAYOUT_DA_ABERTURA.centroDoV - v.height / 2), tintColor: BRANCO_DA_ABERTURA }]}
      />
      {dica ? (
        <Animated.View
          testID="abertura-dica"
          style={{
            position: "absolute",
            left: LAYOUT_DA_ABERTURA.margemLateral,
            right: LAYOUT_DA_ABERTURA.margemLateral,
            top: Math.round(height * LAYOUT_DA_ABERTURA.topoDaDica),
            opacity: Animated.multiply(
              aparecer,
              respiracao.interpolate({ inputRange: [0, 1], outputRange: [1, RESPIRACAO.opacidadeMinima] })
            ),
            transform: [{ scale: respiracao.interpolate({ inputRange: [0, 1], outputRange: [1, RESPIRACAO.escalaMaxima] }) }],
          }}
        >
          {/* lineHeight folgado: a caixa do marca-texto cobre a linha inteira e a palavra sozinha na 2ª linha, com acento, não corta. */}
          <Text testID="abertura-titulo" style={{ fontFamily: LAYOUT_DA_ABERTURA.fonteDoTitulo, fontSize: LAYOUT_DA_ABERTURA.tamanhoDoTitulo, lineHeight: LAYOUT_DA_ABERTURA.alturaDaLinhaDoTitulo, color: BRANCO_DA_ABERTURA }}>
            {partes?.antes}
            <Text testID="abertura-marca">
              {pecasDaMarca.map((peca, i) => (
                <Text
                  key={i}
                  testID={`abertura-marca-${i}`}
                  style={i < marcadas ? { backgroundColor: BRANCO_DA_ABERTURA, color: cores.forest } : undefined}
                >
                  {peca}
                </Text>
              ))}
            </Text>
            {partes?.depois}
          </Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
