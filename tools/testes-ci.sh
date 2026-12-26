#!/bin/sh
# Os testes de máquina num lugar só (teste-igual-ao-github, DEC-286, André 01/12): o pre-push (PC) e o
# job `verify` do ci.yml (GitHub) chamam ESTE script, para os dois darem o mesmo resultado. É a união do
# que cada lado fazia: lint, typecheck, jest com cobertura e expo-doctor. Um teste trava isso
# (src/__tests__/projeto/testesCi.test.ts).
#
# testes-da-noite (DEC-293, André 02/12): dois modos.
#   --tudo     (padrão) lint, typecheck, jest inteiro com a cobertura mínima e expo-doctor. A noite (noite.yml)
#              e o PR dev → main.
#   --afetado  lint e typecheck inteiros; o jest só dos testes ligados ao que mudou desde a base
#              (TESTES_BASE, padrão origin/dev), e sempre os de src/__tests__/projeto (DEC-532), sem a cobertura (rodada parcial não mede os 80%); o
#              expo-doctor só se mudou dependência ou o app.json. O pre-push e o PR para a dev.
#              Volta sozinho para o --tudo quando mudou o que o grafo de imports não pega (dependências,
#              config do jest, do babel ou do TypeScript, __mocks__, este script) ou quando não acha a base.
#
#   sh tools/testes-ci.sh [--tudo|--afetado] [argumentos extras do jest]
set -e

MODO=tudo
case "${1:-}" in
  --tudo) shift ;;
  --afetado) MODO=afetado; shift ;;
esac

BASE="${TESTES_BASE:-origin/dev}"
MUDOU=""
if [ "$MODO" = afetado ]; then
  if PONTO=$(git merge-base HEAD "$BASE" 2>/dev/null); then
    MUDOU=$(git diff --name-only "$PONTO" HEAD)
    if printf '%s\n' "$MUDOU" | grep -qE '^(package(-lock)?\.json|babel\.config\.js|tsconfig\.json|jest\.[^/]*|__mocks__/|tools/(testes-ci|com-trava-do-pc)\.sh)'; then
      echo "ℹ️  Mudou dependência ou configuração de teste: roda tudo."
      MODO=tudo
    fi
  else
    echo "ℹ️  Sem a base $BASE: roda tudo."
    MODO=tudo
  fi
fi
echo "🧭 Modo: $MODO"

# O mesmo fuso das máquinas do GitHub (DEC-286).
export TZ=UTC
# O PC tem .env/.env.local e o GitHub pode não ter: os testes não leem o ambiente local.
export EXPO_NO_DOTENV=1
unset EXPO_PUBLIC_API_ENV EXPO_PUBLIC_API_LOCAL_IP

echo "🔎 [1/4] Lint..."
npx eslint . --max-warnings 0

echo "🧠 [2/4] Typecheck..."
npx tsc --noEmit

if [ "$MODO" = tudo ]; then echo "🧪 [3/4] Testes + cobertura..."; else echo "🧪 [3/4] Testes do que mudou desde $BASE..."; fi
# DEC-22: a falha do jest fica em .logs-teste/<data>_jest_FALHA.txt (o hook do vupth-docs acorda a equipe
# com ela); verde apaga as falhas antigas do jest.
LOGS=.logs-teste
mkdir -p "$LOGS"
SAIDA=$(mktemp)
CODIGO=$(mktemp)
# DEC-480: um teste do PC por vez; o Maestro, no celular, tem a trava dele e anda junto.
TRAVA="sh tools/com-trava-do-pc.sh"
if [ "$MODO" = tudo ]; then
  { $TRAVA npx jest --ci --coverage "$@" 2>&1; echo $? > "$CODIGO"; } | tee "$SAIDA"
else
  # projeto-sempre-no-afetado (DEC-532): os testes de src/__tests__/projeto leem arquivos (.maestro, scripts, telas) com o
  # fs, e o --changedSince, que segue os imports, nao os chama. Rodam sempre, depois dos afetados.
  # testes-que-leem-o-codigo (26/12): fora dessa pasta tambem ha testes que leem telas e imagens; o grep os acha.
  LEEM=$(grep -rlE 'read(File|dir)Sync' src/__tests__ --include='*.test.ts' --include='*.test.tsx' | grep -v '^src/__tests__/projeto/' | sort || true)
  { $TRAVA npx jest --ci --changedSince="$BASE" --passWithNoTests "$@" 2>&1 &&
    $TRAVA npx jest --ci src/__tests__/projeto $LEEM "$@" 2>&1; echo $? > "$CODIGO"; } | tee "$SAIDA"
fi
RC=$(cat "$CODIGO" 2>/dev/null); RC=${RC:-1}
rm -f "$CODIGO"
if [ "$RC" != "0" ]; then
  LOG="$LOGS/$(date +%Y-%m-%d_%H%M%S)_jest_FALHA.txt"
  mv "$SAIDA" "$LOG"
  echo "❌ Testes falharam — log em $LOG"
  exit "$RC"
fi
rm -f "$SAIDA" "$LOGS"/*_jest_FALHA.txt

if [ "$MODO" = afetado ] && ! printf '%s\n' "$MUDOU" | grep -qE '^(app\.json|app\.config\.js|eas\.json)$'; then
  echo "🩺 [4/4] expo-doctor: nada de dependência nem do app.json mudou; pulado."
  echo "✅ Lint + Typecheck + Testes afetados OK."
  exit 0
fi

echo "🩺 [4/4] Config (expo-doctor)..."
# Atrás de proxy (o cloud), o fetch do Node só o usa com NODE_USE_ENV_PROXY.
[ -n "${HTTPS_PROXY:-}" ] && export NODE_USE_ENV_PROXY=1
npx expo-doctor

echo "✅ Lint + Typecheck + Testes + expo-doctor OK."
