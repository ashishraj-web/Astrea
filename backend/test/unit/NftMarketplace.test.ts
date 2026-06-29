import { expect } from "chai";
import { ethers, deployments } from "hardhat";
import { NftMarketplace, BasicNft } from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("NftMarketplace Unit Tests", function () {
    let nftMarketplace: NftMarketplace;
    let basicNft: BasicNft;
    let deployer: SignerWithAddress;
    let user: SignerWithAddress;

    const PRICE = ethers.parseEther("0.1"); // 0.1 ETH
    const TOKEN_ID = 0;

    beforeEach(async function () {
        const accounts = await ethers.getSigners();
        deployer = accounts[0];
        user = accounts[1];

        await deployments.fixture(["all"]);

        const marketplaceDeployment = await deployments.get("NftMarketplace");
        nftMarketplace = await ethers.getContractAt("NftMarketplace", marketplaceDeployment.address);

        const nftDeployment = await deployments.get("BasicNft");
        basicNft = await ethers.getContractAt("BasicNft", nftDeployment.address);

        // Mint an NFT for testing
        const mintTx = await basicNft.mintNft();
        await mintTx.wait(1);

        // Approve the marketplace contract to manage the NFT
        const approveTx = await basicNft.approve(await nftMarketplace.getAddress(), TOKEN_ID);
        await approveTx.wait(1);
    });

    // =====================
    // Listing Tests
    // =====================
    describe("ListItem", function () {
        it("Should list item and emit ItemListed event", async function () {
            const nftAddress = await basicNft.getAddress();
            await expect(nftMarketplace.listItem(nftAddress, TOKEN_ID, PRICE))
                .to.emit(nftMarketplace, "ItemListed")
                .withArgs(deployer.address, nftAddress, TOKEN_ID, PRICE);

            const listing = await nftMarketplace.getListing(nftAddress, TOKEN_ID);
            expect(listing.price).to.equal(PRICE);
            expect(listing.seller).to.equal(deployer.address);
        });

        it("Should revert if price is zero", async function () {
            const nftAddress = await basicNft.getAddress();
            await expect(
                nftMarketplace.listItem(nftAddress, TOKEN_ID, 0)
            ).to.be.revertedWithCustomError(nftMarketplace, "NftMarketplace__PriceMustBeAboveZero");
        });

        it("Should revert if marketplace is not approved", async function () {
            // Remove approval
            const approveTx = await basicNft.approve(ethers.ZeroAddress, TOKEN_ID);
            await approveTx.wait(1);

            const nftAddress = await basicNft.getAddress();
            await expect(
                nftMarketplace.listItem(nftAddress, TOKEN_ID, PRICE)
            ).to.be.revertedWithCustomError(nftMarketplace, "NftMarketplace__NotApprovedForMarketplace");
        });

        it("Should revert if already listed", async function () {
            const nftAddress = await basicNft.getAddress();
            await nftMarketplace.listItem(nftAddress, TOKEN_ID, PRICE);

            await expect(
                nftMarketplace.listItem(nftAddress, TOKEN_ID, PRICE)
            ).to.be.revertedWithCustomError(nftMarketplace, "NftMarketplace__AlreadyListed");
        });

        it("Should revert if sender is not the owner", async function () {
            const nftAddress = await basicNft.getAddress();
            await expect(
                nftMarketplace.connect(user).listItem(nftAddress, TOKEN_ID, PRICE)
            ).to.be.revertedWithCustomError(nftMarketplace, "NftMarketplace__NotOwner");
        });
    });

    // =====================
    // Buying Tests
    // =====================
    describe("BuyItem", function () {
        beforeEach(async function () {
            const nftAddress = await basicNft.getAddress();
            await nftMarketplace.listItem(nftAddress, TOKEN_ID, PRICE);
        });

        it("Should allow purchase, transfer ownership, and credit seller proceeds", async function () {
            const nftAddress = await basicNft.getAddress();
            
            // User buys the item
            await expect(nftMarketplace.connect(user).buyItem(nftAddress, TOKEN_ID, { value: PRICE }))
                .to.emit(nftMarketplace, "ItemBought")
                .withArgs(user.address, nftAddress, TOKEN_ID, PRICE);

            // NFT should belong to user now
            expect(await basicNft.ownerOf(TOKEN_ID)).to.equal(user.address);

            // Seller proceeds should be updated
            expect(await nftMarketplace.getProceeds(deployer.address)).to.equal(PRICE);

            // Listing should be deleted
            const listing = await nftMarketplace.getListing(nftAddress, TOKEN_ID);
            expect(listing.price).to.equal(0);
        });

        it("Should revert if price is not met", async function () {
            const nftAddress = await basicNft.getAddress();
            const lowerPrice = ethers.parseEther("0.05");
            await expect(
                nftMarketplace.connect(user).buyItem(nftAddress, TOKEN_ID, { value: lowerPrice })
            ).to.be.revertedWithCustomError(nftMarketplace, "NftMarketplace__PriceNotMet");
        });
    });

    // =====================
    // Cancel & Update Tests
    // =====================
    describe("Cancel and Update Listing", function () {
        beforeEach(async function () {
            const nftAddress = await basicNft.getAddress();
            await nftMarketplace.listItem(nftAddress, TOKEN_ID, PRICE);
        });

        it("Should cancel listing", async function () {
            const nftAddress = await basicNft.getAddress();
            await expect(nftMarketplace.cancelListing(nftAddress, TOKEN_ID))
                .to.emit(nftMarketplace, "ItemCanceled")
                .withArgs(deployer.address, nftAddress, TOKEN_ID);

            const listing = await nftMarketplace.getListing(nftAddress, TOKEN_ID);
            expect(listing.price).to.equal(0);
        });

        it("Should update listing price", async function () {
            const nftAddress = await basicNft.getAddress();
            const newPrice = ethers.parseEther("0.2");

            await expect(nftMarketplace.updateListing(nftAddress, TOKEN_ID, newPrice))
                .to.emit(nftMarketplace, "ItemListed")
                .withArgs(deployer.address, nftAddress, TOKEN_ID, newPrice);

            const listing = await nftMarketplace.getListing(nftAddress, TOKEN_ID);
            expect(listing.price).to.equal(newPrice);
        });
    });

    // =====================
    // Withdrawal Tests
    // =====================
    describe("Withdraw Proceeds", function () {
        it("Should allow withdrawal of proceeds and reset balance", async function () {
            const nftAddress = await basicNft.getAddress();
            await nftMarketplace.listItem(nftAddress, TOKEN_ID, PRICE);

            // User buys item to generate proceeds for deployer
            await nftMarketplace.connect(user).buyItem(nftAddress, TOKEN_ID, { value: PRICE });

            const initialBalance = await ethers.provider.getBalance(deployer.address);
            
            // Withdraw proceeds
            const tx = await nftMarketplace.withdrawProceeds();
            const receipt = await tx.wait(1);
            const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

            const finalBalance = await ethers.provider.getBalance(deployer.address);
            
            expect(finalBalance + gasUsed).to.equal(initialBalance + PRICE);
            expect(await nftMarketplace.getProceeds(deployer.address)).to.equal(0);
        });

        it("Should revert if there are no proceeds to withdraw", async function () {
            await expect(
                nftMarketplace.withdrawProceeds()
            ).to.be.revertedWithCustomError(nftMarketplace, "NftMarketplace__NoProceeds");
        });
    });
});
