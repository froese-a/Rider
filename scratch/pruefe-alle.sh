#!/bin/sh
# Prüft alle 100 Level gleichzeitig auf allen Kernen. Fahrten landen in test/fahrten/.
cd "$(dirname "$0")" && mkdir -p test/fahrten
seq 1 100 | xargs -P "$(nproc)" -I{} sh -c 'node testfahrer.mjs {} {} test/fahrten/{}.json > test/fahrten/{}.txt 2>&1'
cat $(seq -f 'test/fahrten/%g.txt' 1 100) > test/ergebnis.txt
