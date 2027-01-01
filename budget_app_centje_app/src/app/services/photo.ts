// De profielfoto: verkleinen op het toestel, en omzetten tussen een bestand en tekst (data-URL)

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(url: string): Blob {
  const [head, content] = url.split(',');
  return new Blob([Uint8Array.from(atob(content), (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) });
}

// Vierkant bijgesneden en verkleind tot 240 x 240, zo neemt ze bijna geen plaats in.
// Het is een nieuwe tekening: gegevens in het originele bestand, zoals de plaats waar de foto genomen is, gaan niet mee.
export async function shrinkPhoto(file: File): Promise<string> {
  const image = new Image();
  image.src = await blobToDataUrl(file);
  await image.decode();
  const size = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 240;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 240, 240);
  context.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2, size, size, 0, 0, 240, 240);
  return canvas.toDataURL('image/jpeg', 0.82);
}
