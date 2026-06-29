# Astrea (Full-Stack Decentralized NFT Marketplace)

Astrea is a high-performance, decentralized NFT marketplace. It allows users to mint NFTs (storing high-resolution imagery in hybrid local cache and Base64 metadata on-chain), list them for sale on-chain, and buy listed NFTs using direct Ethers.js v6 providers.

## Project Structure

```text
astrea/
├── backend/    # Smart contracts & Hardhat development environment
├── frontend/   # Next.js web application
└── README.md   # Main project documentation
```

---

## How to Run Locally

Follow these quick steps to get the full-stack app running on your machine:

### 1. Prerequisite
Ensure you have [Node.js](https://nodejs.org/) installed and [MetaMask wallet extension](https://metamask.io/) active in your browser.

### 2. Startup local Blockchain (Backend)
Open a terminal in the `backend/` folder:
```bash
cd backend
npm install
npx hardhat node
```
*Keep this terminal running.* It runs a local Ethereum test network on `http://127.0.0.1:8545` and provides 20 test accounts preloaded with 10,000 ETH.

### 3. Deploy Smart Contracts (Backend)
Open a *second* terminal in the `backend/` folder and deploy the marketplace contracts:
```bash
cd backend
npx hardhat deploy --network localhost
```
This compiles the Solidity code, deploys `NftMarketplace.sol` and `BasicNft.sol` to the local node, and updates contract ABI logs.

### 4. Start Web Application (Frontend)
Open a terminal in the `frontend/` folder:
```bash
cd frontend
npm install
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## Environment Variables (.env)

* **Localhost Development**: **No `.env` file is required**. The local Hardhat node uses deterministic accounts and local RPC endpoints automatically.
* **Sepolia Testnet Deployment**: To deploy contracts or run frontend integrations on the public Sepolia network:
  1. Navigate to the `backend/` directory.
  2. Copy `.env.example` to a new file named `.env`:
     ```bash
     cp .env.example .env
     ```
  3. Fill in your `SEPOLIA_RPC_URL`, Metamask account `PRIVATE_KEY`, and `ETHERSCAN_API_KEY` for verification.

---
