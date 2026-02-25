#!/bin/bash

# Verify loanController.js on Production Server
# This checks the file size and modification date to ensure it was uploaded

echo "======================================"
echo "Verify Production File Upload"
echo "======================================"
echo ""

REMOTE_USER="my04vlmn69qr"
REMOTE_HOST="162.214.122.219"
REMOTE_FILE="/home/my04vlmn69qr/public_html/api.dsaver.sabith.org/src/controllers/loanController.js"
LOCAL_FILE="src/controllers/loanController.js"

echo "📁 Local file info:"
ls -lh "$LOCAL_FILE"
echo ""

echo "🌐 Production file info:"
ssh "$REMOTE_USER@$REMOTE_HOST" "ls -lh $REMOTE_FILE"
echo ""

echo "Comparing file sizes..."
LOCAL_SIZE=$(wc -c < "$LOCAL_FILE")
REMOTE_SIZE=$(ssh "$REMOTE_USER@$REMOTE_HOST" "wc -c < $REMOTE_FILE")

echo "Local size:  $LOCAL_SIZE bytes"
echo "Remote size: $REMOTE_SIZE bytes"
echo ""

if [ "$LOCAL_SIZE" -eq "$REMOTE_SIZE" ]; then
    echo "✅ File sizes match! Upload successful."
else
    echo "❌ File sizes DO NOT match! Upload may have failed."
    echo "   Please upload the file again."
fi
