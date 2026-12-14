#!/bin/bash
# app-de-teste (piloto, 11/12): publica a branch do item no canal "teste", que so o APK "VUPTH teste" recebe.
# O preview continua so com a dev.
#
#   bash tools/ota-teste.sh            # na branch feat/... ou fix/..., limpa e com a origin/dev dentro
#   bash tools/ota-teste.sh --simular  # confere tudo, sem publicar
#
# Para os testes: VUPTH_EAS e VUPTH_GUARDA trocam o eas e o guarda do OTA.
set -euo pipefail

EAS="${VUPTH_EAS:-npx --yes eas-cli}"
GUARDA="${VUPTH_GUARDA:-node tools/guardaOta.js}"

recusar() { echo "❌ $*" >&2; exit 1; }

case "${1:-}" in "" | --simular) ;; *) recusar "opção desconhecida: $1" ;; esac

cd "$(git rev-parse --show-toplevel)"
ramo="$(git rev-parse --abbrev-ref HEAD)"
case "$ramo" in feat/* | fix/*) ;; *) recusar "está na '$ramo': o canal teste recebe só a branch de um item" ;; esac
[ -z "$(git status --porcelain)" ] || recusar "há mudança não commitada"
git fetch -q origin dev || recusar "não consegui buscar a origin/dev"
git merge-base --is-ancestor origin/dev HEAD || recusar "a origin/dev não está contida na branch: traga a dev (git merge origin/dev)"
$GUARDA || recusar "o guarda do OTA bloqueou (mudança nativa): falta um APK de teste novo"

commit="$(git log -1 --format='%h %s')"
echo "Canal: teste · branch $ramo · $commit"
[ "${1:-}" != "--simular" ] || exit 0

EXPO_PUBLIC_API_ENV=staging $EAS update --branch teste --platform android --message "$commit" --non-interactive ||
  recusar "o EAS Update falhou"
echo "✅ Publicado. No VUPTH teste: feche e abra o app duas vezes."
