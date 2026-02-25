#!/bin/bash

# Find all loanController.js files on production server
# This helps identify if there are multiple copies causing issues

echo "======================================"
echo "Find All loanController.js Files"
echo "======================================"
echo ""

REMOTE_USER="my04vlmn69qr"
REMOTE_HOST="162.214.122.219"

echo "🔍 Searching for all loanController.js files..."
echo ""

ssh "$REMOTE_USER@$REMOTE_HOST" << 'ENDSSH'
# Find all loanController.js files
echo "All loanController.js files found:"
find /home/my04vlmn69qr -name "loanController.js" -type f 2>/dev/null

echo ""
echo "====================================="
echo "File details:"
find /home/my04vlmn69qr -name "loanController.js" -type f -exec ls -lh {} \; 2>/dev/null

echo ""
echo "====================================="
echo "Line counts:"
find /home/my04vlmn69qr -name "loanController.js" -type f -exec sh -c 'echo -n "$1: "; wc -l < "$1"' _ {} \; 2>/dev/null

echo ""
echo "====================================="
echo "Checking PM2 configuration:"
pm2 list
echo ""
pm2 info 0 2>/dev/null || echo "No PM2 app at index 0"

echo ""
echo "====================================="
echo "Checking actual running process:"
ps aux | grep "node" | grep -v grep
ENDSSH

echo ""
echo "======================================"
echo "Search Complete"
echo "======================================"
