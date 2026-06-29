// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";

contract BasicNft is ERC721 {
    uint256 private s_tokenCounter;
    
    // Mapping: Token ID => Metadata URI
    mapping(uint256 => string) private s_tokenURIs;

    constructor() ERC721("Dogie", "DOG") {
        s_tokenCounter = 0;
    }

    /**
     * @notice Mints a new NFT with a custom metadata URI.
     */
    function mintNft(string memory _tokenURI) public returns (uint256) {
        uint256 newTokenId = s_tokenCounter;
        s_tokenURIs[newTokenId] = _tokenURI;
        _safeMint(msg.sender, newTokenId);
        s_tokenCounter = s_tokenCounter + 1;
        return newTokenId;
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireMinted(tokenId);
        return s_tokenURIs[tokenId];
    }

    function getTokenCounter() public view returns (uint256) {
        return s_tokenCounter;
    }
}
