import { createHash, randomBytes } from "node:crypto";

export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}

export function requireThat(condition, status, code, message, details) {
  if (!condition) throw new HttpError(status, code, message, details);
}

export const hash = (value) => createHash("sha256").update(value).digest();
export const opaque = () => "0x" + randomBytes(32).toString("hex");
export const hex = (buffer) => "0x" + buffer.toString("hex");
export const buffer = (value) => Buffer.from(value.slice(2), "hex");
export const object = (value) => typeof value === "string" ? JSON.parse(value) : value;
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const hashPattern = /^0x[0-9a-f]{64}$/i;

export function text(value, max, min = 1) {
  requireThat(typeof value === "string" && value.trim().length >= min && value.trim().length <= max,
    400, "INVALID_INPUT", "Campo de texto inválido.");
  return value.trim();
}

export function version(value) {
  requireThat(Number.isInteger(value) && value > 0 && value <= 4294967295, 400, "INVALID_VERSION", "Versión inválida.");
  return value;
}

export function uint256(value, positive = false) {
  requireThat(typeof value === "string" && /^(0|[1-9][0-9]{0,77})$/.test(value)
    && BigInt(value) < 2n ** 256n && (!positive || value !== "0"), 400, "INVALID_UINT", "Importe o identificador inválido.");
  return Buffer.from(BigInt(value).toString(16).padStart(64, "0"), "hex");
}

export const decimal = (value) => BigInt(hex(value)).toString();
