#!/bin/bash

# DSaver API - Deploy loanController.js to Production
# This script uploads the updated loanController.js file to the production server

echo "======================================"
echo "DSaver API - Deploy loanController.js"
echo "======================================"
echo ""

# Configuration
LOCAL_FILE="src/controllers/loanController.js"
REMOTE_USER="my04vlmn69qr"
REMOTE_HOST="162.214.122.219"
REMOTE_PATH="/home/my04vlmn69qr/public_html/api.dsaver.sabith.org/src/controllers/"

# Check if local file exists
if [ ! -f "$LOCAL_FILE" ]; then
    echo "❌ Error: Local file not found: $LOCAL_FILE"
    exit 1
fi

echo "📁 Local file: $LOCAL_FILE"
echo "🌐 Remote server: $REMOTE_USER@$REMOTE_HOST"
echo "📂 Remote path: $REMOTE_PATH"
echo ""

# Upload file using SCP
echo "⬆️  Uploading file..."
scp "$LOCAL_FILE" "$REMOTE_USER@$REMOTE_HOST:$REMOTE_PATH"

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ File uploaded successfully!"
    echo ""
    echo "⚠️  IMPORTANT: You must restart the Node.js application for changes to take effect!"
    echo ""
    echo "To restart via SSH, run:"
    echo "  ssh $REMOTE_USER@$REMOTE_HOST"
    echo "  cd /home/my04vlmn69qr/public_html/api.dsaver.sabith.org"
    echo "  pm2 restart all"
    echo ""
    echo "Or use cPanel: Setup Node.js App → Restart"
    echo ""
else
    echo ""
    echo "❌ Upload failed. Please check your SSH credentials and try again."
    exit 1
fi
