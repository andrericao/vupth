#!/bin/bash
# A bateria do Client com UM comando (Andre, 03/10 — commit-sem-flag):
#
#   bash .maestro/bateria.sh              # pergunta: completa ou so as que nao passaram
#   bash .maestro/bateria.sh --sem-atualizacao   # pula a 00 (ou --com-atualizacao); sem a flag, pergunta
#   bash .maestro/bateria.sh --fumaca     # SO a versao (00) e a fumaca (00b, teto de 20 min no celular); a 1a fase
#   bash .maestro/bateria.sh --regressao  # a regressao completa; recusa se a fumaca nao passou neste commit
#   VUPTH_APP=teste bash .maestro/bateria.sh   # no app "VUPTH teste": o commit esperado e o da branch do item
#   bash .maestro/bateria.sh --completa   # roda todas, sem perguntar
#   bash .maestro/bateria.sh --falhas     # so as que nao passaram, sem perguntar
#   bash .maestro/bateria.sh --completa --publicar-ota  # publica o OTA da dev antes (publicar-ota.sh)
#   bash .maestro/bateria.sh --falhas --device emulator-5554  # num aparelho
#   bash .maestro/bateria.sh --completa --perfil celular|emulador  # forca o perfil
#                                         escolhido (DEC-33, comandos.html#emulador)
#
# Prepara o celular (setup.sh), acha sozinha o commit esperado (o ultimo da
# branch da pasta no GitHub — a dev e o OTA do canal preview), roda o roteiro e devolve o
# autofill e o corretor (restaurar.sh), mesmo se a rodada falhar.
#
# Ao fim, o relatorio etapa a etapa (✅/❌/⏭), na tela e em relatorio.txt.
# Os logs e prints de cada rodada caem em .maestro/logs/<data>, so no PC
# (DEC-383). Rodada
# verde nao guarda nada; rodada vermelha apaga as antigas e fica so a dela —
# a mesma regra do Partner (limpar-logs, 05/10).

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$DIR")"
export PATH="$PATH:$HOME/Android/Sdk/platform-tools:$HOME/.maestro/bin"
CANAL="${VUPTH_APP:-preview}"
case "$CANAL" in preview | teste) ;; *) echo "ERRO: VUPTH_APP aceita preview ou teste (veio '$CANAL')"; exit 2 ;; esac
export VUPTH_APP="$CANAL"
APP_ID="com.vupth.client.$CANAL"
API="https://vupth-backend-ia.onrender.com"

# Uma bateria por vez (DEC-17). A trava unica da DEC-33 (flock -n /tmp/vupth-maestro.lock) mora aqui dentro:
# a bateria se reabre sob o flock e segura a trava ate o restaurar.sh. So o
# pgrep deixou o Client comecar (11/10 00:41) com o Partner ainda no setup.sh,
# antes do java dele subir.
if [ -z "$VUPTH_TRAVA" ]; then
  VUPTH_TRAVA=1 flock -n -E 75 /tmp/vupth-maestro.lock bash "$0" "$@"
  SAIDA=$?
  [ "$SAIDA" = 75 ] && echo "ERRO: outra bateria segura /tmp/vupth-maestro.lock — espere ela terminar"
  exit "$SAIDA"
fi

# Os argumentos: o modo (--completa/--falhas) e o aparelho (--device <serial>).
# Antes so o $1 era lido, e o "--device emulator-5554" virava o modo (10/10).
MODO=""
ATUALIZAR=""
FASE=""
APARELHO=""
PERFIL=""
PUBLICAR_OTA=""
while [ $# -gt 0 ]; do
  case "$1" in
    --completa|--falhas) MODO="$1" ;;
    --fumaca) FASE="fumaca" ;;
    --sem-atualizacao) ATUALIZAR="n" ;;
    --com-atualizacao) ATUALIZAR="s" ;;
    --regressao) FASE="regressao" ;;
    --publicar-ota) PUBLICAR_OTA="--publicar-ota" ;;
    --device) APARELHO="$2"; shift ;;
    --perfil) PERFIL="$2"; shift ;;
  esac
  shift
done
# emulador (DEC-33): com o celular e o emulador no adb, --device escolhe um. O
# ANDROID_SERIAL vale para todo adb daqui, do setup.sh e do restaurar.sh; o
# Maestro recebe o mesmo.
MAESTRO_APARELHO=()
# LENTO (Andre, 11/10: "o emulador e mais lento mesmo, entao compense"):
# multiplica o timeout de todo extendedWaitUntil dos fluxos — 2 no emulador.
# PERFIL (maestro-perfil-celular-e-emulador, Andre, 31/10): um so conjunto de
# fluxos; o perfil sai de --perfil ou do serial do adb (emulator-* = emulador, o
# resto = celular; sem --device, do unico aparelho conectado). Ele escolhe o
# LENTO dos fluxos e os prazos por etapa abaixo.
if [ -z "$PERFIL" ]; then
  SERIAL="${APARELHO:-$(adb devices 2>/dev/null | awk 'NR>1 && $2=="device" {print $1}' | head -1)}"
  case "$SERIAL" in emulator-*) PERFIL=emulador ;; *) PERFIL=celular ;; esac
fi
case "$PERFIL" in
  emulador) LENTO=2 ;;
  celular) LENTO=1 ;;
  *) echo "ERRO: --perfil aceita celular ou emulador (veio '$PERFIL')"; exit 2 ;;
