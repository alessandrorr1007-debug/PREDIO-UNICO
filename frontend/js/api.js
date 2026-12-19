export async function api(path, method = "GET", body, signal) {
  const headers = { Accept: "application/json" };
  if (method !== "GET") headers["X-Predio-Request"] = "1";
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const response = await fetch("/api/v1" + path, { method, body, headers, signal, credentials: "same-origin" });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error?.message || "No se pudo completar la solicitud.");
    Object.assign(error, { status: response.status, code: data?.error?.code, details: data?.error?.details });
    throw error;
  }
  return data;
}

// CHAIN_STALE aborts the server transaction before a permit is issued.
// Never retry a wallet request or an ambiguous network failure.
export async function requestPermit(path, body) {
  for (let attempt = 0; ; attempt++) {
    try { return await api(path, "POST", body); }
    catch (error) {
      if (attempt >= 2 || error.status !== 503 || error.code !== "CHAIN_STALE") throw error;
      await new Promise(resolve => setTimeout(resolve, 4500));
    }
  }
}

export const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[ch]));

export const route = (name, id) => "#" + name + (id ? "/" + encodeURIComponent(id) : "");
export const segment = (value) => encodeURIComponent(value);
