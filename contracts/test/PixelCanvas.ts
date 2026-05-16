import { expect } from "chai";
import { ethers } from "hardhat";

const PRICE = ethers.parseEther("0.0001");

function imul32(a: number, b: number): number {
  return Math.imul(a | 0, b | 0) | 0;
}

function expectedDefaultColor(id: bigint): bigint {
  let h = (Number(id) + 0x9e3779b9) | 0;
  h = imul32(h ^ (h >>> 16), 0x85ebca6b);
  h = imul32(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  const r = h & 0xff;
  const g = (h >>> 8) & 0xff;
  const b = (h >>> 16) & 0xff;
  return BigInt((r << 16) | (g << 8) | b);
}

describe("PixelCanvas", () => {
  async function deploy() {
    const [owner, alice, bob] = await ethers.getSigners();
    const factory = await ethers.getContractFactory("PixelCanvas");
    const c = await factory.deploy(PRICE, "");
    await c.waitForDeployment();
    return { c, owner, alice, bob };
  }

  it("computes coords <-> id correctly", async () => {
    const { c } = await deploy();
    expect(await c.pixelId(0, 0)).to.equal(0n);
    expect(await c.pixelId(1023, 0)).to.equal(1023n);
    expect(await c.pixelId(0, 1)).to.equal(1024n);
    expect(await c.pixelId(1023, 767)).to.equal(1024n * 768n - 1n);

    const [x, y] = await c.coords(1024n * 767n + 5n);
    expect(x).to.equal(5n);
    expect(y).to.equal(767n);
  });

  it("returns deterministic default colors before mint", async () => {
    const { c } = await deploy();
    for (const id of [0n, 1n, 12345n, 786431n]) {
      expect(await c.defaultColor(id)).to.equal(expectedDefaultColor(id));
      expect(await c.colorOf(id)).to.equal(expectedDefaultColor(id));
      expect(await c.isCustomized(id)).to.equal(false);
    }
  });

  it("allows mint then setColor by the holder", async () => {
    const { c, alice } = await deploy();
    const id = 42n;

    await expect(c.connect(alice).mint(id, { value: PRICE }))
      .to.emit(c, "Transfer");

    expect(await c.ownerOf(id)).to.equal(alice.address);

    await expect(c.connect(alice).setColor(id, 0xff00ffn))
      .to.emit(c, "ColorChanged")
      .withArgs(id, 0xff00ffn, alice.address);

    expect(await c.colorOf(id)).to.equal(0xff00ffn);
    expect(await c.isCustomized(id)).to.equal(true);
  });

  it("rejects setColor from non-holder", async () => {
    const { c, alice, bob } = await deploy();
    const id = 100n;
    await c.connect(alice).mint(id, { value: PRICE });
    await expect(c.connect(bob).setColor(id, 0xabcdefn)).to.be.revertedWithCustomError(c, "NotOwner");
  });

  it("rejects double mint", async () => {
    const { c, alice, bob } = await deploy();
    const id = 7n;
    await c.connect(alice).mint(id, { value: PRICE });
    await expect(c.connect(bob).mint(id, { value: PRICE })).to.be.revertedWithCustomError(c, "AlreadyMinted");
  });

  it("rejects out-of-bounds ids", async () => {
    const { c, alice } = await deploy();
    const id = 1024n * 768n; // first invalid id
    await expect(c.connect(alice).mint(id, { value: PRICE })).to.be.revertedWithCustomError(c, "OutOfBounds");
  });

  it("rejects underpayment", async () => {
    const { c, alice } = await deploy();
    await expect(c.connect(alice).mint(1n, { value: PRICE - 1n })).to.be.revertedWithCustomError(c, "InsufficientPayment");
  });

  it("batches reads via colorsOf", async () => {
    const { c, alice } = await deploy();
    await c.connect(alice).mint(0n, { value: PRICE });
    await c.connect(alice).setColor(0n, 0x123456n);
    const out = await c.colorsOf([0n, 1n, 2n]);
    expect(out[0]).to.equal(0x123456n);
    expect(out[1]).to.equal(expectedDefaultColor(1n));
    expect(out[2]).to.equal(expectedDefaultColor(2n));
  });
});
