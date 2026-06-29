// Hardhat local network contract addresses (deterministic deployment order)
export const NFT_MARKETPLACE_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
export const BASIC_NFT_ADDRESS = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

// Human-readable ABIs for Ethers.js
export const NFT_MARKETPLACE_ABI = [
    "function listItem(address nftAddress, uint256 tokenId, uint256 price) external",
    "function buyItem(address nftAddress, uint256 tokenId) external payable",
    "function cancelListing(address nftAddress, uint256 tokenId) external",
    "function updateListing(address nftAddress, uint256 tokenId, uint256 newPrice) external",
    "function withdrawProceeds() external",
    "function getListing(address nftAddress, uint256 tokenId) external view returns (tuple(uint256 price, address seller))",
    "function getProceeds(address seller) external view returns (uint256)",
    "event ItemListed(address indexed seller, address indexed nftAddress, uint256 indexed tokenId, uint256 price)",
    "event ItemBought(address indexed buyer, address indexed nftAddress, uint256 indexed tokenId, uint256 price)",
    "event ItemCanceled(address indexed seller, address indexed nftAddress, uint256 indexed tokenId)"
];

export const BASIC_NFT_ABI = [
    "function mintNft(string tokenURI) external returns (uint256)",
    "function approve(address to, uint256 tokenId) external",
    "function getApproved(uint256 tokenId) external view returns (address)",
    "function isApprovedForAll(address owner, address operator) external view returns (bool)",
    "function setApprovalForAll(address operator, bool approved) external",
    "function ownerOf(uint256 tokenId) external view returns (address)",
    "function tokenURI(uint256 tokenId) external view returns (string)",
    "function getTokenCounter() external view returns (uint256)"
];
