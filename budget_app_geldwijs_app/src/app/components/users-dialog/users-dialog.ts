import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Modal } from '../../directives/modal';
import { ScrollHint } from '../../directives/scroll-hint';
import { ListedUser, RoleCode } from '../../models/user';
import { messageOf } from '../../services/api';
import { APP_NAME } from '../../services/brand';
import { Dialogs } from '../../services/dialogs';
import { Notices } from '../../services/notices';
import { isEmail } from '../../services/rules';
import { copyText, shareText } from '../../services/share';
import { Users } from '../../services/users';
import { Field } from '../field/field';

type Step = 'list' | 'add' | 'code' | 'user' | 'rescue' | 'invited';
const DAY = 24 * 60 * 60 * 1000;
const ROLES: { code: RoleCode; name: string; text: string; icon: string }[] = [
  { code: 'user', name: 'User', text: 'Beheert enkel de eigen gegevens', icon: 'user' },
  { code: 'superadmin', name: 'Superadmin', text: 'Beheert ook de gebruikers', icon: 'user-shield' },
];

// De gebruikers, enkel voor een superadmin: wie heeft er een account, wie is er uitgenodigd, en iemand toevoegen.
// Bedragen van iemand anders staan hier nergens, want de API geeft die nooit door.
@Component({
  selector: 'app-users-dialog',
  imports: [Field, Modal, NgTemplateOutlet, ScrollHint],
  template: `
    <dialog class="venster blad" aria-labelledby="users-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid" [class]="'fa-' + head().icon"></i></span><div class="tekst"><h2 id="users-title" tabindex="-1">{{ head().title }}</h2><small role="status" [class.mis]="error()">{{ error() || head().text }}</small></div>@if (canGoBack()) { <button type="button" class="rond" aria-label="Terug" (click)="step.set('list')"><i class="fa-solid fa-arrow-left"></i></button> }<button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button></div>
      @switch (step()) {
        @case ('list') {
          <div class="vastkop"><div class="donker vastsom"><span><b>Met een account</b><small>{{ open() }}</small></span><strong>{{ users.active().length }}</strong></div></div>
          <div class="blad-lijst vastlijst" appScrollHint>
            @for (user of users.list(); track user.email) {
              <button type="button" class="regel" (click)="show(user)">
                <span class="vak"><i class="fa-solid" [class]="'fa-' + iconOf(user)"></i></span>
                <span><b>{{ user.name ?? 'Uitgenodigd' }}</b><small>{{ user.email }}</small></span>
                <span class="rolpil">{{ user.id ? nameOf(user.roleCode) : daysLeft(user) }}</span>
              </button>
            }
          </div>
          <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop framboos" (click)="add()"><i class="fa-solid fa-plus"></i>Gebruiker toevoegen</button></div></div>
        }
        @case ('add') {
          <form class="stapvorm" novalidate (submit)="invite($event)" (input)="error.set('')">
            <div class="stapvelden"><label appField icon="envelope" label="E-mailadres" type="email" [(value)]="email"></label></div>
            <div class="rolkeuze" role="radiogroup" aria-label="Rol"><ng-container [ngTemplateOutlet]="roles" /></div>
            <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="step.set('list')">Terug</button></div><div class="col"><button type="submit" class="knop framboos" [disabled]="busy()">Code maken</button></div></div>
          </form>
        }
        @case ('code') {
          <div class="donker codevak"><small>Geef deze code door</small><strong [class.lang]="given()?.rescue">{{ code() }}</strong><small>De code staat hier maar 1 keer</small></div>
          <div class="codetegels"><div class="detailtegel"><i class="fa-solid fa-clock"></i><b>{{ given()?.rescue ? '1 uur' : '7 dagen' }}</b><small>Geldig</small></div>@if (given()?.rescue) { <div class="detailtegel"><i class="fa-solid fa-key"></i><b>1 keer</b><small>Te gebruiken</small></div> } @else { <div class="detailtegel"><i class="fa-solid" [class]="given()?.role === 'superadmin' ? 'fa-user-shield' : 'fa-user'"></i><b>{{ nameOf(given()?.role) }}</b><small>Rol</small></div> }</div>
          <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="copy()">Kopieer</button></div><div class="col"><button type="button" class="knop framboos" (click)="share()">Deel de code</button></div></div>
        }
        @case ('user') {
          <div class="rolkeuze" role="radiogroup" aria-label="Rol">
            <ng-container [ngTemplateOutlet]="roles" />
            @if (users.isMe(user()!)) {
              <div class="keuzerij"><span class="vak"><i class="fa-solid fa-eye-slash"></i></span><span><b>Bedragen blijven privé</b><small>Je ziet die van anderen niet</small></span></div>
            } @else {
              <button type="button" class="keuzerij" (click)="startRescue()"><span class="vak"><i class="fa-solid fa-life-ring"></i></span><span><b>Toegang herstellen</b><small>Wachtwoord en herstelcode kwijt</small></span><i class="fa-solid fa-chevron-right"></i></button>
            }
          </div>
          <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="remove()"><i class="fa-solid fa-trash-can"></i>Verwijderen</button></div><div class="col"><button type="button" class="knop framboos" [disabled]="busy() || chosen() === user()?.roleCode" (click)="saveRole()"><i class="fa-solid fa-check"></i>Bewaren</button></div></div>
        }
        @case ('rescue') {
          <form class="stapvorm" novalidate (submit)="rescue($event)" (input)="error.set('')">
            <div class="stapvelden"><label appField icon="key" label="Je eigen wachtwoord" type="password" autocomplete="current-password" [max]="72" [(value)]="password"></label></div>
            <div class="stapbeeld"><p>Je krijgt een nieuwe herstelcode voor {{ user()!.name }}. Die werkt maar 1 uur. Alle bedragen blijven bewaard.</p></div>
            <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="show(user()!)">Terug</button></div><div class="col"><button type="submit" class="knop framboos" [disabled]="busy()">Code maken</button></div></div>
          </form>
        }
        @case ('invited') {
          <div class="donker codevak"><small>Uitgenodigd als {{ nameOf(user()?.roleCode) }}</small><strong class="tekst">{{ daysLeft(user()!) }}</strong><small>Is de code kwijt of vervallen, maak dan een nieuwe</small></div>
          <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" [disabled]="busy()" (click)="withdraw()">Intrekken</button></div><div class="col"><button type="button" class="knop framboos" [disabled]="busy()" (click)="newCode(user()!.email, user()!.roleCode)">Nieuwe code</button></div></div>
        }
      }
      <ng-template #roles>
        @for (role of ROLES; track role.code) {
          <button type="button" class="keuzerij" role="radio" [attr.aria-checked]="role.code === chosen()" (click)="choose(role.code)"><span class="vak"><i class="fa-solid" [class]="'fa-' + role.icon"></i></span><span><b>{{ role.name }}</b><small>{{ role.text }}</small></span><span class="vink"><i class="fa-solid fa-check"></i></span></button>
        }
      </ng-template>
    </dialog>
  `,
})
export class UsersDialog {
  protected readonly dialogs = inject(Dialogs);
  private readonly notices = inject(Notices);
  protected readonly users = inject(Users);
  protected readonly ROLES = ROLES;

