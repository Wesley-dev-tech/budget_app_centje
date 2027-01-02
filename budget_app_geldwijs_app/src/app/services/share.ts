// Een code kopieren of doorsturen

// Lukt het klembord niet, bv. in een ingesloten pagina, dan op de oude manier
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.style.cssText = 'position:fixed;opacity:0';
    (document.querySelector('dialog[open]') ?? document.body).append(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  }
}

// Opent het deelvenster van het toestel. Dat bestaat niet overal, bv. niet in elke browser op een computer.
export async function shareText(text: string): Promise<'shared' | 'cancelled' | 'unavailable'> {
  if (!navigator.share) {
    return 'unavailable';
  }
  try {
    await navigator.share({ text: text });
    return 'shared';
  } catch (error) {
    return (error as Error).name === 'AbortError' ? 'cancelled' : 'unavailable';
  }
}
