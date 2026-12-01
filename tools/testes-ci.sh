#!/bin/sh
# Os testes de máquina num lugar só (teste-igual-ao-github, DEC-286, André 01/12): o pre-push (PC) e o
# job `verify` do ci.yml (GitHub) chamam ESTE script, para os dois darem o mesmo resultado. É a união do
# que cada lado fazia: lint, typecheck, jest com cobertura e expo-doctor. Um teste trava isso
# (src/__tests__/projeto/testesCi.test.ts).
#
#   sh tools/testes-ci.sh [argumentos extras do jest]
set -e

# O mesmo fuso das máquinas do GitHub (DEC-286).
export TZ=UTC
# O PC tem .env/.env.local e o GitHub pode não ter: os testes não leem o ambiente local.
export EXPO_NO_DOTENV=1
unset EXPO_PUBLIC_API_ENV EXPO_PUBLIC_API_LOCAL_IP

echo "🔎 [1/4] Lint..."
npx eslint . --max-warnings 0

echo "🧠 [2/4] Typecheck..."
npx tsc --noEmit

echo "🧪 [3/4] Testes + cobertura..."
# DEC-22: a falha do jest fica em .logs-teste/<data>_jest_FALHA.txt (o hook do vupth-docs acorda a equipe
# com ela); verde apaga as falhas antigas do jest.
LOGS=.logs-teste
mkdir -p "$LOGS"
SAIDA=$(mktemp)
CODIGO=$(mktemp)
# DEC-33: um pesado por vez no PC — o jest espera a trava das baterias. Dentro da bateria (VUPTH_TRAVA) e
# no GitHub (CI) não há com quem dividir: roda direto.
TRAVA=""
[ -z "$VUPTH_TRAVA" ] && [ -z "$CI" ] && command -v flock >/dev/null && TRAVA="flock /tmp/vupth-maestro.lock"
{ $TRAVA npx jest --ci --coverage "$@" 2>&1; echo $? > "$CODIGO"; } | tee "$SAIDA"
RC=$(cat "$CODIGO" 2>/dev/null); RC=${RC:-1}
rm -f "$CODIGO"
if [ "$RC" != "0" ]; then
  LOG="$LOGS/$(date +%Y-%m-%d_%H%M%S)_jest_FALHA.txt"
  mv "$SAIDA" "$LOG"
  echo "❌ Testes falharam — log em $LOG"
  exit "$RC"
fi
rm -f "$SAIDA" "$LOGS"/*_jest_FALHA.txt

echo "🩺 [4/4] Config (expo-doctor)..."
# Atrás de proxy (o cloud), o fetch do Node só o usa com NODE_USE_ENV_PROXY.
[ -n "${HTTPS_PROXY:-}" ] && export NODE_USE_ENV_PROXY=1
npx expo-doctor

echo "✅ Lint + Typecheck + Testes + expo-doctor OK."