esac
echo "Perfil: $PERFIL (LENTO=$LENTO)"
if [ -n "$APARELHO" ]; then
  export ANDROID_SERIAL="$APARELHO"
  MAESTRO_APARELHO=(--device "$APARELHO")
fi

# Uma bateria por vez no aparelho (DEC-17): duas sessoes do Maestro no mesmo
# celular brigam pelo driver. Client e Partner usam o mesmo celular.
OUTRA=$(pgrep -af "^java .*maestro.cli.AppKt test")
if [ -n "$OUTRA" ]; then
  echo "ERRO: ja ha uma bateria do Maestro rodando neste computador — espere ela terminar:"
  echo "$OUTRA" | cut -c1-160
  exit 1
fi

# Limpeza da programacao em fila (orquestrador, 06/11, bateria 070919): no perfil emulador a bateria desliga o emulador
# ao sair, passe ou caia, para a maquina voltar livre. Celular nunca desliga. MANTER_EMULADOR=1 deixa ligado (rodar o
# --falhas logo depois da completa). Fica DEPOIS da checagem de outra bateria: o emulador dela nao e deste processo.
desligar_emulador() {
  [ "$PERFIL" = emulador ] || return 0
  if [ "${MANTER_EMULADOR:-}" = 1 ]; then echo "Emulador mantido ligado (MANTER_EMULADOR=1)."; return 0; fi
  local s espera
  for s in ${APARELHO:-$(adb devices 2>/dev/null | awk 'NR>1 && $1 ~ /^emulator-/ {print $1}')}; do
    case "$s" in emulator-*) echo "Desligando o emulador $s."; adb -s "$s" emu kill >/dev/null 2>&1 ;; esac
  done
  # O "emu kill" nao responde com o adb offline: sem o emulador sair em 15 s, corta o processo.
  for espera in 1 2 3 4 5; do
    pgrep -f 'qemu-system' >/dev/null 2>&1 || return 0
    sleep 3
  done
  echo "O emulador nao saiu pelo adb: cortando o processo."
  pkill -f 'qemu-system' 2>/dev/null
  return 0
}
# Antes do setup.sh: a bateria que cai nele tambem desliga.
trap 'desligar_emulador' EXIT

BATERIA=1 bash "$DIR/setup.sh" $PUBLICAR_OTA || exit 1
trap 'bash "$DIR/restaurar.sh"; desligar_emulador' EXIT

# A branch da pasta: a dev no vupth, a feat/nativewind na worktree dela.
BRANCH=$(git -C "$REPO" branch --show-current)
BRANCH_PASTA="$BRANCH"  # para onde vao os logs (DEC-28)
# Na cloud (DEC-26) nao ha OTA: o celular roda o da dev, depois do merge
# cloud->dev do Andre — o commit na linha da versao e o do merge.
[ "$BRANCH" = "cloud" ] && BRANCH=dev
git -C "$REPO" fetch -q origin "$BRANCH" 2>/dev/null
# O commit do OTA e o ultimo que nao seja chore(logs): o commit dos logs da propria bateria nao vai ao OTA
# e reprovaria a versao certa (de37ba25).
COMMIT=$(git -C "$REPO" log -1 --format=%H --invert-grep --grep='^chore(logs)' "origin/$BRANCH" | cut -c1-8)
[ -n "$COMMIT" ] || COMMIT=$(git -C "$REPO" rev-parse --short=8 "origin/$BRANCH")
echo "Commit esperado no app: $COMMIT (origin/$BRANCH, sem chore(logs))"
# maestro-emergencia (DEC-203, 14/11): com o guarda do OTA bloqueando (o nativo mudou, falta build novo; DEC-152), o
# CI nao publica e o aparelho nunca chega a dev. A 00 esperava a dev e estourava os 600 s sem dizer por que (bateria
# 2026-11-14_064741: eas.json e expoConfig mudaram em 0c4e340a e 4d6c7d7e; o ultimo OTA era o 1f50e1d7). Agora: guarda
# bloqueado -> o esperado e o ULTIMO OTA PUBLICADO (ultimo-ota.sh, pelo EAS), e o relatorio avisa que o codigo desde
# entao nao esta no aparelho. Sem dar para saber o ultimo OTA, para na hora (nao gasta os 600 s).
AVISO_OTA=""
NODE_BIN="$(command -v node)"; [ -n "$NODE_BIN" ] || NODE_BIN="$(ls -1 "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | tail -1)"
if [ "$BRANCH" = dev ] && [ -n "$NODE_BIN" ] && ! (cd "$REPO" && "$NODE_BIN" tools/guardaOta.js >/dev/null 2>&1); then
  OTA=$(bash "$DIR/ultimo-ota.sh" "$CANAL")
  if [ -z "$OTA" ]; then
    echo "⛔ O guarda do OTA bloqueia (falta build novo) e nao consegui ler o ultimo OTA no EAS (eas login?). A 00 nao tem o que conferir."
    exit 4
  fi
  FORA=$(git -C "$REPO" log --oneline --invert-grep --grep='^chore(logs)' "$OTA..origin/$BRANCH" 2>/dev/null | wc -l)
  AVISO_OTA="⚠️ OTA bloqueado pelo guarda (falta build novo): o aparelho roda o ultimo OTA, $OTA; $FORA commit(s) da $BRANCH ficam fora desta bateria."
  echo "$AVISO_OTA"
  COMMIT="$OTA"
