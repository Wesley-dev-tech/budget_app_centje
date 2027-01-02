// De pincode bewaren we nooit zelf, enkel een trage hash met een willekeurig zout (PBKDF2)
export interface Secret {
  salt: string;
  hash: string;
}

export const randomBytes = (count: number) => crypto.getRandomValues(new Uint8Array(count));
export const toBase64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes as ArrayBuffer)));
export const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function hash(text: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(text), 'PBKDF2', false, ['deriveBits']);
  return toBase64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations: 210000 }, key, 256));
}

export async function makeSecret(text: string): Promise<Secret> {
  const salt = toBase64(randomBytes(16));
  return { salt: salt, hash: await hash(text, salt) };
}

export async function matches(text: string, secret: Secret | null) {
  return secret !== null && (await hash(text, secret.salt)) === secret.hash;
}

// Een tekst die enkel met de pincode weer leesbaar wordt (AES-GCM, met een sleutel uit PBKDF2)
export interface Sealed {
  salt: string;
  iv: string;
  data: string;
}

async function sealKey(pin: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations: 210000 }, key, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function seal(text: string, pin: string): Promise<Sealed> {
  const [salt, iv] = [toBase64(randomBytes(16)), randomBytes(12)];
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await sealKey(pin, salt), new TextEncoder().encode(text));
  return { salt: salt, iv: toBase64(iv), data: toBase64(data) };
}

// null bij een verkeerde pincode
export async function unseal(sealed: Sealed, pin: string): Promise<string | null> {
  try {
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(sealed.iv) }, await sealKey(pin, sealed.salt), fromBase64(sealed.data));
    return new TextDecoder().decode(data);
  } catch {
    return null;
  }
}
