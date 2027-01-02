import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

// Een vast kader waarin je scrolt. Is er meer dan erin past, dan staat ernaast een dunne schuifbalk.
@Directive({
  selector: '[appScrollHint]',
  host: { class: 'rolt schuift', '(scroll)': 'update()' },
})
export class ScrollHint {
  private box: HTMLElement = inject(ElementRef).nativeElement;

  // Het venster of het kader rond de lijst: daar staat de schuifbalk in, ook als er nog een component tussen zit
  private get parent(): HTMLElement | null {
    return this.box.closest('.venster, .kader');
  }

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      let frame = 0;
      const later = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => this.update());
      };
      const size = new ResizeObserver(later);
      size.observe(this.box);
      const content = new MutationObserver(later);
      content.observe(this.box, { childList: true, subtree: true, characterData: true });
      this.update();
      const parent = this.parent;
      destroyRef.onDestroy(() => {
        parent?.classList.remove('rolvak');
        cancelAnimationFrame(frame);
        size.disconnect();
        content.disconnect();
      });
    });
  }

  update() {
    const box = this.box;
    const parent = this.parent;
    if (!parent) {
      return;
    }
    const height = box.clientHeight;
    const part = (height - (parent.classList.contains('kader') ? 22 : 0)) / box.scrollHeight;
    const more = box.scrollHeight - height > 4;
    parent.classList.toggle('rolvak', more);
    if (more) {
      parent.style.setProperty('--duim-hoog', height * part + 'px');
      parent.style.setProperty('--duim-top', box.offsetTop + Math.max(0, box.scrollTop) * part + 'px');
    }
  }
}
