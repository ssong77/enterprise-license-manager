#!/usr/bin/env bash
# Generate RSA key pair for license signing.
# Run once during server setup. Keep private_key.pem ONLY on the server.
set -euo pipefail

KEY_DIR="${1:-/etc/license-server}"
mkdir -p "$KEY_DIR"

echo "Generating 2048-bit RSA key pair in $KEY_DIR ..."
openssl genrsa -out "$KEY_DIR/private_key.pem" 2048
openssl rsa -in "$KEY_DIR/private_key.pem" -pubout -out "$KEY_DIR/public_key.pem"

chmod 600 "$KEY_DIR/private_key.pem"
chmod 644 "$KEY_DIR/public_key.pem"

echo "Done."
echo ""
echo "  Private key: $KEY_DIR/private_key.pem  (NEVER ship this to clients)"
echo "  Public key:  $KEY_DIR/public_key.pem   (embed this in the C++ SDK)"
echo ""
echo "To embed the public key in the C++ client, copy the contents of"
echo "$KEY_DIR/public_key.pem into EMBEDDED_PUBLIC_KEY in src/license_client.cpp"
