#!/usr/bin/env bash
set -euo pipefail

file=$(jq -r '.tool_input.file_path // empty')
[[ "$file" == *.ts || "$file" == *.tsx ]] || exit 0
[[ -f "$file" ]] || exit 0

cd "$CLAUDE_PROJECT_DIR"
npx --no-install eslint --fix "$file" >&2 || exit 2
