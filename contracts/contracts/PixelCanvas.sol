// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title PixelCanvas
/// @notice A 1024 x 768 collaborative canvas where each pixel is an ERC-721.
///         Default color is derived deterministically from the pixel id, so the
///         entire canvas already has a look at deploy time with zero storage.
///         The current NFT holder of a pixel can overwrite its color on-chain.
contract PixelCanvas is ERC721, Ownable {
    uint16 public constant WIDTH = 1024;
    uint16 public constant HEIGHT = 768;
    uint32 public constant TOTAL_PIXELS = uint32(WIDTH) * uint32(HEIGHT); // 786 432

    /// Custom colors set by holders. Stored as 0x00RRGGBB plus a 1-bit flag in
    /// the top byte so we can distinguish "never set" from "set to black".
    /// Layout: bit 24 = customized, bits 0..23 = RGB.
    mapping(uint256 => uint32) private _customColor;

    uint256 public mintPriceWei;
    string private _baseTokenURI;

    event ColorChanged(uint256 indexed pixelId, uint24 color, address indexed by);
    event MintPriceUpdated(uint256 newPriceWei);
    event BaseURIUpdated(string newBaseURI);

    error OutOfBounds();
    error AlreadyMinted();
    error NotOwner();
    error InsufficientPayment();
    error WithdrawFailed();

    constructor(uint256 initialMintPriceWei, string memory baseURI_)
        ERC721("Pixsol", "PIX")
        Ownable(msg.sender)
    {
        mintPriceWei = initialMintPriceWei;
        _baseTokenURI = baseURI_;
    }

    // ---------------------------------------------------------------------
    // Pixel addressing
    // ---------------------------------------------------------------------

    function pixelId(uint16 x, uint16 y) public pure returns (uint256) {
        if (x >= WIDTH || y >= HEIGHT) revert OutOfBounds();
        return uint256(y) * WIDTH + uint256(x);
    }

    function coords(uint256 id) public pure returns (uint16 x, uint16 y) {
        if (id >= TOTAL_PIXELS) revert OutOfBounds();
        x = uint16(id % WIDTH);
        y = uint16(id / WIDTH);
    }

    // ---------------------------------------------------------------------
    // Colors
    // ---------------------------------------------------------------------

    /// Deterministic pseudo-random color used until a holder overrides it.
    /// Uses splitmix32 so the JS frontend can paint the same baseline at
    /// full canvas speed without on-chain reads or keccak in a worker.
    function defaultColor(uint256 id) public pure returns (uint24) {
        if (id >= TOTAL_PIXELS) revert OutOfBounds();
        unchecked {
            uint32 h = uint32(id) + 0x9e3779b9;
            h = (h ^ (h >> 16)) * 0x85ebca6b;
            h = (h ^ (h >> 13)) * 0xc2b2ae35;
            h = h ^ (h >> 16);
            uint24 r = uint24(h & 0xff);
            uint24 g = uint24((h >> 8) & 0xff);
            uint24 b = uint24((h >> 16) & 0xff);
            return (r << 16) | (g << 8) | b;
        }
    }

    /// Current effective color (custom if set, otherwise the deterministic one).
    function colorOf(uint256 id) public view returns (uint24) {
        uint32 stored = _customColor[id];
        if (stored & (1 << 24) != 0) {
            return uint24(stored);
        }
        return defaultColor(id);
    }

    function isCustomized(uint256 id) external view returns (bool) {
        return _customColor[id] & (1 << 24) != 0;
    }

    /// Batch read for the frontend to hydrate the canvas.
    function colorsOf(uint256[] calldata ids) external view returns (uint24[] memory out) {
        out = new uint24[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            out[i] = colorOf(ids[i]);
        }
    }

    // ---------------------------------------------------------------------
    // Mint
    // ---------------------------------------------------------------------

    function mint(uint256 id) external payable {
        if (id >= TOTAL_PIXELS) revert OutOfBounds();
        if (msg.value < mintPriceWei) revert InsufficientPayment();
        if (_ownerOf(id) != address(0)) revert AlreadyMinted();
        _safeMint(msg.sender, id);
    }

    function mintMany(uint256[] calldata ids) external payable {
        uint256 cost = mintPriceWei * ids.length;
        if (msg.value < cost) revert InsufficientPayment();
        for (uint256 i = 0; i < ids.length; i++) {
            uint256 id = ids[i];
            if (id >= TOTAL_PIXELS) revert OutOfBounds();
            if (_ownerOf(id) != address(0)) revert AlreadyMinted();
            _safeMint(msg.sender, id);
        }
    }

    // ---------------------------------------------------------------------
    // Set color (holder-only)
    // ---------------------------------------------------------------------

    function setColor(uint256 id, uint24 color) public {
        if (id >= TOTAL_PIXELS) revert OutOfBounds();
        if (ownerOf(id) != msg.sender) revert NotOwner();
        _customColor[id] = uint32(color) | (uint32(1) << 24);
        emit ColorChanged(id, color, msg.sender);
    }

    function setColors(uint256[] calldata ids, uint24[] calldata colors) external {
        require(ids.length == colors.length, "length mismatch");
        for (uint256 i = 0; i < ids.length; i++) {
            setColor(ids[i], colors[i]);
        }
    }

    // ---------------------------------------------------------------------
    // Admin
    // ---------------------------------------------------------------------

    function setMintPrice(uint256 newPriceWei) external onlyOwner {
        mintPriceWei = newPriceWei;
        emit MintPriceUpdated(newPriceWei);
    }

    function setBaseURI(string calldata baseURI_) external onlyOwner {
        _baseTokenURI = baseURI_;
        emit BaseURIUpdated(baseURI_);
    }

    function withdraw(address payable to) external onlyOwner {
        (bool ok,) = to.call{value: address(this).balance}("");
        if (!ok) revert WithdrawFailed();
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }
}
