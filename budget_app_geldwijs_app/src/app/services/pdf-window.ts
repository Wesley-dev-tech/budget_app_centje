import { Service, signal } from '@angular/core';

// Het venster Bewaren als pdf. De knop in de kop opent het boven elke pagina, daarom staat dit in een service.
@Service()
export class PdfWindow {
  isOpen = signal(false);

  open() {
    this.isOpen.set(true);
  }

  close() {
    this.isOpen.set(false);
  }
}
