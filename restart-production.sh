#!/bin/bash

# DSaver API - Restart Production Server
# This script connects to the production server and restarts the Node.js application

echo "======================================"
echo "DSaver API - Restart Production"
echo "======================================"
echo ""

REMOTE_USER="my04vlmn69qr"
REMOTE_HOST="162.214.122.219"
APP_PATH="/home/my04vlmn69qr/public_html/api.dsaver.sabith.org"

echo "🌐 Connecting to: $REMOTE_USER@$REMOTE_HOST"
echo "📂 App path: $APP_PATH"
echo ""

echo "🔄 Restarting Node.js application..."
echo ""

ssh "$REMOTE_USER@$REMOTE_HOST" << 'ENDSSH'
cd /home/my04vlmn69qr/public_html/api.dsaver.sabith.org

echo "Current directory:"
pwd

echo ""
echo "Checking PM2 status..."
pm2 list

echo ""
echo "Restarting all PM2 processes..."
pm2 restart all

echo ""
echo "PM2 status after restart:"
pm2 list

echo ""
echo "✅ Restart complete!"
ENDSSH

echo ""
echo "======================================"
echo "Server restarted successfully!"
echo "======================================"
echo ""
echo "Test your app now - errors should be gone."
