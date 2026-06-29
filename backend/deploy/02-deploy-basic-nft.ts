import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const deployBasicNft: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
    const { deployments, getNamedAccounts } = hre;
    const { deploy, log } = deployments;
    const { deployer } = await getNamedAccounts();

    log("----------------------------------------------------");
    log("Deploying BasicNft...");

    const basicNft = await deploy("BasicNft", {
        from: deployer,
        args: [],
        log: true,
        waitConfirmations: 1,
    });

    log(`✅ BasicNft deployed at: ${basicNft.address}`);
    log("----------------------------------------------------");
};

export default deployBasicNft;
deployBasicNft.tags = ["all", "basicnft"];
