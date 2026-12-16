// Only these URL shapes can access the static binding. Never proxy a request.
const headers = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Access-Control-Allow-Origin": "*"
};

export function route(path) {
  const file = /^\/(metadata|images|qr|history)\/([1-9]\d{0,77})$/.exec(path);
  if (file) {
    const [,kind,id] = file;
    if (kind === "images") return ["/images/"+id+".svg","image/svg+xml"];
    if (kind === "qr") return ["/qr/"+id+".png","image/png"];
    return ["/"+kind+"/"+id+".json","application/json"];
  }
  const passport = /^\/pasaporte\/11155111\/(0x[a-f0-9]{40})\/([1-9]\d{0,77})$/.exec(path);
  if (passport) return [path+".html","text/html; charset=utf-8"];
  const api = /^\/api\/v1\/passports\/([1-9]\d{0,77})\/(history|qr)$/.exec(path);
  if (api) return route("/"+api[2]+"/"+api[1]);
}

export default {
  async fetch(request, env) {
    const error = status => new Response(null,{status,headers});
    if (!["GET","HEAD"].includes(request.method)) return error(405);
    const url = new URL(request.url);
    const target = route(url.pathname);
    if (!target) return error(404);
    const [path,type] = target;
    const asset = await env.ASSETS.fetch(new Request(new URL(path,url.origin),{method:request.method}));
    if (asset.status !== 200) return error(asset.status === 404 ? 404 : 503);
    return new Response(request.method==="HEAD"?null:asset.body,{headers:{...headers,"Content-Type":type}});
  }
};