  protected readonly isOpen = computed(() => this.dialogs.open() === 'users');
  protected readonly step = signal<Step>('list');
  protected readonly user = signal<ListedUser | null>(null);
  protected readonly chosen = signal<RoleCode>('user');
  protected readonly email = signal('');
  protected readonly password = signal('');
  // De code die nu in beeld staat: van een uitnodiging (8 cijfers), of om iemand te redden (een herstelcode)
  protected readonly given = signal<{ email: string; code: string; rescue: boolean; role?: RoleCode } | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  // De code in 2 groepjes van 4, dat leest makkelijker
  protected readonly code = computed(() => this.given()?.code.replace(/^(\d{4})(\d{4})$/, '$1 $2') ?? '');
  // Overal waar onderaan geen knop Terug staat
  protected readonly canGoBack = computed(() => ['code', 'user', 'invited'].includes(this.step()));
  protected readonly open = computed(() => {
    const count = this.users.invited().length;
    return count ? `${count} ${count === 1 ? 'uitnodiging staat' : 'uitnodigingen staan'} open` : 'Geen uitnodigingen open';
  });
  protected readonly head = computed(() => {
    const user = this.user();
    switch (this.step()) {
      case 'add': return { icon: 'user-plus', title: 'Gebruiker toevoegen', text: 'Je krijgt een code om door te geven' };
      case 'code': return { icon: this.given()?.rescue ? 'life-ring' : 'user-plus', title: `Code voor ${this.given()?.rescue ? user!.name : this.given()?.email.split('@')[0]}`, text: this.given()?.email };
      case 'rescue': return { icon: 'life-ring', title: 'Toegang herstellen', text: user!.email };
      case 'user': return { icon: this.iconOf(user!), title: user!.name, text: user!.email };
      case 'invited': return { icon: 'envelope', title: 'Uitgenodigd', text: user!.email };
      default: return { icon: 'users', title: 'Gebruikers', text: 'Tik op een gebruiker voor meer' };
    }
  });

