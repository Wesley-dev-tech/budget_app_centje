// Hier praten we met de Express-API
import { request } from '../platform/platform';

// Een fout van de API, met haar Nederlandse melding. Status 0: geen verbinding.
export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function api<T = null>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await request(path, options);
  } catch {
    throw new ApiError(0, 'Geen verbinding met internet. Probeer later opnieuw.');
  }
  // 204 No Content: de server stuurt niets terug
  if (response.status === 204) {
    return null as T;
  }
  const data = await response.json().catch(() => null);
  // Bij een fout stuurt onze API altijd { "error": "..." }
  if (!response.ok || data === null) {
    throw new ApiError(response.status, data?.error ?? 'Dat is niet gelukt. Probeer opnieuw.');
  }
  return data as T;
}

// Hetzelfde, maar met een JSON-body (voor POST, PUT en DELETE)
export function sendJson<T = null>(method: string, path: string, body: object): Promise<T> {
  return api<T>(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

// De melding voor de gebruiker, ook bij een fout die we niet verwachten
export const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : 'Dat is niet gelukt. Probeer opnieuw.');
