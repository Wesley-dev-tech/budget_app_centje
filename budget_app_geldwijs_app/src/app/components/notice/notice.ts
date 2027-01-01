import { Component, inject } from '@angular/core';
import { Modal } from '../../directives/modal';
import { Notices } from '../../services/notices';

// De melding in het midden van het scherm. Elke melding in de app ziet er zo uit: een icoon, een titel en de tekst, elke zin op een regel. Ze sluit enkel met een knop.
@Component({
  selector: 'app-notice',
  imports: [Modal],
  template: `
    <dialog class="venster bericht" aria-labelledby="notice-title" aria-describedby="notice-text" [appModal]="notices.current() !== null" [mustAnswer]="true" (closed)="notices.close()">
      @if (notices.current(); as notice) {
        <div class="berichtvak">
          <span class="berichtlogo"><i class="fa-solid" [class]="'fa-' + notice.icon"></i></span>
          <h2 id="notice-title" tabindex="-1">{{ notice.title }}</h2>
          <p id="notice-text">@if (notice.text.amount) { <b>{{ notice.text.amount }}</b> } @for (line of notice.text.lines; track $index) { <span>{{ line }}</span> }</p>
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

  protected choose(run: () => void) {
    this.notices.close();
    run();
  }
}
