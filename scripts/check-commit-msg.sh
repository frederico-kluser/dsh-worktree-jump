#!/usr/bin/env sh
# =============================================================================
# check-commit-msg.sh — valida uma mensagem de commit (Conventional Commits)
#
# Uso:
#   sh scripts/check-commit-msg.sh <ficheiro-da-mensagem>   # hook commit-msg
#   sh scripts/check-commit-msg.sh "fix(host): restaura o gatilho"
#
# Regras: tipo fechado + escopo opcional + "!" opcional + descrição; cabeçalho
# até 72 caracteres. Mensagens de merge/revert/reapply/fixup/squash são
# ignoradas (não são autorais).
#
# Standalone (só sh/grep/sed): usado pelo hook .husky/commit-msg e por quem
# quiser validar sem instalar nada. O CI valida os mesmos padrões no job `build`.
# Exit codes: 0 válido · 1 inválido · 2 uso inválido.
# =============================================================================
set -u

if [ "$#" -ne 1 ]; then
  printf 'Erro: falta a mensagem ou o ficheiro da mensagem — Solução: sh scripts/check-commit-msg.sh <ficheiro|mensagem>\n' >&2
  exit 2
fi

if [ -f "$1" ]; then
  message="$(head -n 1 "$1")"
else
  message="$1"
fi

# Normaliza a linha e remove o sufixo de squash "(#123)".
header="$(printf '%s' "$message" | sed 's/[[:space:]]*$//; s/[[:space:]]*(#[0-9][0-9]*)$//')"

case "$header" in
  ''|Merge\ *|Revert\ \"*|Reapply\ \"*|fixup!\ *|squash!\ *) exit 0 ;;
esac

types='feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert'
pattern="^($types)(\\([a-z0-9._/-]+\\))?!?: .+"

if ! printf '%s' "$header" | grep -Eq "$pattern"; then
  printf 'Erro: mensagem fora de Conventional Commits: "%s"\n' "$header" >&2
  printf '      Formato: tipo(escopo)!: descrição — tipos: %s\n' "$types" >&2
  printf '      Solução: git commit --amend (ou novo commit se já publicado); nunca --no-verify\n' >&2
  exit 1
fi

if [ "$(printf '%s' "$header" | wc -c | tr -d ' ')" -gt 72 ]; then
  printf 'Erro: cabeçalho com mais de 72 caracteres (%s): "%s"\n' \
    "$(printf '%s' "$header" | wc -c | tr -d ' ')" "$header" >&2
  printf '      Solução: encurte o cabeçalho e mova o detalhe para o corpo\n' >&2
  exit 1
fi

exit 0
