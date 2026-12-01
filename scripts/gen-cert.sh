#!/usr/bin/env bash
set -euo pipefail

mkdir -p certs

# Detect local LAN IP (macOS / Linux)
LAN_IP=""
if command -v ipconfig >/dev/null 2>&1; then
  LAN_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)
fi
if [ -z "$LAN_IP" ] && command -v hostname >/dev/null 2>&1; then
  LAN_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || true)
fi

SAN="DNS:localhost,IP:127.0.0.1"
if [ -n "$LAN_IP" ]; then
  SAN="${SAN},IP:${LAN_IP}"
fi

echo "Generating self-signed HTTPS certificate with SAN: ${SAN}"

openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout certs/key.pem \
  -out certs/cert.pem \
  -days 30 \
  -subj "/CN=localhost" \
  -addext "subjectAltName=${SAN}"

echo "Done! Certificates written to certs/key.pem and certs/cert.pem"
if [ -n "$LAN_IP" ]; then
  echo "You can access locally via: https://${LAN_IP}:3443"
fi
