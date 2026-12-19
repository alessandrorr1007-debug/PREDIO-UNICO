// Regenera el módulo local del navegador con las bibliotecas instaladas por npm ci.
import { build } from "esbuild";
import { readFileSync } from "node:fs";
const license = path => readFileSync("node_modules/"+path,"utf8").trim();
await build({
  stdin:{ contents:'import QR from "qrcode/lib/core/qrcode.js"; export const create=QR.create;', resolveDir:process.cwd() },
  bundle:true, format:"esm", platform:"browser", minify:true,
  banner:{js:["/*! Generado por scripts/build-wallet-qr.mjs",
    "QRCode for JavaScript (c) 2009 Kazuhiko Arase, (c) 2011 Ryan Day",
    license("qrcode/license"),license("dijkstrajs/LICENSE.md"),"*/"].join("\n")},
  outfile:"frontend/js/qrcode.vendor.js"
});