fi
# A 00 aceita o commit esperado OU um chore(logs) filho dele (o OTA publicado do HEAD
# carrega o hash do commit de log, e reprovava a versao certa: 77024f82, 31/10). Os
# fluxos recebem a lista como regex "a|b" em COMMIT_ACEITOS.
COMMIT_ACEITOS="$COMMIT"
for h in $(git -C "$REPO" log --format='%h %s' --abbrev=8 "$COMMIT..origin/$BRANCH" 2>/dev/null | awk '$2 ~ /^chore\(logs\)/ {print $1}'); do
  COMMIT_ACEITOS="$COMMIT_ACEITOS|$h"
done

# Supervisao (bateria-supervisionada, DEC-15) — o mesmo formato do Partner.
# Sem resposta em 1 min, segue sem supervisao.
#   0 = sozinha: o papel do profissional e feito pela API.
#   1 = um tipo de usuario: o Andre so acompanha.
#   2 = os dois: o Andre e o profissional, no Partner do segundo celular —
#       fecha a fila (etapa 08) e aceita o pedido de corte (etapa 10); a
#       bateria espera ate 5 min por cada acao.
SUPERVISAO=0
read -r -t 60 -p "Teste com supervisao? (s/N) " RESP
if [ "$RESP" = "s" ] || [ "$RESP" = "S" ]; then
  SUPERVISAO=1
  read -r -t 60 -p "Um tipo de usuario ou os dois? (1/2) " RESP
  [ "$RESP" = "2" ] && SUPERVISAO=2
fi
echo ""
# Os 6 ultimos digitos do relogio em segundos: contas novas a cada rodada.
TAG=$(date +%s | tail -c 7)
case "$SUPERVISAO" in
  0) echo "Sem supervisao." ;;
  1) echo "Supervisionada, so o Client." ;;
  2) echo "Supervisionada, Client e Partner. No segundo celular, o Partner (senha Teste@123):"
     # Cada etapa tem a conta dela (TAG + numero da etapa); entre na conta
     # quando a etapa comecar (depois do passo NN.P3).
     echo "   👤 etapa 08: entre em prop_c${TAG}08@teste.com e, quando aparecer \"08.0A\", feche a fila (ate 5 min)"
     echo "   👤 etapa 10: entre em prop_c${TAG}10@teste.com e, quando aparecer \"10.0A\", aceite o pedido (ate 5 min)"
     echo "   👤 etapa 11: entre em prop_c${TAG}11@teste.com e, quando aparecer \"10.0A\", aceite o pedido (ate 5 min)" ;;
esac
echo ""

LOGS="$DIR/logs"
RODADA="$LOGS/$(date +%Y-%m-%d_%H%M%S)"
mkdir -p "$RODADA"
echo "Logs desta rodada: ${RODADA#$REPO/}"
echo ""

# bateria-nao-para (modelo do Partner): cada etapa de avulsas/ roda num
# `maestro test` proprio e prepara o estado dela pela API. Se uma falha, ela
# fica registrada e a proxima roda. So a 00 (a versao) para tudo: com o
# commit errado no aparelho, nenhuma etapa diz nada.
#
# Uma etapa so: ETAPAS="05 06" bash .maestro/bateria.sh
ETAPAS_PADRAO="00b 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 16b 16c 17 18 19 20 21a 21b 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 39 45 46 47"
# Fases (André, 01/11): 1) a versao (00) so confere a atualizacao; 2) a fumaca (00b) tem teto (20 min no celular) contado do
# inicio dela; 3) passou, a vez vai para as outras equipes; 4) so depois a regressao completa. A regressao nao
# repete a fumaca, mas recusa rodar se a fumaca nao passou NESTE commit (aprovados.txt).
# Teto por perfil: celular 1200 s (DEC-367, 17/12: as de 13/12 estouraram os 600 s na 00b.04, ainda avancando;
# o preparo com login + o L0 gastam ~4min30s); emulador 600 s POR CHAMADA (a fumaca la sao duas, ver fumaca_em_duas).
case "$PERFIL" in emulador) FUMACA_PRAZO="${FUMACA_PRAZO:-600}" ;; *) FUMACA_PRAZO="${FUMACA_PRAZO:-1200}" ;; esac
case "$FASE" in
  fumaca) ETAPAS=${ETAPAS:-"00b"} ;;
  regressao) ETAPAS=${ETAPAS:-"${ETAPAS_PADRAO#00b }"} ;;
  *) ETAPAS=${ETAPAS:-"$ETAPAS_PADRAO"} ;;
esac

# bateria-conjunta: as etapas que abrem o Partner no mesmo celular. Precisam do
# APK do Partner instalado e do vupth-partner clonado ao lado do vupth (os
# subfluxos sao lidos de la). Sem um dos dois, elas ficam como ⏭.
CONJUNTAS="00b 18 19 21b 22 31 39"

