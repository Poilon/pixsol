import { ethers, network } from "hardhat";

async function main() {
  const initialMintPriceWei = ethers.parseEther("0.00005"); // ~$0.10 on Base testnet
  const baseURI = "";

  const factory = await ethers.getContractFactory("PixelCanvas");
  const c = await factory.deploy(initialMintPriceWei, baseURI);
  await c.waitForDeployment();

  const addr = await c.getAddress();
  console.log(`PixelCanvas deployed on ${network.name} at: ${addr}`);
  console.log(`Mint price: ${ethers.formatEther(initialMintPriceWei)} ETH`);
  console.log("");
  console.log("Add to web/.env.local:");
  console.log(`NEXT_PUBLIC_CONTRACT_ADDRESS=${addr}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
