import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE || ".cache/browser/node_modules/playwright-core/index.mjs")));
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXE || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const root = process.env.PREDIO_TEST_ORIGIN || "http://127.0.0.1:3000";
async function tabTo(page, label) {
  for (let steps = 0; steps < 24; steps++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate((text) => {
      const item = document.activeElement;
      return item?.textContent.trim() === text || item?.labels?.[0]?.textContent.trim() === text;
    }, label)) return;
  }
  assert.fail("No se alcanzó por teclado: " + label);
}
function contrast(hex1, hex2) {
  function luminance(hex) {
    const [r, g, b] = hex.match(/../g).map((byte) => {
      const c = parseInt(byte, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const values = [luminance(hex1), luminance(hex2)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
try {
  for (const width of [1440, 820, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 840 } });
    await page.goto(root + "/#ingresar");
    await page.getByRole("heading", { name: "Ingresa a PredioÚnico" }).waitFor();
    await tabTo(page, "Correo electrónico");
    assert(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle === "solid"));
    await page.keyboard.type("teclado@predio.example");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.name), "password");
    assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    await page.goto(root + "/#explorar");
    await page.getByRole("heading", { name: "Explora terrenos" }).waitFor();
    const emptyCatalog = root === "http://127.0.0.1:13007" &&
      (await (await page.request.get(root + "/api/v1/listings")).json()).listings.length === 0;
    if (emptyCatalog) {
      await page.locator("#results").getByText("Sin terrenos disponibles", { exact: true }).waitFor();
      await tabTo(page, "Buscar terreno");
      assert.equal(await page.evaluate(() => document.activeElement.name), "search");
    } else {
      await tabTo(page, "Ver terreno");
      await page.keyboard.press("Enter");
      await page.getByRole("heading", { name: "Sobre el terreno" }).waitFor();
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    const colors = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return [style.getPropertyValue("--ink").trim(), style.getPropertyValue("--emerald").trim()];
    });
    const textRatio = contrast(colors[0].slice(1), "f7f5ef");
    const buttonRatio = contrast(colors[1].slice(1), "ffffff");
    assert(textRatio >= 4.5 && buttonRatio >= 4.5);
    console.log(`${width} px: teclado en acceso y ${emptyCatalog ? "catálogo vacío" : "detalle"}, foco visible y sin desborde. Contraste ${textRatio.toFixed(2)} y ${buttonRatio.toFixed(2)}.`);
    await page.close();
  }
} finally {
  await browser.close();
}

