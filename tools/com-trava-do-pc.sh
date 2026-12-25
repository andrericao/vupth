#!/bin/sh
# jest-na-trava-do-pc (DEC-480): roda o comando com a trava dos testes do PC, /tmp/vupth-pc.lock. A do celular
# (/tmp/vupth-maestro.lock) é só do Maestro: as duas andam juntas.
# Quem já está dentro da trava (ex.: `flock /tmp/vupth-pc.lock git push`) herda o arquivo aberto dela; travar de novo
# seria esperar por si mesmo. No GitHub (CI) e dentro da bateria (VUPTH_TRAVA) roda direto.
#
#   sh tools/com-trava-do-pc.sh npx jest --ci
ARQUIVO="${VUPTH_TRAVA_PC:-/tmp/vupth-pc.lock}"

ja_estou_dentro() {
  for fd in /proc/$$/fd/*; do
    [ "$(readlink "$fd" 2>/dev/null)" = "$ARQUIVO" ] && return 0
  done
  return 1
}

if [ -n "$CI" ] || [ -n "$VUPTH_TRAVA" ] || ! command -v flock >/dev/null 2>&1 || ja_estou_dentro; then
  exec "$@"
fi
exec flock "$ARQUIVO" "$@"
