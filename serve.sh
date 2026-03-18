#!/bin/bash
set -e

PORT=${1:-8080}

# Try common macOS network interfaces
IP=$(ipconfig getifaddr en0 2>/dev/null)
if [ -z "$IP" ]; then
  IP=$(ipconfig getifaddr en1 2>/dev/null)
fi
if [ -z "$IP" ]; then
  IP="<your-local-ip>"
fi

echo ""
echo "  AWS SAA-C03 Revision App"
echo "  ─────────────────────────────────────"
echo "  Local:   http://localhost:$PORT"
echo "  Network: http://$IP:$PORT"
echo ""
echo "  Open the Network URL on your phone."
echo "  Press Ctrl+C to stop."
echo ""

python3 -m http.server $PORT 2>&1 | grep -v "^Exception occurred" | grep -v "^Traceback" | grep -v "^  File " | grep -v "^ConnectionResetError" | grep -v "^BrokenPipeError" | grep -v "^---"
