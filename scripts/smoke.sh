#!/bin/sh
# End-to-end smoke test of a deployed MCP server: token -> initialize -> tools/list -> search -> get_menu R001.
# Usage: sh scripts/smoke.sh https://twiggy-perceptron.onrender.com
set -e
HOST="${1:-http://localhost:${PERCEPTRON_PORT:-4030}}"
TOKEN=$(curl -s -X POST "$HOST/api/eval/token" -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}' | sed -E 's/.*"token":"([^"]+)".*/\1/')
[ -n "$TOKEN" ] || { echo "no token"; exit 1; }
echo "token ok"
call() {
  curl -s -X POST "$HOST/mcp" -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
    -H 'accept: application/json, text/event-stream' -d "$1"
  echo
}
call '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"1"}}}'
call '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
call '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_restaurants","arguments":{"query":"paneer","limit":3}}}'
call '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"get_menu","arguments":{"restaurantId":"R001"}}}'
echo "401 check:"; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$HOST/mcp" -H 'content-type: application/json' -d '{}'
