#!/usr/bin/env bash
# Runs the programs the site and README quote, and writes what they printed to
# the directory given. `site/recordings/` is this script's output; CI runs it
# again and fails on any difference.
#
#   site/samples/record.sh site/recordings
set -euo pipefail

mkdir -p "$1"
out=$(cd "$1" && pwd)
cd "$(dirname "$0")"
work=$(mktemp -d)
server=
trap '[ -z "$server" ] || kill "$server" 2>/dev/null || true; rm -rf "$work"' EXIT

ask() { curl -s --retry 20 --retry-delay 1 --retry-connrefused localhost:4000/graphql -H 'content-type: application/json' "$@"; }
stop() { kill "$server"; wait "$server" 2>/dev/null || true; server=; }

iyi run in_process.iyi > "$out/in_process.out"
iyi run filters.iyi > "$out/filters.out"

iyi build quickstart.iyi -o "$work/quickstart"
"$work/quickstart" > /dev/null &
server=$!
{ ask -d '{"query":"{ films(first: 1) { title year } }"}'; echo; } > "$out/quickstart.json"
stop

(cd ../../examples && iyi build blog/main.iyi -o "$work/blog")
"$work/blog" > /dev/null &
server=$!
ask -N -i -H 'accept: multipart/mixed;incrementalSpec=v0.2' \
  -d '{"query":"{ post(id: \"p1\") { title ... @defer { readers } ... @defer { comments } } }"}' | tr -d '\r' > "$out/defer.txt"
stop