# A 13 (push da vez) depende do push do sistema; no emulador o app nao oferece
# a tela 10 nem pede token (Device.isDevice, bateria 11/10 06:06, 13.A7). Fica
# como ⏭ no emulador e roda no celular. A 24 (a tela do push) tambem: a tela 10
# so vem no aparelho (bateria 11/10 23:57, 24.04).
# A 21 (atraso) derruba o emulador na 21.0B, logo que o Client deveria mostrar
# o aviso do 1o atraso (6 vezes em 11/10; nunca passou dali). Suspeita do app:
# vai ao celular do Andre, com o logcat (orquestrador, 11/10 15h30).
# etapas-curtas (15/10): a 21 virou 21a (abrir a fila pelo card, curta, roda no
# emulador) e 21b (a espera com o Client fechado, o Partner e o aviso) — so a
# 21b fica no celular.
SO_NO_CELULAR="13 21b 24"
PARTNER_OK=1
[ -d "$(dirname "$REPO")/vupth-partner/.maestro/conjunta" ] || PARTNER_OK=0
adb shell pm list packages 2>/dev/null | grep -q "com.vupth.partner.preview" || PARTNER_OK=0

# bateria-pula-aprovados (Andre, 05/10): a etapa verde grava a marca com o
# commit em aprovados.txt (no .gitignore); a proxima rodada no MESMO commit a
# pula. --completa roda tudo e recomeca as marcas.
#
# A pergunta (Andre, 09/10 noite: "quero que o script pergunte se e para rodar
# o teste completo ou apenas os que nao passaram"). "So as que nao passaram"
# pula toda etapa ja verde em aprovados.txt, de qualquer commit; sem resposta
# em 1 min, segue assim.
APROVADOS="$DIR/aprovados.txt"
if [ "$MODO" != "--completa" ] && [ "$MODO" != "--falhas" ]; then
  read -r -t 60 -p "Rodar a bateria completa ou só as que não passaram? (c = completa / F = só as falhas) " RESP
  echo ""
  if [ "$RESP" = "c" ] || [ "$RESP" = "C" ]; then MODO="--completa"; else MODO="--falhas"; fi
fi
FUMACA_MARCA=$(grep "^00b " "$APROVADOS" 2>/dev/null)
if [ "$MODO" = "--completa" ]; then
  rm -f "$APROVADOS"
  # A marca da fumaca nao some com a regressao completa: ela vale por commit.
  [ -n "$FUMACA_MARCA" ] && echo "$FUMACA_MARCA" > "$APROVADOS"
  echo "Completa: todas as etapas rodam."
else
  echo "Só as que não passaram: as etapas já verdes em aprovados.txt ficam como ⏭."
fi
touch "$APROVADOS"
aprovada() { grep -q "^$1 " "$APROVADOS"; }
fumaca_neste_commit() { grep -q "^00b $COMMIT\$" "$APROVADOS"; }
if [ "$FASE" = "regressao" ] && ! fumaca_neste_commit; then
  echo "⛔ A regressao so roda depois da fumaca verde neste commit ($COMMIT). Rode: bash .maestro/bateria.sh --fumaca"
  exit 3
fi
aprovar() { grep -vE "^$1 " "$APROVADOS" > "$APROVADOS.tmp"; echo "$1 $COMMIT" >> "$APROVADOS.tmp"; mv "$APROVADOS.tmp" "$APROVADOS"; }

