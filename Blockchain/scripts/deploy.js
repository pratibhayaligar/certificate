const hre = require("hardhat");

async function main() {
  console.log("🚀 Starting deployment...");

  const Certificate = await hre.ethers.getContractFactory("Certificate");

  const certificate = await Certificate.deploy();

  await certificate.waitForDeployment();

  const address = await certificate.getAddress();

  console.log("✅ Contract deployed successfully!");
  console.log("📍 Contract Address:", address);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });