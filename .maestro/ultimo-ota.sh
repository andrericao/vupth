#!/bin/bash
# maestro-emergencia (DEC-203, 14/11): o commit que o aparelho PODE ter = o do ultimo OTA publicado no canal preview.
# Com o guarda do OTA bloqueando (falta build novo, DEC-152), o CI nao publica e a dev anda sem o aparelho
# acompanhar: a 00 esperava a dev e estourava os 600 s (bateria 2026-11-14_064741). Imprime o hash de 8
# letras do ultimo OTA; sem eas ou sem login, nao imprime nada e sai 1.
EAS="$(command -v eas)"; [ -n "$EAS" ] || EAS="$(ls -1 "$HOME"/.nvm/versions/node/*/bin/eas 2>/dev/null | tail -1)"
NODE="$(command -v node)"; [ -n "$NODE" ] || NODE="$(ls -1 "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | tail -1)"
[ -n "$EAS" ] && [ -n "$NODE" ] || exit 1
cd "$(dirname "$0")/.." || exit 1
GRUPO=$(timeout 90 "$NODE" "$EAS" update:list --branch "${1:-preview}" --limit 1 --json --non-interactive 2>/dev/null |
  "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s.slice(s.indexOf("{")));process.stdout.write(j.currentPage[0].group)}catch{}})')
[ -n "$GRUPO" ] || exit 1
HASH=$(timeout 90 "$NODE" "$EAS" update:view "$GRUPO" --json 2>/dev/null |
  "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s.slice(s.indexOf("[")));const u=j.find(x=>x.platform==="android")||j[0];process.stdout.write(String(u.gitCommitHash||"").slice(0,8))}catch{}})')
[ -n "$HASH" ] || exit 1
echo "$HASH"
