#!/usr/bin/env bash
# ota-producao-direto-100 (DEC-243, André 25/11; revoga a escadinha da DEC-174): o CI publica o OTA da
# producao direto para 100% dos aparelhos. Se um OTA sair ruim, este script VOLTA ao ultimo bom: republica
# o update anterior da branch, que vira o mais novo para todos. Precisa do `eas` logado (no CI, EXPO_TOKEN).
#
# Uso:  tools/ota-voltar.sh status             # lista os ultimos updates da branch production
#       tools/ota-voltar.sh voltar             # republica o penultimo update (pergunta antes, mostrando os dois)
#       tools/ota-voltar.sh voltar --sim       # o mesmo, sem perguntar (auto-rollback.yml)
#       tools/ota-voltar.sh voltar --se "msg"  # so volta se o update mais novo tem essa mensagem (o commit ruim)
# A guarda de compatibilidade (DEC-152, tools/guardaOta.js) continua valendo: ela roda no CI antes do publicar.
set -euo pipefail
BRANCH="${OTA_BRANCH:-production}"
ACAO="${1:-status}"
shift || true
SIM=0
SE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --sim) SIM=1 ;;
    --se) SE="${2:-}"; shift ;;
    *) echo "opcao desconhecida: $1" >&2; exit 64 ;;
  esac
  shift
done

# Os dois ultimos grupos da branch, um por linha: "<grupo>\t<mensagem>" (o mais novo primeiro).
ultimos_grupos() {
  eas update:list --branch "$BRANCH" --json --non-interactive --limit 2 \
    | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);const vistos=[];const ach=o=>{if(!o||typeof o!=="object")return;if(Array.isArray(o)){o.forEach(ach);return}if(o.group){if(!vistos.some(v=>v.group===o.group))vistos.push(o);return}Object.values(o).forEach(ach)};ach(j);if(vistos.length<2)process.exit(2);for(const u of vistos.slice(0,2))console.log(u.group+"\t"+String(u.message||"").split("\n")[0])})'
}

confirma() {
  [ "$SIM" = 1 ] && return 0
  read -r -p "$1 [s/N] " r
  [ "$r" = "s" ] || [ "$r" = "S" ] || { echo "cancelado."; exit 0; }
}

case "$ACAO" in
  status)
    eas update:list --branch "$BRANCH" --limit 5 --non-interactive
    ;;
  voltar)
    LISTA="$(ultimos_grupos)" || { echo "nao achei dois updates em $BRANCH: nada a voltar"; exit 2; }
    IFS=$'\t' read -r NOVO MSG_NOVO <<<"$(sed -n 1p <<<"$LISTA")"
    IFS=$'\t' read -r BOM MSG_BOM <<<"$(sed -n 2p <<<"$LISTA")"
    if [ -n "$SE" ] && [ "$MSG_NOVO" != "$SE" ]; then
      echo "o update mais novo de $BRANCH nao e o do commit ruim ($MSG_NOVO): nada a voltar"
      exit 0
    fi
    echo "ruim: $NOVO — $MSG_NOVO"
    echo "bom:  $BOM — $MSG_BOM"
    confirma "Republicar o update bom em $BRANCH (todos os aparelhos voltam a ele)?"
    eas update:republish --group "$BOM" --message "voltar ao ultimo bom: $MSG_BOM" --non-interactive
    ;;
  *)
    echo "uso: $0 status|voltar [--sim] [--se <mensagem>]" >&2
    exit 64
    ;;
esac
