const { ethers } = require("ethers");

// connect to local blockchain
const provider = new ethers.JsonRpcProvider("http://127.0.0.1:7545");
// use Account #0 private key
const privateKey = "0x5f75dc77f3e616e28ee8e53a65eae005b72a1a5a3da79738013b3c7754725b1c";

const wallet = new ethers.Wallet(privateKey, provider);

// ✅ your deployed contract address
const contractAddress = "0x9696BA625b4cB5D43c1B5f174601E1E74a0F911F";

// ✅ ABI (paste correctly)
const abi = [
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "_hash",
        "type": "string"
      }
    ],
    "name": "addCertificate",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "_hash",
        "type": "string"
      }
    ],
    "name": "verifyCertificate",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
];

// create contract instance
const contract = new ethers.Contract(contractAddress, abi, wallet);

module.exports = contract;