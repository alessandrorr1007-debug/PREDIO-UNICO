// Explicit live UI check. No provider injection, wallet requests or screenshots.
import assert from "node:assert/strict";
import { chromium } from "../../.cache/browser/node_modules/playwright-core/index.mjs";
import { formatEther, getAddress } from "ethers";

const origin = process.argv.includes("--preview") ? "http://127.0.0.1:13009" : "http://127.0.0.1:13007";
const { TEST_EMAIL, TEST_PASSWORD, TEST_ROLE } = process.env;
assert(TEST_EMAIL && TEST_PASSWORD && ["admin","validator","seller","buyer"].includes(TEST_ROLE));
const browser = await chromium.launch({ channel: "chrome", headless: true });
let stage = "inicio";
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  await page.route("**/*", route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  await page.goto(origin + "/#ingresar");
  const health = await (await page.request.get(origin + "/api/v1/health")).json();
  assert.equal(health.chainId, 11155111);
  assert.equal(health.stale, false);
  stage = "acceso";
  await page.getByLabel("Correo electrónico").fill(TEST_EMAIL);
  await page.getByLabel("Contraseña", {exact:true}).fill(TEST_PASSWORD);
  const login = page.waitForResponse(r => r.url() === origin + "/api/v1/auth/login");
  await page.locator("main").getByRole("button",{name:"Ingresar",exact:true}).click();
  const user = await (await login).json();
  assert.equal(user.role, TEST_ROLE);
  stage = "billetera";
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url() === origin + "/api/v1/chain/wallet"),
    page.getByRole("link",{name:"Gestionar billetera"}).click(),
  ]);
  const wallet = await response.json();
  assert.equal(wallet.chainId, 11155111);
  assert.equal(getAddress(wallet.address), getAddress(user.wallet));
  const expected = formatEther(wallet.balanceWei) + " SepoliaETH";
  await page.locator("[data-balance]").filter({hasText:expected}).waitFor();
  assert.equal(await page.locator("[data-balance]").innerText(), expected);
  assert((await page.locator("#wallet-state").innerText()).toLowerCase().includes(user.wallet.toLowerCase()));
  console.log("UI", TEST_ROLE, wallet.height, expected);
} catch {
  console.error("Falló la prueba de interfaz", TEST_ROLE, stage);
  process.exitCode = 1;
} finally {
  try {
    const page = browser.contexts()[0].pages()[0];
    await page.request.post(origin + "/api/v1/auth/logout", {
      headers: { Origin: origin, "X-Predio-Request": "1" }, data: {},
    });
  } finally { await browser.close(); }
}