  constructor() {
    // Bij het openen altijd de nieuwste lijst. Bij het sluiten verdwijnt een getoonde code.
    effect(() => {
      const isOpen = this.isOpen();
      untracked(() => {
        this.step.set('list');
        this.given.set(null);
        this.password.set('');
        this.error.set('');
        // Terug uit een andere pop-up: dan staat die gebruiker er weer
        const back = this.users.selected();
        if (isOpen && back) {
          this.users.selected.set(null);
          this.show(back);
        }
        if (isOpen) this.run(() => this.users.load());
      });
    });
  }

  protected iconOf(user: ListedUser) {
    return !user.id ? 'envelope' : user.roleCode === 'superadmin' ? 'user-shield' : 'user';
  }

  protected nameOf(code: RoleCode | undefined) {
    return ROLES.find((role) => role.code === code)?.name;
  }

  protected daysLeft(user: ListedUser) {
    const days = Math.ceil((Date.parse(user.expiresAt ?? '') - Date.now()) / DAY);
    return days > 0 ? `Nog ${days} ${days === 1 ? 'dag' : 'dagen'}` : 'Vervallen';
  }

  protected show(user: ListedUser) {
    this.error.set('');
    this.user.set(user);
    this.chosen.set(user.roleCode);
    this.step.set(user.id ? 'user' : 'invited');
  }

  protected add() {
    this.error.set('');
    this.email.set('');
    this.chosen.set('user');
    this.step.set('add');
  }

  // ---------- uitnodigen ----------
  protected invite(event: Event) {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    const email = this.email().trim().toLowerCase();
    if (!isEmail(email)) return this.error.set('Vul een geldig e-mailadres in');
    this.newCode(email, this.chosen());
  }

  protected newCode(email: string, role: RoleCode) {
    this.run(async () => {
      const { code } = await this.users.invite(email, role);
      this.given.set({ email, code, role, rescue: false });
      this.step.set('code');
    });
  }

  protected withdraw() {
    const { email } = this.user()!;
    this.ask('Uitnodiging intrekken?', ['De code werkt dan niet meer voor', email], 'Intrekken', async () => {
      await this.users.withdraw(email);
      this.tell('Uitnodiging ingetrokken', [email, 'kan geen account meer maken.']);
    });
  }

  protected async copy() {
    this.error.set(await copyText(this.code()) ? 'Gekopieerd' : 'Kopieren lukt niet, schrijf de code over');
  }

