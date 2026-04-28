# Blockchain Certificate Verification System

## Quick Start - Run Commands

### Step 1: Start Local Blockchain
Open a terminal and run:
```
cd C:\Users\prati\Desktop\project\Blockchain
npx hardhat node
```
Keep this terminal open! It runs on http://127.0.0.1:8545

### Step 2: Deploy Smart Contract
Open a NEW terminal and run:
```
cd C:\Users\prati\Desktop\project\Blockchain
npx hardhat run scripts/deploy.js --network hardhat
```
Copy the deployed contract address shown.

### Step 3: Update Contract Address
If address is different from below, update Backend/server.js line 15:
```javascript
const contractAddress = "0x_YOUR_NEW_ADDRESS";
```

### Step 4: Start Backend
```
cd C:\Users\prati\Desktop\project\Backend
npm install
node server.js
```

### Step 5: Start Frontend
Open another terminal:
```
cd C:\Users\prati\Desktop\project\frontend
npm start
```

## Access the Application
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## Usage

1. **Open Browser**: Go to http://localhost:3000
2. **Register**: Click Register → Create account  
3. **Login**: Login with your account
4. **Upload Certificate**: Fill student details → Auto-generates hash → Upload to blockchain
5. **Verify**: Go to verify page → Enter hash → Shows Valid/Invalid

## Current Config
- Hardhat Node: http://127.0.0.1:8545
- Contract: 0x5FbDB2315678afecb367f032d93F642f64180aa3