# Os prints "para o Andre" (apoio/para_o_andre.yaml) e a linha do que olhar.
PARA_O_ANDRE="$RODADA/para-o-andre"
# bateria 10/11 09:27: o console do Maestro nao traz a saida do console.log, so o eco do comando
# ("...com o nome ' + NOME_CAMPANHA)}... COMPLETED"), e era isso que ia ao relatorio. Limpa o eco: troca a
# variavel pelo nome da campanha ($1), tira o resto do script e o estado, e descarta a linha que ainda
# tiver codigo. So para o PULADO-CAMPANHA; o para-o-andre.txt le o yaml (abaixo).
limpar_marcador() {
  local nome="${1//|/ }"
  sed -E "s|' \+ NOME_CAMPANHA|${nome//&/\\&}|; s/'?\)\}\.\.\.( [A-Z]+)?\$//; s/\.\.\.( [A-Z]+)?\$//" \
    | grep -vF -e "' +" -e '${' | awk 'NF && !visto[$0]++'
}
# Mesmo conserto do Partner (3884b47, DEC-68): o console do Maestro traz o evalScript sem avaliar, entao o
# O_QUE de cada print vem do proprio yaml: a linha O_QUE logo abaixo do NOME do print.
o_que_do_print() { # $1 = NOME do print
  # NOME e O_QUE com ou sem aspas; NOME com ${VAR} casa com qualquer valor.
  cat "$DIR"/{etapas,avulsas,apoio,partes}/*.yaml 2>/dev/null | awk -v alvo="$1" '
    function limpa(v) { sub(/^[ \t]*[A-Z_]+:[ \t]*/, "", v); sub(/[ \t]+$/, "", v); gsub(/^"|"$/, "", v); return v }
    /^[ \t]*NOME:/ {
      n = limpa($0); achou = 0
      if (n == alvo) achou = 1
      else if (index(n, "${")) {
        pre = n; sub(/\$\{.*/, "", pre); pos = n; sub(/.*\}/, "", pos)
        if (length(alvo) >= length(pre) + length(pos) && substr(alvo, 1, length(pre)) == pre &&
            substr(alvo, length(alvo) - length(pos) + 1) == pos) achou = 1
      }
      next
    }
    achou && /^[ \t]*O_QUE:/ { print limpa($0); exit }
    { achou = 0 }'
}
juntar_para_o_andre() {
  local pasta="$1" achados
  achados=$(find "$pasta" "$PWD" -maxdepth 2 -name 'para-o-andre_*.png' 2>/dev/null)
  [ -n "$achados" ] || return 0
  mkdir -p "$PARA_O_ANDRE"
  echo "$achados" | while IFS= read -r f; do
    [ -f "$f" ] || continue
    local nome o_que
    nome=$(basename "$f" .png); nome=${nome#para-o-andre_}
    o_que=$(o_que_do_print "$nome")
    echo "$nome — ${o_que:-(sem descricao no yaml)}" >> "$PARA_O_ANDRE/para-o-andre.txt"
    mv "$f" "$PARA_O_ANDRE/"
  done
  return 0
}

# O passo NN.MM que falhou: o ULTIMO "NN.MM · ..." que comecou e nao terminou
# no maestro.log da etapa (o mais de dentro). Tambem os rotulos com letra (00b.L1, 22.0Aa) e os do Partner
# (PJ1.01): sem eles a fumaca 2026-11-04_113213 dizia "antes do primeiro passo" com 18 min de etapa.
passos() { grep -oP 'runCommands\$lambda\$\d+: \K[0-9A-Z]{2}[0-9A-Za-z]*\.[0-9A-Za-z]+ · .*(?= ('"$2"')$)' "$1/maestro.log" 2>/dev/null; }
falhou_em() { passos "$1" RUNNING | grep -vxFf <(passos "$1" 'COMPLETED|SKIPPED') | tail -1; }

# Prazo por etapa, em segundos (maestro-trava-na-atualizacao): passou, a etapa reprova
# com "TEMPO ESGOTADO" no relatorio. Sobrescreva por ambiente se uma etapa pedir mais.
# O celular e rapido: prazo menor (reprova antes); o emulador mantem os de sempre.
case "$PERFIL" in
  emulador) ETAPA_PRAZO="${ETAPA_PRAZO:-1500}"; ATUALIZACAO_PRAZO="${ATUALIZACAO_PRAZO:-1200}" ;;
  # A tolerancia da fila (05 e 06) e tempo de RELOGIO, ate 15 min: um prazo de 900 s no celular reprovava a 05.1D por
  # tempo (bateria 155718, 15min27s). So a atualizacao (00) encurta no celular.
  *) ETAPA_PRAZO="${ETAPA_PRAZO:-1500}"; ATUALIZACAO_PRAZO="${ATUALIZACAO_PRAZO:-600}" ;;
esac

# maestro-travado-no-inicio (26/12, visto no Partner, rodada 024615): o Maestro escolhe o celular e fica mudo ate o prazo da
# etapa, sem dar um passo. Normal: o 1o passo sai em 20 a 35 s. Sem nenhum em INICIO_MAX, encerra so o Maestro desta
# etapa e escreve a marca, para o rodar() repetir uma vez (nada foi criado ainda: serve o mesmo TAG).
INICIO_MAX="${INICIO_MAX:-240}"
MUDO="o Maestro ficou mudo no início, duas vezes (não é o app)"
vigiar_inicio() { # $1 = pasta da etapa
  sleep "$INICIO_MAX"
  grep -qE 'RUNNING|COMPLETED' "$1/maestro.log" 2>/dev/null && return 0
  echo mudo > "$1/sem-inicio"
  pkill -f -- "--debug-output $1 " 2>/dev/null
  sleep 10
  pkill -KILL -f -- "--debug-output $1 " 2>/dev/null
  return 0
}

