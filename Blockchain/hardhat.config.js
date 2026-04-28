require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: "0.8.20",

  networks: {
    hardhat: {
      chainId: 1337
    },
    ganache: {
      url: "http://127.0.0.1:7545",
      accounts: {
        mnemonic: "early busy twist symbol bundle jeans protocol obvious brass dial ice dream kit"
      }
    }
  }
};