import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const deployNftMarketplace: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
    const { deployments, getNamedAccounts } = hre;
    const { deploy, log } = deployments;
    const { deployer } = await getNamedAccounts();

    log("----------------------------------------------------");
    log("Deploying NftMarketplace...");

    const nftMarketplace = await deploy("NftMarketplace", {
        from: deployer,
        args: [], // no constructor arguments
        log: true,
        waitConfirmations: 1,
    });

    log(`✅ NftMarketplace deployed at: ${nftMarketplace.address}`);
    log("----------------------------------------------------");
};

export default deployNftMarketplace;
deployNftMarketplace.tags = ["all", "nftmarketplace"];
