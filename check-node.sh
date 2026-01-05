#!/bin/bash

echo "=== Node.js Installation Check ==="
echo ""

# Check if node command exists
if command -v node &> /dev/null; then
    echo "✓ Node.js found:"
    node --version
    echo ""
    echo "Location: $(which node)"
else
    echo "✗ Node.js not found in PATH"
fi

echo ""

# Check if npm command exists
if command -v npm &> /dev/null; then
    echo "✓ npm found:"
    npm --version
    echo ""
    echo "Location: $(which npm)"
else
    echo "✗ npm not found in PATH"
fi

echo ""
echo "=== Common Installation Locations ==="

locations=(
    "/usr/local/bin/node"
    "/usr/local/bin/npm"
    "/opt/homebrew/bin/node"
    "/opt/homebrew/bin/npm"
    "/usr/bin/node"
    "/usr/bin/npm"
    "$HOME/.nvm/versions/node"
)

for loc in "${locations[@]}"; do
    if [ -e "$loc" ]; then
        echo "✓ Found: $loc"
    fi
done

echo ""
echo "=== Current PATH ==="
echo "$PATH" | tr ':' '\n'

echo ""
echo "=== Shell Configuration ==="

if [ -f ~/.zshrc ]; then
    echo "✓ ~/.zshrc exists"
    grep -q "node" ~/.zshrc && echo "  - Contains node references" || echo "  - No node references"
fi

if [ -f ~/.bashrc ]; then
    echo "✓ ~/.bashrc exists"
    grep -q "node" ~/.bashrc && echo "  - Contains node references" || echo "  - No node references"
fi

if [ -f ~/.bash_profile ]; then
    echo "✓ ~/.bash_profile exists"
    grep -q "node" ~/.bash_profile && echo "  - Contains node references" || echo "  - No node references"
fi
