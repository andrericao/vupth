import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useTema } from '@hooks/useTema';
import { movimentoReduzido } from '@utils/motion';

// Abertura do app enquanto o portao de readiness (PRD_BACKEND 18c) espera o
// backend. Tela da marca, sem citar servidor, API ou demora.
//
// ABERTURA SO DE MARCA (DEC-236/247): o V chega da esquerda com rastro, assenta
// e o nome entra logo depois. As frases que giravam aqui sairam: mensagem de
// produto mora no onboarding, que e onde a pessoa tem tempo de ler e escolher.
// O desenho e o motion sao os mesmos do Partner; o que muda e o tema do app.
//
// MINIMO DE 1,3 s: o suficiente para a chegada do V e do nome. O portao de
// readiness continua sendo o tempo real; a abertura nao inventa espera.

const LOGO_V = require('../../assets/logo-v.png');
// O PNG do V e espelhado (as linhas de velocidade apontam para a esquerda, entao
// o V "anda" para a direita) e inclinado 10 graus, o mesmo italico do wordmark.
// A inclinacao alarga o arquivo: o glifo ocupa 306 dos 352 px de largura.
const ARQUIVO_DO_V = { largura: 352, altura: 256, larguraDoGlifo: 306 };
// O splash nativo e o `splash.png` de 1284x2778 com `resizeMode: contain`, e o V
// nele mede 460 px de largura.
const SPLASH = { largura: 1284, altura: 2778, larguraDoV: 460 };

export function tamanhoDoV(larguraDaTela: number, alturaDaTela: number) {
  const escala = Math.min(larguraDaTela / SPLASH.largura, alturaDaTela / SPLASH.altura);
  const glifo = SPLASH.larguraDoV * escala;
  const width = Math.round(glifo * (ARQUIVO_DO_V.largura / ARQUIVO_DO_V.larguraDoGlifo));
  return { width, height: Math.round(width * (ARQUIVO_DO_V.altura / ARQUIVO_DO_V.largura)) };
}

/** Tempo minimo da abertura: a chegada do V e a entrada do nome. */
export const MINIMO_MS = 1300;

/** A chegada do V: ele entra da esquerda com rastro e o nome entra depois. */
export const CHEGADA = { distancia: 170, duracaoMs: 560, rastro: 3, espacoDoRastro: 26, nomeAtrasoMs: 340, nomeDuracaoMs: 380 };

/** O desenho e o mesmo nos dois apps: bloco de marca centrado, V e nome. */
export const LAYOUT_DA_ABERTURA = {
  margemLateral: 28,
  espacoEntreVupth: 14,
  fonteDoNome: 'Archivo_800ExtraBold',
  tamanhoDoNome: 30,
  espacoDaLetraDoNome: -1.5,
  inclinacaoDoNome: '-10deg',
  tamanhoDoNomeLargo: 36,
  alturaDoVNoLockup: 0.95,
  descidaDoNome: 0.22,
  espacoNoLockupLargo: 1,
};

type Props = {
  /** Fonte carregada e backend de pe: passado o minimo, a tela sai e `onSaiu` avisa. */
  pronto?: boolean;
  onSaiu?: () => void;
};

