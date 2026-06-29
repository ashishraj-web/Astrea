# Astrea NFT Marketplace (Backend Contracts)

This folder contains the Solidity smart contracts, deploy scripts, and automated unit tests for Astrea. It uses the Hardhat development suite.

## Smart Contracts
* **NftMarketplace.sol**: Handles listing creations, listing updates, sales execution, cancellations, and withdrawable seller proceeds in a secure escrow pattern.
* **BasicNft.sol**: A standard ERC-721 token representing tokenized digital artwork.

---

## Getting Started

1. **Install Dependencies**:
```bash
npm install
```

2. **Compile Contracts**:
```bash
npx hardhat compile
```

3. **Start Local Test Network**:
```bash
npx hardhat node
```
This spins up a local node listening on `http://127.0.0.1:8545`.

4. **Deploy Contracts**:
```bash
npx hardhat deploy --network localhost
```
Deploys contract instances, writing deployment details (addresses and ABIs) inside the `deployments/localhost/` folder.

5. **Run Automated Unit Tests**:
```bash
npx hardhat test
```
Runs comprehensive test suites checking contract logic, listings, sales, edge cases, and modifiers.

---

## Environment Variables (.env)

* **Localhost Testing**: **No `.env` file is required**.
* **Sepolia Testnet Deployment**: To deploy or verify contracts on public networks, create a `.env` file based on `.env.example` in this folder:
  ```bash
  cp .env.example .env
  ```
  Fill out the variables:
  * `SEPOLIA_RPC_URL`: Your Ethereum Sepolia node connection URL (e.g. from Infura or Alchemy).
  * `PRIVATE_KEY`: Your deployment MetaMask account private key.
  * `ETHERSCAN_API_KEY`: Used to verify contract source code on Etherscan automatically.
