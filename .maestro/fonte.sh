#!/bin/bash
# testar-com-fonte-ampliada (DEC-568): aumenta a fonte do celular so durante a bateria e devolve o valor de antes.
#   VUPTH_FONTE=1.3 bash .maestro/bateria.sh ...
#   bash .maestro/fonte.sh devolver     # a mao, se o cabo saiu no meio
# O valor de antes fica num arquivo so por aparelho, no HOME: se a bateria morrer (cabo, falta de luz), a seguinte
# devolve primeiro, e nunca guarda a fonte ampliada como se fosse a do dono do celular.
export PATH="$PATH:$HOME/Android/Sdk/platform-tools"
ARQ="${VUPTH_FONTE_ARQ:-$HOME/.cache/vupth-fonte-antes-${ANDROID_SERIAL:-unico}}"
ler() { adb shell settings get system font_scale </dev/null | tr -d '\r\n'; }

devolver() {
  [ -f "$ARQ" ] || return 0
  local antes; antes=$(cat "$ARQ")
  # "null": o celular nunca teve a fonte mexida; volta a ficar sem valor.
  if [ "$antes" = null ]; then adb shell settings delete system font_scale </dev/null >/dev/null
  else adb shell settings put system font_scale "$antes" </dev/null; fi
  if [ "$(ler)" = "$antes" ]; then rm -f "$ARQ"; echo "Fonte do celular devolvida: $antes."
  else echo "ERRO: a fonte do celular NAO voltou para $antes. Ligue o cabo e rode: bash .maestro/fonte.sh devolver"; return 1; fi
}

aplicar() {
  [[ "$1" =~ ^[12](\.[0-9]+)?$ ]] || { echo "ERRO: VUPTH_FONTE aceita de 1 a 2.99 (veio '$1')"; return 2; }
  devolver || return 1
  local antes; antes=$(ler)
  [[ "$antes" =~ ^([0-9.]+|null)$ ]] || { echo "ERRO: nao li a fonte do celular; nada mudou."; return 1; }
  mkdir -p "$(dirname "$ARQ")" && echo "$antes" > "$ARQ" && [ "$(cat "$ARQ")" = "$antes" ] || { echo "ERRO: nao guardei a fonte de antes; nada mudou."; return 1; }
  adb shell settings put system font_scale "$1" </dev/null
  [ "$(ler)" = "$1" ] || { echo "ERRO: a fonte do celular nao mudou para $1."; return 1; }
  echo "Fonte do celular: $1 (antes: $antes; volta no fim)."
}

case "$1" in
  aplicar) aplicar "$2" ;;
  devolver) devolver ;;
  *) echo "uso: fonte.sh aplicar <escala> | devolver"; exit 2 ;;
esac
