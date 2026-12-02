# Sourced by the hooks in this folder. GitHub Desktop does not load your shell profile, so find Homebrew and fnm
# (which provides Node) ourselves.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env --shell bash)"
  fnm use >/dev/null 2>&1 || true
fi
