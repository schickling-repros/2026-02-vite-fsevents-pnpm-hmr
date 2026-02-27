#!/usr/bin/env bash
set -euo pipefail

# Reproduces: fsevents pre-built binary silently fails on newer macOS
#
# Root cause: fsevents 2.3.3 ships a pre-built .node binary compiled against
# an older macOS SDK. On macOS 26+ (Tahoe), the FSEvents API calls succeed
# but never deliver events. fs.watch (kqueue) works fine.
#
# This causes Vite/Storybook to miss all file changes (no HMR).

echo "=== fsevents silent failure reproduction ==="
echo ""
echo "macOS: $(sw_vers -productVersion 2>/dev/null || uname -r)"
echo "Node: $(node --version)"
echo ""

echo "Running fsevents vs fs.watch comparison..."
node check-fsevents.mjs
