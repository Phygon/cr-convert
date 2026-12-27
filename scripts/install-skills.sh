#!/bin/sh
# Link the bundled agent skills into a skills directory.
# Usage: scripts/install-skills.sh [target-dir]
# Default target: $HOME/.pi/agent/skills (pi). Set CR_SKILLS_DIR to
# override, or pass a directory as the first argument.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
TARGET=${1:-${CR_SKILLS_DIR:-$HOME/.pi/agent/skills}}
mkdir -p "$TARGET"
for skill in cr-convert eressea-cr-format eressea-e2 eressea-e3 eressea-nr; do
  ln -sfn "$ROOT/skills/$skill" "$TARGET/$skill"
  echo "linked $TARGET/$skill -> $ROOT/skills/$skill"
done
