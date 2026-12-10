const encoder = new TextEncoder();

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export const sha256 = async (value: string) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

async function hmac(secret: string, value: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

// Hash both sides first so the comparison leaks neither content nor length.
export async function safeEqual(a: string, b: string) {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

// Token = "<expiry>.<signature>", bound to a purpose so one kind can't be replayed as another.
export async function sign(secret: string, purpose: string, ttlSeconds: number) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${exp}.${await hmac(secret, `${purpose}|${exp}`)}`;
}

export async function verify(secret: string, purpose: string, token: string | undefined) {
  if (!token) return false;
  const [exp, signature] = token.split(".");
  if (!signature || !(Number(exp) > Date.now() / 1000)) return false;
  return safeEqual(signature, await hmac(secret, `${purpose}|${Number(exp)}`));
}
