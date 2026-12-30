#!/bin/sh
# Prüft alle 100 Level auf allen Kernen. Fahrten landen in test/fahrten/. Aufruf: ./pruefe-alle.sh [Mischung]
cd "$(dirname "$0")" && mkdir -p test/fahrten
seq 1 100 | xargs -P "$(nproc)" -I{} sh -c "node testfahrer.mjs {} {} ${1:-1} test/fahrten/{}.json > test/fahrten/{}.txt 2>&1"
cat $(seq -f 'test/fahrten/%g.txt' 1 100) > "test/ergebnis-${1:-1}.txt"
grep -vc '^ok' "test/ergebnis-${1:-1}.txt"
