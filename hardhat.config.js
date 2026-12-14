import { loadEnvFile } from "node:process";
import hardhatToolboxMochaEthers from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { Wallet } from "ethers";
import { configVariable, defineConfig } from "hardhat/config";

try {
  loadEnvFile(new URL("./.env", import.meta.url));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const compiler = {
  version: "0.8.34",
  settings: {
    evmVersion: "prague",
    optimizer: { enabled: true, runs: 200 },
  },
};

export default defineConfig({
  plugins: [hardhatToolboxMochaEthers],
  solidity: {
    profiles: {
      default: compiler,
      production: compiler,
    },
  },
  networks: {
    hardhat: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 31337,
      hardfork: "prague",
      // Hardhat muestra las direcciones, pero no las claves de cuentas no predeterminadas.
      accounts: { mnemonic: Wallet.createRandom().mnemonic.phrase, count: 20 },
    },
    localhost: {
      type: "http",
      chainType: "l1",
      chainId: 31337,
      url: "http://127.0.0.1:8545",
    },
    sepolia: {
      type: "http",
      chainType: "l1",
      chainId: 11155111,
      url: configVariable("SEPOLIA_RPC_URL"),
      accounts: process.env.SEPOLIA_DEPLOYER_PRIVATE_KEY
        ? [configVariable("SEPOLIA_DEPLOYER_PRIVATE_KEY")]
        : [],
    },
  },
  verify: {
    etherscan: { apiKey: configVariable("ETHERSCAN_API_KEY") },
  },
});
