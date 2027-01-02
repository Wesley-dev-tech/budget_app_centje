import { Component, computed, input } from '@angular/core';
import { Home } from '../../pages/home/home';
import { Month } from '../../pages/month/month';
import { Year } from '../../pages/year/year';
import { SettingsBoard } from '../settings-board/settings-board';

// Op een computer is een formulier een venster. De pagina waar je vandaan komt, blijft er onscherp achter staan.
@Component({
  selector: 'app-form-backdrop',
  imports: [Home, Month, SettingsBoard, Year],
  host: { style: 'display: contents', inert: '', 'aria-hidden': 'true' },
  template: `
    @switch (page()) {
      @case ('home') {
        <app-home />
      }
      @case ('jaar') {
        <app-year />
      }
      @case ('instellingen') {
        <app-settings-board class="scherm" />
      }
      @default {
        <app-month />
      }
    }
  `,
})
export class FormBackdrop {
  url = input.required<string>();   // het adres van die pagina
  page = computed(() => this.url().split(/[/?#]/)[1] ?? '');
}
