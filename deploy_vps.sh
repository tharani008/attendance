#!/bin/bash

# Update and install dependencies
sudo apt-get update
sudo apt-get install -y curl build-essential

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 globally
sudo npm install -g pm2

# Clear existing pm2 processes
pm2 delete all 2>/dev/null

# Install project dependencies
echo "Installing project dependencies..."
npm install

# Build the frontend (just in case)
echo "Building the frontend..."
npm run build

# Start the application with PM2
echo "Starting the application with PM2..."
pm2 start index.cjs --name "attendance-app"

# Setup PM2 to start on boot
pm2 save
pm2 startup | tail -n 1 | bash

echo "--------------------------------------------------"
echo "Deployment Complete!"
echo "Your app is running locally on port 8081."
echo "Use ./setup_domain.sh to configure Nginx and your domain."
echo "--------------------------------------------------"
