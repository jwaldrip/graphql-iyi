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

iyi build public.iyi -o "$work/public"
"$work/public" > /dev/null &
server=$!
# The status and one header of a query, and the status of a socket from an origin.
cached() { ask -o "$work/body" -w "$1: %{http_code} %header{cache-control}\n" -d "{\"query\":\"$1\"}"; }
socket() {
  curl -s -m 1 -o "$work/body" -w "$1: %{http_code}\n" localhost:4000/ws -H "origin: $1" \
    -H 'connection: upgrade' -H 'upgrade: websocket' -H 'sec-websocket-version: 13' \
    -H 'sec-websocket-key: dGhlIHNhbXBsZSBub25jZQ==' -H 'sec-websocket-protocol: graphql-transport-ws' || true
}
{
  cached '{ motto }'
  cached '{ seat }'
  socket https://films.example
  socket http://films.example
  socket http://localhost:4000
  head -c 70000 /dev/zero | tr '\0' ' ' | ask -o "$work/body" -w '70000 bytes: %{http_code}\n' --data-binary @-
} > "$out/public.txt"
stop

(cd ../../examples && iyi build blog/main.iyi -o "$work/blog")
"$work/blog" > /dev/null &
server=$!
ask -N -i -H 'accept: multipart/mixed;incrementalSpec=v0.2' \
  -d '{"query":"{ post(id: \"p1\") { title ... @defer { readers } ... @defer { comments } } }"}' | tr -d '\r' > "$out/defer.txt"
stop
