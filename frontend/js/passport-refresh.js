// Keep an open passport current across reorganizations without using a session.
const main = document.querySelector("#ficha");
let updating = false;
async function refresh() {
  if (updating || document.hidden || !main.querySelector(".passport-body")) return;
  updating = true;
  try {
    const response = await fetch(location.pathname, {credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(12000)});
    if (!response.ok && response.status!==404) throw Error();
    const page = new DOMParser().parseFromString(await response.text(),"text/html");
    const next = page.querySelector("#ficha");
    if (!next) throw Error();
    const current = main.cloneNode(true);
    for (const node of current.querySelectorAll("details")) node.open=false;
    if (!current.isEqualNode(next)) main.replaceChildren(...next.childNodes);
  } catch {
    document.querySelector("#delayed")?.removeAttribute("hidden");
  } finally { updating=false; }
}
setInterval(refresh,15000);
document.addEventListener("visibilitychange",refresh);