  // De tekst die de gebruiker krijgt
  private readonly message = computed(() => {
    const given = this.given();
    const end = `E-mailadres: ${given?.email}\n${given?.rescue ? 'Herstelcode' : 'Code'}: ${this.code()} (${given?.rescue ? '1 uur' : '7 dagen'} geldig)`;
    return given?.rescue
      ? `Kies een nieuw wachtwoord in ${APP_NAME}: ${location.origin}\nTik op Aanmelden en daarna op Vergeten?\n${end}`
      : `Maak je account in ${APP_NAME}: ${location.origin}\n${end}`;
  });

  // Het deelvenster van het toestel, met alle apps erin. Waar dat niet bestaat, kopieren we de tekst.
  protected async share() {
    this.error.set('');
    if (await shareText(this.message()) !== 'unavailable') return;
    this.error.set(await copyText(this.message()) ? 'Gekopieerd, plak het in je bericht' : 'Delen lukt niet, schrijf de code over');
  }

  // ---------- toegang herstellen ----------
  protected startRescue() {
    this.error.set('');
    this.password.set('');
    this.step.set('rescue');
  }

  protected rescue(event: Event) {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    if (!this.password()) return this.error.set('Vul je eigen wachtwoord in');
    const user = this.user()!;
    this.run(async () => {
      const { code } = await this.users.rescue(user, this.password());
      this.password.set('');
      this.given.set({ email: user.email, code, rescue: true });
      this.step.set('code');
    });
  }

  // ---------- rol en verwijderen ----------
  protected choose(role: RoleCode) {
    this.error.set('');
    this.chosen.set(role);
  }

  protected saveRole() {
    const user = this.user()!;
    const [before, after] = [user.roleCode, this.chosen()];
    if (this.users.isMe(user)) return this.giveUpRole(user);
    this.run(async () => {
      await this.users.setRole(user, after);
      this.tell('Rol gewijzigd', [`${user.name} is nu ${this.nameOf(after)}.`], async () => {
        await this.users.setRole(user, before);
        this.tell('Ongedaan gemaakt', [`${user.name} is weer ${this.nameOf(before)}.`]);
      });
    });
  }

  // Neemt een superadmin zijn eigen rol weg, dan kan hij dat niet zelf ongedaan maken
  private giveUpRole(user: ListedUser) {
    if (this.users.isOnlySuperadmin()) return this.error.set('Er moet minstens 1 superadmin blijven');
    this.ask('Ben je zeker?', ['Je kan daarna geen gebruikers', 'meer beheren.'], 'Ja, wijzigen', async () => {
      await this.users.setRole(user, 'user');
      this.notices.success('Rol gewijzigd', { lines: ['Je bent nu User.'] });
    });
  }

  protected remove() {
    const user = this.user()!;
    this.users.selected.set(user);
    this.dialogs.open.set('delete');
  }

  // ---------- meldingen ----------
  // Eerst vragen. Bij Annuleren staat de gebruiker er weer.
  private ask(title: string, lines: string[], label: string, action: () => Promise<void>) {
    this.users.selected.set(this.user());
    this.dialogs.close();
    this.notices.ask(title, { lines }, label, () => this.carryOut(action), () => this.dialogs.open.set('users'));
  }

  private async carryOut(action: () => Promise<void>) {
    this.users.selected.set(null);
    try {
      await action();
    } catch (error) {
      this.dialogs.park('users');
      this.notices.error('Dat is niet gelukt', { lines: [messageOf(error)] });
    }
  }

  // Zeggen wat er gewijzigd is. Daarna komt de lijst terug.
  private tell(title: string, lines: string[], undo?: () => Promise<void>) {
    this.dialogs.park('users');
    this.notices.success(title, { lines }, undo && (() => this.carryOut(undo)));
  }

  private async run(action: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }
}