# Roda uma etapa na pasta dela; devolve o status do maestro. Sem o 2o argumento, o fluxo e a avulsa da etapa.
rodar() {
  local nome="$1" pasta="$RODADA/$1" fluxo="${2:-$DIR/avulsas/$1.yaml}"
  mkdir -p "$pasta"
  echo "=== $nome ==="
  # O logcat (avisos e erros) da etapa: a 21 derruba o aparelho na 21.0B e o
  # Maestro nao tem print desse instante (11/10, 5 vezes). Fica so na etapa que
  # falha (a verde apaga a pasta), cortado nas ultimas 3000 linhas.
  adb logcat -c 2>/dev/null
  adb logcat -v time '*:W' > "$pasta/logcat.txt" 2>/dev/null &
  local logcat=$!
  # So o app (JS, queda e OTA), sem o ruido do Maestro e sem o corte nas ultimas linhas: a fumaca reprovou com tela
  # branca (01/11) e o logcat de 3000 linhas so tinha o Maestro.
  adb logcat -v time ReactNativeJS:V ReactNative:V AndroidRuntime:V ExpoUpdates:V Expo:V Sentry:V DEBUG:V '*:S' > "$pasta/logcat-app.txt" 2>/dev/null &
  local logcat_app=$!
  # maestro-trava-na-atualizacao (Andre, 28/10): etapa que passa do prazo REPROVA
  # (124), em vez de a bateria ficar parada para sempre. A 00 (versao) tem prazo proprio.
  local prazo="$ETAPA_PRAZO" verificada=1
  [ "$nome" = "00_atualizacao" ] && { prazo="$ATUALIZACAO_PRAZO"; verificada=0; }
  case "$nome" in 00b_*) prazo="$FUMACA_PRAZO" ;; esac
  PRAZO_USADO="$prazo"
  local volta vigia vez
  for vez in 1 2; do
    : > "$pasta/sem-inicio"
    vigiar_inicio "$pasta" &
    vigia=$!
    timeout -k 30 "$prazo" maestro "${MAESTRO_APARELHO[@]}" test \
      -e APP_ID="$APP_ID" -e API="$API" -e SENHA=Teste@123 -e COMMIT="$COMMIT_ACEITOS" \
      -e TAG="$TAG" -e SUPERVISAO="$SUPERVISAO" -e LENTO="$LENTO" -e PERFIL="$PERFIL" -e VERSAO_VERIFICADA="$verificada" \
      --debug-output "$pasta" --flatten-debug-output \
      --test-output-dir "$pasta" \
      "$fluxo" 2>&1 | tee "$pasta/console.txt"
    volta="${PIPESTATUS[0]}"
    pkill -P "$vigia" 2>/dev/null; kill "$vigia" 2>/dev/null; wait "$vigia" 2>/dev/null
    [ -s "$pasta/sem-inicio" ] || break
    volta=125   # mudo no inicio: nao e o app nem o fluxo
    [ "$vez" = 2 ] && break
    echo "   ↻ $nome · o Maestro ficou mudo no início (${INICIO_MAX}s): repetida uma vez" | tee -a "$RODADA/relatorio.txt"
    adb forward --remove-all >/dev/null 2>&1
  done
  kill "$logcat" "$logcat_app" 2>/dev/null
  # teste-apaga-o-que-criou (DEC-469): o que a limpeza da etapa apagou (ou nao) fica no relatorio, que sobra
  # tambem na rodada verde (a pasta da etapa verde e apagada).
  grep -h "JsConsole: limpeza" "$pasta/maestro.log" 2>/dev/null | sed "s/.*JsConsole: /   🧹 $nome · /" |
    tee -a "$RODADA/relatorio.txt"
  tail -n 3000 "$pasta/logcat.txt" > "$pasta/logcat.tmp" 2>/dev/null && mv "$pasta/logcat.tmp" "$pasta/logcat.txt"
  return "$volta"
}

# fumaca-em-duas-chamadas (André, 07/11): o emulador cai do adb com ~630 s de Maestro seguido, em qualquer RAM testada
# (rodadas 085403 a 104518), e o celular nao pode ficar desbloqueado. No emulador a fumaca vira duas chamadas, na mesma
# ordem e com os mesmos passos: partes/00b_fumaca_1 (preparo e login, ~6min30s) e partes/00b_fumaca_2 (loja, fila,
# Partner e pagamento, ~6min). O app fica aberto entre elas; a 2a acha pela TAG e pela API o que a 1a criou. O teto
# FUMACA_PRAZO vale para cada chamada. As duas usam a pasta 00b_fumaca: a que falha e a que fica nela.
fumaca_em_duas() {
  rodar "$1" "$DIR/partes/$1_1.yaml" && rodar "$1" "$DIR/partes/$1_2.yaml"
}

# A etapa na bateria: so a fumaca no emulador muda de forma; o celular segue numa chamada so.
rodar_etapa() {
  case "$PERFIL:$1" in
    emulador:00b_fumaca) fumaca_em_duas "$1" ;;
    *) rodar "$1" ;;
  esac
}

# O print da falha com o nome do passo (DEC-16), na pasta da rodada.
print_da_falha() {
  local pasta="$1" passo="$2" print nome
  print=$(ls -t "$pasta"/screenshot-❌-*.png 2>/dev/null | head -1)
  [ -n "$print" ] || return 0
  nome=$(printf '%s' "${passo:-00.00 · antes do primeiro passo}" | iconv -f utf-8 -t ascii//TRANSLIT 2>/dev/null |
    tr '[:upper:]' '[:lower:]' | sed -E 's/^([0-9]{2}\.[0-9a-z]{2})[^a-z0-9]*/\1_/; s/[^a-z0-9._]+/-/g; s/-+$//')
  cp "$print" "$RODADA/FALHA_${nome}.png"
  echo "   print: ${RODADA#$REPO/}/FALHA_${nome}.png"
}

