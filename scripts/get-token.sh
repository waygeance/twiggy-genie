#!/bin/sh
# Mint a fresh eval user and print its bearer token.
# Usage: sh scripts/get-token.sh [host] [diet] [allergen] [city] [budget]
HOST="${1:-http://localhost:${PERCEPTRON_PORT:-4030}}"
curl -s -X POST "$HOST/api/eval/token" -H 'content-type: application/json' \
  -d "{\"diet\":\"${2:-veg}\",\"allergens\":[\"${3:-peanut}\"],\"city\":\"${4:-Bengaluru}\",\"budget\":${5:-500}}"
echo
