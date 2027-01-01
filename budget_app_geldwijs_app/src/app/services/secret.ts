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
  return { salt, hash: await hash(text, salt) };
}

export async function matches(text: string, secret: Secret | null) {
  return secret !== null && (await hash(text, secret.salt)) === secret.hash;
}