export function PreparingServer({ pronto = false, onSaiu }: Props) {
  const { width, height } = useWindowDimensions();
  const { cores } = useTema();
  const v = tamanhoDoV(width, height);
  const larga = width >= 768;
  const [chegada] = useState(() => new Animated.Value(0));
  const [entradaNome] = useState(() => new Animated.Value(0));
  const [minimo, setMinimo] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const vivo = useRef(true);
  const aoSair = useRef(onSaiu);

  useEffect(() => {
    aoSair.current = onSaiu;
  }, [onSaiu]);

  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  // O V chega e o nome entra; com movimento reduzido, tudo no lugar final.
  useEffect(() => {
    movimentoReduzido().then((reduzido) => {
      if (!vivo.current) return;
      if (reduzido) {
        chegada.setValue(1);
        entradaNome.setValue(1);
        return;
      }
      Animated.timing(chegada, {
        toValue: 1,
        duration: CHEGADA.duracaoMs,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      Animated.timing(entradaNome, {
        toValue: 1,
        duration: CHEGADA.nomeDuracaoMs,
        delay: CHEGADA.nomeAtrasoMs,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
  }, [chegada, entradaNome]);

  // O minimo conta da montagem; o portao pode abrir antes ou depois.
  useEffect(() => {
    const t = setTimeout(() => setMinimo(true), MINIMO_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!pronto || !minimo || saindo) return;
    movimentoReduzido().then(() => {
      if (!vivo.current) return;
      setSaindo(true);
      aoSair.current?.();
    });
  }, [pronto, minimo, saindo]);

  const tamanhoDoNome = larga ? LAYOUT_DA_ABERTURA.tamanhoDoNomeLargo : LAYOUT_DA_ABERTURA.tamanhoDoNome;
  const vNoLockup = {
    width: Math.round(tamanhoDoNome * LAYOUT_DA_ABERTURA.alturaDoVNoLockup * (352 / 256)),
    height: Math.round(tamanhoDoNome * LAYOUT_DA_ABERTURA.alturaDoVNoLockup),
  };
  const chegadaDoV = {
    tintColor: cores.textPrimary,
    opacity: chegada.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
    transform: [{ translateX: chegada.interpolate({ inputRange: [0, 1], outputRange: [-CHEGADA.distancia, 0] }) }],
  };
  const rastroDoV = (tamanho: { width: number; height: number }) =>
    Array.from({ length: CHEGADA.rastro }, (_, idx) => {
      const i = idx + 1;
      return (
        <Animated.Image
          key={`rastro-${i}`}
          accessible={false}
          source={LOGO_V}
          resizeMode="contain"
          style={[
            tamanho,
            {
              position: 'absolute',
              tintColor: cores.textPrimary,
              opacity: chegada.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, 0.16 / i, 0] }),
              transform: [
                {
                  translateX: chegada.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-(CHEGADA.distancia + CHEGADA.espacoDoRastro * i), -CHEGADA.espacoDoRastro * i],
                  }),
                },
              ],
            },
          ]}
        />
      );
    });

  return (
    <Animated.View
      testID="abertura"
      accessibilityLabel="Carregando"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: cores.background,
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: saindo ? 'none' : 'auto',
        },
      ]}
    >
      <View style={{ width: '100%', maxWidth: 720, alignItems: 'center', paddingHorizontal: LAYOUT_DA_ABERTURA.margemLateral }}>
        {larga ? (
          <View testID="abertura-lockup-horizontal" style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
            <View
              style={{
                position: 'relative',
                width: vNoLockup.width,
                height: vNoLockup.height,
                marginBottom: Math.round(tamanhoDoNome * LAYOUT_DA_ABERTURA.descidaDoNome),
              }}
            >
              {rastroDoV(vNoLockup)}
              <Animated.Image
                testID="abertura-v-pulsando"
                accessible
                accessibilityLabel="Vupth, abrindo"
                source={LOGO_V}
                resizeMode="contain"
                style={[vNoLockup, chegadaDoV]}
              />
            </View>
            <Animated.View
              style={{
                opacity: entradaNome,
                transform: [{ translateY: entradaNome.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
              }}
            >
              <View style={{ transform: [{ skewX: LAYOUT_DA_ABERTURA.inclinacaoDoNome }] }}>
                <Text
                  testID="abertura-nome"
                  accessible={false}
                  style={{
                    marginLeft: LAYOUT_DA_ABERTURA.espacoNoLockupLargo,
                    fontFamily: LAYOUT_DA_ABERTURA.fonteDoNome,
                    fontSize: tamanhoDoNome,
                    letterSpacing: LAYOUT_DA_ABERTURA.espacoDaLetraDoNome,
                    color: cores.textPrimary,
                  }}
                >
                  upth
                </Text>
              </View>
            </Animated.View>
          </View>
        ) : (
          <>
            <View style={{ position: 'relative', width: v.width, height: v.height }}>
              {rastroDoV(v)}
              <Animated.Image
                testID="abertura-v-pulsando"
                accessible
                accessibilityLabel="Vupth, abrindo"
                source={LOGO_V}
                resizeMode="contain"
                style={[v, chegadaDoV]}
              />
            </View>
            <Animated.View
              testID="abertura-nome-inclinado"
              style={{
                marginTop: LAYOUT_DA_ABERTURA.espacoEntreVupth,
                opacity: entradaNome,
                transform: [
                  { translateY: entradaNome.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
                  { skewX: LAYOUT_DA_ABERTURA.inclinacaoDoNome },
                ],
              }}
            >
              <Text
                testID="abertura-nome"
                accessible={false}
                style={{
                  fontFamily: LAYOUT_DA_ABERTURA.fonteDoNome,
                  fontSize: tamanhoDoNome,
                  letterSpacing: LAYOUT_DA_ABERTURA.espacoDaLetraDoNome,
                  color: cores.textPrimary,
                  paddingLeft: LAYOUT_DA_ABERTURA.espacoDaLetraDoNome,
                }}
              >
                vupth
              </Text>
            </Animated.View>
          </>
        )}
      </View>
    </Animated.View>
  );
}