# A loja de cada etapa abre das 00:00 as 23:59 (loja_aberta.js): montada antes
# da meia-noite e conferida depois, ela vira o dia e a etapa cai sem bug nenhum
# (bateria de 09/10 23:42: a 04 montou a loja e parou em 04.02 as 00:00:43).
# Etapa que comecaria a partir das 23:50 espera ate 00:02.
longe_da_meia_noite() {
  local agora=$((10#$(date +%H) * 60 + 10#$(date +%M)))
  [ "$agora" -ge $((23 * 60 + 50)) ] || [ "$agora" -lt 2 ] || return 0
  local espera=$(( ($(date -d 'tomorrow 00:02' +%s) - $(date +%s)) ))
  [ "$agora" -lt 2 ] && espera=$(( $(date -d 'today 00:02' +%s) - $(date +%s) ))
  echo "   meia-noite perto: espera ${espera}s antes da etapa"
  sleep "$espera"
}

# maestro-atualizacao-por-commit (Andre, 28/10): o commit ja verificado fica em
# versao-verificada.txt (no .gitignore), junto da hora da instalacao do APK no
# aparelho — reinstalar o APK volta ao bundle de fabrica e invalida a marca. Mesmo
# commit, mesmo aparelho: a 00 nao roda; commit novo: roda e grava o novo valor.
VERIFICADA="$DIR/versao-verificada.txt"
INSTALACAO=$(adb shell dumpsys package "$APP_ID" 2>/dev/null | grep -m1 lastUpdateTime | tr -d '[:space:]')
MARCA="${APARELHO:-celular} $COMMIT $INSTALACAO"
if [ "$MODO" != "--completa" ] && [ -n "$INSTALACAO" ] && [ "$(cat "$VERIFICADA" 2>/dev/null)" = "$MARCA" ]; then
  VERSAO_OK=1
  echo "⏭ 00 · versão $COMMIT já verificada neste aparelho"
else
  # Verificar a atualizacao atrasa muito (Andre, 01/11): pergunta. "n" segue direto para os testes, sem a 00
  # (o app que ja passou da conferencia nao precisa dela de novo). Sem resposta em 1 min, verifica (o seguro).
  if [ -z "$ATUALIZAR" ]; then
    read -r -t 60 -p "Verificar a atualização do app antes dos testes? (s = verificar / n = ir direto aos testes) [s] " RESP_ATU
    echo ""
    case "$RESP_ATU" in n|N) ATUALIZAR="n" ;; *) ATUALIZAR="s" ;; esac
  fi
  if [ "$ATUALIZAR" = "n" ]; then
    VERSAO_OK=2
    echo "⏭ 00 · versão: sem verificar a atualização, a pedido (os testes seguem direto)"
  else
    VERSAO_OK=0
    rm -f "$VERIFICADA"
  fi
fi

STATUS=0
: > "$RODADA/relatorio.txt"
[ -n "$AVISO_OTA" ] && echo "$AVISO_OTA" >> "$RODADA/relatorio.txt"
VOLTA_00=0
[ "$VERSAO_OK" = 0 ] && { rodar 00_atualizacao; VOLTA_00=$?; }
if [ "$VOLTA_00" -ne 0 ]; then
  [ "$VOLTA_00" -eq 124 ] && echo "⏱ 00 · TEMPO ESGOTADO (${ATUALIZACAO_PRAZO}s)" | tee -a "$RODADA/relatorio.txt"
  [ "$VOLTA_00" -eq 125 ] && echo "⏱ 00 · $MUDO" | tee -a "$RODADA/relatorio.txt"
  PASSO=$(falhou_em "$RODADA/00_atualizacao")
  echo "❌ 00 · versão — ${PASSO:-antes do primeiro passo}" | tee -a "$RODADA/relatorio.txt"
  print_da_falha "$RODADA/00_atualizacao" "$PASSO"
  echo "A versão no aparelho não é a $COMMIT: nenhuma etapa rodou."
  STATUS=1
