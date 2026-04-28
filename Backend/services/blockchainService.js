const { ethers } = require("ethers");
const crypto = require("crypto");

const RPC_URL = process.env.RPC_URL || "https://sepolia.infura.io/v3/YOUR_INFURA_KEY";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "YOUR_PRIVATE_KEY";
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS || "YOUR_CONTRACT_ADDRESS";

const CONTRACT_ABI = [
  "function storeCertificate(string memory certHash, string memory studentName, string memory course, string memory studentId, string memory issueDate, string memory expiryDate, string memory issuerName, string memory metadata) public",
  "function getCertificate(string memory certHash) public view returns (bool exists, string memory studentName, string memory course, string memory studentId, string memory issueDate, string memory expiryDate, string memory issuerName, address issuer, uint256 timestamp, string memory metadata)",
  "function verifyCertificate(string memory certHash) public view returns (bool)",
  "event CertificateStored(string indexed certHash, string studentName, address indexed issuer, uint256 timestamp)"
];

let provider;
let contract;
let wallet;
let isConnected = false;

const initializeBlockchain = async () => {
  try {
    if (!PRIVATE_KEY || PRIVATE_KEY === "YOUR_PRIVATE_KEY") {
      console.log("⚠️  Blockchain: Running in DEMO mode (no wallet connected)");
      isConnected = false;
      return false;
    }

    provider = new ethers.JsonRpcProvider(RPC_URL);
    wallet = new ethers.Wallet(PRIVATE_KEY, provider);
    contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, wallet);

    const network = await provider.getNetwork();
    console.log(`✅ Blockchain connected: ${network.name} (chainId: ${network.chainId})`);
    isConnected = true;
    return true;
  } catch (error) {
    console.log("⚠️  Blockchain: Running in DEMO mode", error.message);
    isConnected = false;
    return false;
  }
};

const storeOnBlockchain = async (certHash, studentName, course, studentId, issueDate, expiryDate, issuerName, metadata) => {
  try {
    if (!isConnected) {
      return {
        success: true,
        mode: "demo",
        txHash: "demo-" + crypto.randomBytes(16).toString("hex"),
        message: "Certificate stored (demo mode)"
      };
    }

    const tx = await contract.storeCertificate(
      certHash,
      studentName,
      course,
      studentId,
      issueDate || "",
      expiryDate || "",
      issuerName || "",
      JSON.stringify(metadata || {})
    );
    await tx.wait();

    return {
      success: true,
      mode: "blockchain",
      txHash: tx.hash,
      blockNumber: tx.blockNumber,
      message: "Certificate stored on blockchain"
    };
  } catch (error) {
    console.error("Blockchain store error:", error);
    return {
      success: false,
      error: error.message
    };
  }
};

const verifyOnBlockchain = async (certHash) => {
  try {
    if (!isConnected) {
      return {
        verified: false,
        mode: "demo",
        message: "Demo mode - cannot verify"
      };
    }

    const result = await contract.getCertificate(certHash);
    return {
      verified: result.exists,
      mode: "blockchain",
      data: {
        exists: result[0],
        studentName: result[1],
        course: result[2],
        studentId: result[3],
        issueDate: result[4],
        expiryDate: result[5],
        issuerName: result[6],
        issuerAddress: result[7],
        timestamp: result[8].toString(),
        metadata: result[9]
      }
    };
  } catch (error) {
    return {
      verified: false,
      error: error.message
    };
  }
};

const isBlockchainConnected = () => isConnected;

const getNetworkInfo = async () => {
  if (!provider) return { connected: false };
  try {
    const network = await provider.getNetwork();
    const blockNumber = await provider.getBlockNumber();
    const balance = await provider.getBalance(wallet.address);
    return {
      connected: true,
      network: network.name,
      chainId: network.chainId,
      blockNumber,
      wallet: wallet.address,
      balance: ethers.formatEther(balance)
    };
  } catch (error) {
    return { connected: false, error: error.message };
  }
};

initializeBlockchain();

module.exports = {
  storeOnBlockchain,
  verifyOnBlockchain,
  isBlockchainConnected,
  getNetworkInfo,
  initializeBlockchain
};