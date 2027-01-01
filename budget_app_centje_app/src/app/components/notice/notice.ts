import { Component, inject } from '@angular/core';
import { Modal } from '../../directives/modal';
import { Notices } from '../../services/notices';

// De melding in het midden van het scherm. Ze sluit enkel met een knop: met gegevens staat er een lijst, anders een zin.
@Component({
  selector: 'app-notice',
  imports: [Modal],
  template: `
    <dialog class="venster bericht" aria-labelledby="notice-title" aria-describedby="notice-text" [appModal]="notices.current() !== null" [mustAnswer]="true" (closed)="notices.close()">
      @if (notices.current(); as notice) {
        @if (notice.text) {
          <span class="berichtlogo"><i class="fa-solid" [class]="'fa-' + notice.icon"></i></span>
          <h2 id="notice-title" tabindex="-1">{{ notice.title }}</h2>
          <p class="berichttekst" id="notice-text">{{ notice.text }}</p>
        } @else {
          <div class="venster-kop"><span class="vak in"><i class="fa-solid" [class]="'fa-' + notice.icon"></i></span><div class="tekst"><h2 id="notice-title" tabindex="-1">{{ notice.title }}</h2></div></div>
          <dl class="gegevens" id="notice-text">@for (row of notice.rows; track row[0]) { <div><dt>{{ row[0] }}</dt><dd>{{ row[1] }}</dd></div> }</dl>
        }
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
