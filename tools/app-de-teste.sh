#!/bin/bash
# App de teste num comando (script-app-de-teste, DEC-285, André 01/12).
#
#   bash tools/app-de-teste.sh            # gera o APK de teste (perfil preview) e instala
#   bash tools/app-de-teste.sh --simular  # confere tudo e mostra os passos, sem gerar
#   bash tools/app-de-teste.sh --teste    # o APK "VUPTH teste" (perfil e canal teste), que recebe a branch do
#                                         # item pelo tools/ota-teste.sh; vale junto do --simular
#
# So segue na `dev` limpa e igual a origin/dev. Mostra o app, o perfil e o commit e pede "sim".
# Gera no EAS (o login e o do proprio `eas`, nada e gravado aqui) e instala so se houver
# exatamente um aparelho no adb; senao mostra o link de instalacao.
#
# Para os testes: VUPTH_EAS e VUPTH_ADB trocam os comandos do eas e do adb.
set -euo pipefail

EAS="${VUPTH_EAS:-npx --yes eas-cli}"
ADB="${VUPTH_ADB:-adb}"
PERFIL="preview"

recusar() { echo "❌ $*" >&2; exit 1; }

simular=0
for opcao in "$@"; do
  case "$opcao" in
    --simular) simular=1 ;;
    --teste) PERFIL="teste" ;;
    *) recusar "opção desconhecida: $opcao (use --simular, --teste ou nada)" ;;
  esac
done
[ $# -le 2 ] || recusar "argumentos demais"
APP="VUPTH $PERFIL (com.vupth.client.$PERFIL)"

cd "$(git rev-parse --show-toplevel)"

ramo="$(git rev-parse --abbrev-ref HEAD)"
[ "$ramo" = "dev" ] || recusar "está na '$ramo': o app de teste sai só da dev (git switch dev)"
[ -z "$(git status --porcelain)" ] || recusar "há mudança não commitada: a dev precisa estar limpa"
git fetch -q origin dev || recusar "não consegui buscar a origin/dev"
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/dev)" ] || recusar "a dev local não é a origin/dev: dê git pull (ou push) antes"

commit="$(git log -1 --format='%h %s')"
echo "App:    $APP"
echo "Perfil: $PERFIL (API de staging, canal $PERFIL)"
echo "Commit: $commit"

if [ "$simular" = 1 ]; then
  echo "Simulação, nada foi gerado. Os passos seriam:"
  echo "  1. $EAS build --profile $PERFIL --platform android --non-interactive --wait --json"
  echo "  2. com exatamente um aparelho no adb: baixar o APK e $ADB install -r <apk>"
  echo "     sem aparelho ou com mais de um: mostrar o link de instalação"
  exit 0
fi

printf 'Gerar e instalar este app? Digite sim: '
read -r resposta || resposta=""
[ "$resposta" = "sim" ] || recusar "cancelado (a resposta não foi \"sim\")"

saida="$($EAS build --profile "$PERFIL" --platform android --non-interactive --wait --json)" \
  || recusar "o build no EAS falhou"
link="$(printf '%s' "$saida" | node -e '
  let t = ""; process.stdin.on("data", (d) => (t += d)).on("end", () => {
    try { const b = [].concat(JSON.parse(t))[0] || {}; process.stdout.write((b.artifacts && b.artifacts.buildUrl) || ""); }
    catch { process.stdout.write(""); }
  });')"
[ -n "$link" ] || recusar "o EAS não devolveu o link do APK"

aparelhos="$($ADB devices 2>/dev/null | awk 'NR > 1 && $2 == "device"' | wc -l | tr -d ' ')" || aparelhos=0
if [ "$aparelhos" != "1" ]; then
  echo "Aparelhos no adb: $aparelhos (instalo só com exatamente um)."
  echo "Link de instalação: $link"
  exit 0
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl -fsSL --retry 3 -o "$tmp/app.apk" "$link" || recusar "não consegui baixar o APK: $link"
$ADB install -r "$tmp/app.apk" || recusar "o adb não instalou; link: $link"
echo "✅ Instalado: $APP, commit $commit"