else
  if [ "$VERSAO_OK" = 2 ]; then
    echo "⏭ 00 · versão (atualização não verificada, a pedido)" >> "$RODADA/relatorio.txt"
  elif [ "$VERSAO_OK" = 1 ]; then
    echo "⏭ 00 · versão (commit $COMMIT já verificado)" >> "$RODADA/relatorio.txt"
  else
    echo "✅ 00 · versão" >> "$RODADA/relatorio.txt"
    [ -n "$INSTALACAO" ] && echo "$MARCA" > "$VERIFICADA"
  fi
  for n in $ETAPAS; do
    arquivo=$(basename "$(ls "$DIR"/avulsas/"$n"_*.yaml 2>/dev/null | head -1)" .yaml)
    if [ -z "$arquivo" ]; then
      echo "⏭  $n (não existe em avulsas/)" >> "$RODADA/relatorio.txt"
      continue
    fi
    if [ "$PARTNER_OK" = 0 ] && echo " $CONJUNTAS " | grep -q " $n "; then
      echo "⏭  $arquivo (conjunta: falta o APK do Partner ou o clone ../vupth-partner)" >> "$RODADA/relatorio.txt"
      continue
    fi
    if [ "$LENTO" = 2 ] && echo " $SO_NO_CELULAR " | grep -q " $n "; then
      case "$n" in
        13|24) por="o app não oferece push no emulador — Device.isDevice" ;;
        *)  por="o emulador cai nela; o André roda no celular" ;;
      esac
      echo "⏭  $arquivo (só no celular: $por)" >> "$RODADA/relatorio.txt"
      continue
    fi
    # A fumaça (00b) e o portao: --fumaca sempre roda; fora dela so e pulada se ja passou NESTE commit.
    if [ "$n" = "00b" ] && [ "$FASE" != "fumaca" ] && fumaca_neste_commit; then
      echo "⏭  $arquivo (fumaça já verde neste commit $COMMIT)" >> "$RODADA/relatorio.txt"
      continue
    fi
    if [ "$n" != "00b" ] && aprovada "$n"; then
      echo "⏭  $arquivo (já passou no $(grep "^$n " "$APROVADOS" | cut -d' ' -f2) — a completa roda de novo)" >> "$RODADA/relatorio.txt"
      continue
    fi
    longe_da_meia_noite
    # etapas-curtas (15/10): a duracao vai ao relatorio; a etapa que passa de
    # ~5 min e a candidata a virar partes (a verde apaga a pasta e o maestro.log).
    INICIO=$(date +%s)
    rodar_etapa "$arquivo"
    VOLTA=$?
    # O emulador some do adb por instantes ("device offline", 21 nas baterias de
    # 11/10 06:06, 07:02 e 09:58, cada vez num passo): nao e o fluxo. Espera o
    # aparelho voltar e roda a etapa de novo, uma vez.
    # Bateria 23/10 23:31 (02.P7): o driver do Maestro (dev.mobile.maestro, a instrumentacao)
    # crashou no emulador AOSP com o app subindo normal; so aparece no logcat da etapa.
    if [ "$VOLTA" -ne 0 ] && { grep -qE "device offline|UiAutomation not connected" "$RODADA/$arquivo/console.txt" 2>/dev/null \
        || grep -q "Crash of app dev.mobile.maestro" "$RODADA/$arquivo/logcat.txt" 2>/dev/null; }; then
      echo "↻ $arquivo: o aparelho saiu do adb ou o driver caiu — de novo, uma vez"
      timeout 120 adb wait-for-device
      sleep 10
      mv "$RODADA/$arquivo" "$RODADA/${arquivo}_1a_tentativa"   # guarda o logcat da queda
      # TAG novo: as contas da 1a tentativa ja existem (409 no 21.P0, 11/10 11:02).
      TAG_DA_RODADA=$TAG
      TAG=$(date +%s | tail -c 7)
      rodar_etapa "$arquivo"
      VOLTA=$?
      TAG=$TAG_DA_RODADA
    fi
    juntar_para_o_andre "$RODADA/$arquivo"
    DURA=$(( $(date +%s) - INICIO )); DURA="$((DURA / 60))min$(printf '%02d' $((DURA % 60)))s"
    if [ "$VOLTA" -eq 0 ] && grep -q 'PULADO-CAMPANHA:' "$RODADA/$arquivo/console.txt" 2>/dev/null; then
      # maestro-campanha-cupom-e-link: sem a campanha no ar a etapa pula (nao e falha nem aprovacao).
      CAMPANHA=$(grep -oP 'NOME_CAMPANHA: "\K[^"]+' "$DIR/avulsas/$arquivo.yaml" 2>/dev/null | head -1)
      echo "⏭  $arquivo ($(grep -oP 'PULADO-CAMPANHA: \K.*' "$RODADA/$arquivo/console.txt" | limpar_marcador "$CAMPANHA" | head -1))" >> "$RODADA/relatorio.txt"
      rm -rf "${RODADA:?}/$arquivo"
    elif [ "$VOLTA" -eq 0 ]; then
      echo "✅ $arquivo ($DURA)" >> "$RODADA/relatorio.txt"
      aprovar "$n"
      rm -rf "${RODADA:?}/$arquivo"   # verde: a pasta da etapa nao guarda nada
    else
      STATUS=1
      PASSO=$(falhou_em "$RODADA/$arquivo")
      MOTIVO=""; [ "$VOLTA" -eq 124 ] && MOTIVO=" — TEMPO ESGOTADO (${PRAZO_USADO:-$ETAPA_PRAZO}s)"
      [ "$VOLTA" -eq 125 ] && MOTIVO=" — $MUDO"
      echo "❌ $arquivo — parou em ${PASSO:-antes do primeiro passo} ($DURA)$MOTIVO" >> "$RODADA/relatorio.txt"
      echo "${PASSO:-}" > "$RODADA/$arquivo/falhou_em"
      print_da_falha "$RODADA/$arquivo" "$PASSO"
      # teste de fumaça (DEC-157): se a fumaça falha, o app instalado nao presta; as outras etapas nao dizem nada.
      if [ "$n" = "00b" ]; then
        echo "⛔ A fumaça (00b) falhou: a bateria para. Nada mais rodou." >> "$RODADA/relatorio.txt"
        break
      fi
    fi
  done
fi

echo ""
echo "=== Relatorio da rodada ==="
cat "$RODADA/relatorio.txt"
if [ "$FASE" = "fumaca" ]; then
  if [ "$STATUS" -eq 0 ]; then echo "✅ FUMAÇA VERDE no $COMMIT: a vez passa para as outras equipes; a regressao so depois das fumacas de todas."; else echo "❌ FUMAÇA FALHOU no $COMMIT: nada mais roda."; fi
fi

# Rodadas antigas (limpar-logs, a regra do Partner): ja foram lidas — a
# rodada desta vez e o estado atual. Verde ou vermelha, so ela pode ficar.
for antiga in "$LOGS"/*/; do
  antiga="${antiga%/}"
  [ "$antiga" = "$RODADA" ] || rm -rf "$antiga"
done

echo ""
if [ -d "$PARA_O_ANDRE" ]; then
  echo "👀 Para o Andre olhar: ${PARA_O_ANDRE#$REPO/} (o que olhar em para-o-andre.txt)"
fi
if [ "$STATUS" -eq 0 ] && [ ! -d "$PARA_O_ANDRE" ]; then
  rm -rf "$RODADA"
  echo "Bateria verde — nenhum log guardado."
elif [ "$STATUS" -eq 0 ]; then
  echo "Bateria verde — fica só a pasta para-o-andre."
else
  echo "Logs e prints em: ${RODADA#$REPO/}"
fi

# DEC-383: log e print ficam so no PC (.gitignore). Nada de commit nem push aqui.
exit "$STATUS"
