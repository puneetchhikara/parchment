#!/usr/bin/env bash
set -e

echo "======================================================"
echo "  Building Parchment for macOS"
echo "======================================================"

# Ensure Rust is available
if ! command -v rustc &> /dev/null; then
  if [ -f "$HOME/.cargo/env" ]; then
    source "$HOME/.cargo/env"
  else
    echo "Installing Rust toolchain via rustup..."
    curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
    source "$HOME/.cargo/env"
  fi
fi

# Install npm dependencies if needed
if [ ! -d "node_modules" ]; then
  echo "Installing npm dependencies..."
  npm install
fi

# Build frontend, sync hashes, seed boards, and compile Parchment.app
node scripts/build-desktop.mjs

echo ""
echo "✅ macOS build complete!"
echo "   • App Bundle : ./Parchment.app"
echo "   • CLI Binary : ./Parchment"
echo "   • Boards Dir : ~/Documents/Parchment"
echo ""
echo "To launch: open Parchment.app"
