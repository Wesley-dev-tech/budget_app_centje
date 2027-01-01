import { Component, effect, inject } from '@angular/core';
import { Modal } from '../../directives/modal';
import { Notices } from '../../services/notices';

// De melding in het midden van het scherm. Ze verdwijnt vanzelf, een fout of een vraag blijft staan.
@Component({
  selector: 'app-notice',
  imports: [Modal],
  template: `
    <dialog class="venster bericht" aria-labelledby="notice-title" aria-describedby="notice-text" [appModal]="notices.current() !== null" (closed)="notices.close()">
      @if (notices.current(); as notice) {
        <span class="berichtlogo"><i class="fa-solid" [class]="'fa-' + notice.icon"></i></span>
        <h2 id="notice-title" tabindex="-1">{{ notice.title }}</h2>
        <div class="bericht-midden" id="notice-text">
          @if (notice.text) { <p>{{ notice.text }}</p> } @else {
            <dl class="gegevens">@for (row of notice.rows; track row[0]) { <div><dt>{{ row[0] }}</dt><dd>{{ row[1] }}</dd></div> }</dl>
          }
        </div>
        <div class="row g-2 venster-voet">
          @if (notice.cancel; as cancel) { <div class="col"><button type="button" class="knop licht" (click)="choose(cancel.run)">{{ cancel.label }}</button></div> }
          <div class="col"><button type="button" class="knop framboos" (click)="choose(notice.confirm.run)">{{ notice.confirm.label }}</button></div>
        </div>
      }
    </dialog>
  `,
})
export class NoticeDialog {
  protected readonly notices = inject(Notices);

  constructor() {
    effect((onCleanup) => {
      const seconds = this.notices.current()?.seconds;
      if (!seconds) return;
      const timer = setTimeout(() => this.notices.close(), seconds * 1000);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected choose(run: () => void) {
    this.notices.close();
    run();
  }
}
