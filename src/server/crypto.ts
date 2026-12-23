import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { env } from "./env";

const DEV_KEY = createHash("sha256").update("passmuster development key, never used in production").digest();

function masterKey(): Buffer {
  const { DATA_KEY } = env();
  if (!DATA_KEY) return DEV_KEY;
  const key = Buffer.from(DATA_KEY, "base64");
  if (key.length !== 32) throw new Error("DATA_KEY must be 32 bytes in base64. Create one with: openssl rand -base64 32");
  return key;
}

export function seal(key: Uint8Array, plain: Uint8Array, context: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([Buffer.from([1]), iv, cipher.getAuthTag(), body]);
}

export function unseal(key: Uint8Array, sealed: Uint8Array, context: string): Buffer {
  const buf = Buffer.from(sealed);
  if (buf[0] !== 1 || buf.length < 29) throw new Error("Unknown encrypted format");
  const decipher = createDecipheriv("aes-256-gcm", key, buf.subarray(1, 13));
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(buf.subarray(13, 29));
  return Buffer.concat([decipher.update(buf.subarray(29)), decipher.final()]);
}

export function newDataKey(workspaceId: string): Buffer {
  return seal(masterKey(), randomBytes(32), `workspace:${workspaceId}`);
}

/** Encrypts one workspace's data. Deleting the workspace's key makes its data unreadable, backups included. */
export class Vault {
  private readonly key: Buffer;
  private readonly hashKey: Buffer;
  constructor(
    private readonly workspaceId: string,
    wrapped: Uint8Array,
  ) {
    this.key = unseal(masterKey(), wrapped, `workspace:${workspaceId}`);
    this.hashKey = Buffer.from(hkdfSync("sha256", this.key, "", "passmuster fingerprint", 32));
  }
  /** Large values are compressed first. */
  sealJson(value: unknown, purpose: string): Buffer {
    const text = Buffer.from(JSON.stringify(value));
    const zipped = text.length > 2048;
    return seal(this.key, Buffer.concat([Buffer.from([zipped ? 1 : 0]), zipped ? gzipSync(text) : text]), `${this.workspaceId}:${purpose}`);
  }
  openJson<T>(sealed: Uint8Array, purpose: string): T {
    const raw = unseal(this.key, sealed, `${this.workspaceId}:${purpose}`);
    const body = raw.subarray(1);
    return JSON.parse((raw[0] === 1 ? gunzipSync(body) : body).toString("utf8")) as T;
  }
  /** One-way code for a person or company. It can be compared, but not turned back into an address. */
  fingerprint = (value: string): string => createHmac("sha256", this.hashKey).update(value).digest("base64url").slice(0, 27);
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const newToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function sameText(a: string, b: string): boolean {
  const x = createHash("sha256").update(a).digest();
  const y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
}

const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize("NFKC"), salt, 32, COST, (e, k) => (e ? reject(e) : resolve(k))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$15$${salt.toString("base64url")}$${(await derive(password, salt)).toString("base64url")}`;
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, , salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  return timingSafeEqual(await derive(password, Buffer.from(salt, "base64url")), Buffer.from(hash, "base64url"));
}
/** Compared against when no account exists, so the answer takes the same time. */
let decoy: Promise<string> | undefined;
export const decoyHash = () => (decoy ??= hashPassword(newToken()));
