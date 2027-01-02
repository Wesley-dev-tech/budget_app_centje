// Alles waarvoor de app iets van buitenaf nodig heeft: de API en het bewaren van een bestand.
// De testversie in Claude gebruikt in de plaats platform.demo.ts (zie "demo" in angular.json).

export const DEMO = false;
export const DEMO_CODE: string = '';   // enkel de demo op de portfolio toont hier haar vaste code
export const DEMO_KEY = '';

// Alle adressen beginnen met /api: lokaal stuurt de proxy van Angular ze door naar http://localhost:3000,
// online doet Vercel dat (vercel.json). Zo horen de app en de API bij hetzelfde adres en gaan de cookies vanzelf mee.
export function request(path: string, options: RequestInit = {}): Promise<Response> {
  return fetch('/api' + path, options);
}

// In de testversie moet er eerst iets klaarstaan, hier niet
export async function prepare(): Promise<void> {}

// Waar de app gegevens op het toestel bewaart (services/device.ts)
export const deviceStorage = (): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> => localStorage;

// Bewaart een bestand. Op de iPhone opent het deelvenster, met daarin "Bewaar in Bestanden".
// 'saved': de app moet zelf nog melden dat het gelukt is. 'cancelled': de gebruiker sloot het venster.
export async function saveFile(blob: Blob, name: string): Promise<'saved' | 'done' | 'cancelled'> {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        return 'cancelled';
      }
      throw error;
    }
    return 'done';
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  return 'done';
}
