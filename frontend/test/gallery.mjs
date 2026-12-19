// Revisión previa a T-025. Solo abre la galería local de capturas ficticias.
import assert from "node:assert/strict";
import { chromium } from "../../.cache/browser/node_modules/playwright-core/index.mjs";

const gallery = new URL("../../docs/evidencias/rediseno/index.html", import.meta.url);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ offline: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(gallery.href);
  const view = page.locator("#view");
  const options = await view.locator("option").evaluateAll(items => items.map(item => item.value));
  assert.equal(new Set(options).size, 35);
  assert.equal(options.length, 35);

  for (const role of ["guest", "admin", "validator", "seller", "buyer"]) {
    const tab = page.locator(`button[data-page^="${role}-"]`);
    await tab.click();
    assert.equal(await view.inputValue(), await tab.getAttribute("data-page"));
    assert.equal(await tab.getAttribute("aria-pressed"), "true");
  }

  for (const width of [1440, 820, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.selectOption("#size", String(width));
    await view.selectOption(options[0]);
    for (const name of options) {
      const expected = new URL(`${name}-${width}.webp`, gallery).href;
      const actual = await page.evaluate(async () => {
        const image = document.querySelector("#preview");
        await image.decode();
        return [image.src, document.querySelector("#full").href, image.naturalWidth];
      });
      assert.deepEqual(actual, [expected, expected, width], name);
      await page.locator("#next").click();
    }
    assert.equal(await view.inputValue(), options[0]);
    console.log(`${options.length} capturas verificadas a ${width} px`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
