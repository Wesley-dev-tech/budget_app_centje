import { Service, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ListedUser, RoleCode } from '../models/user';
import { messageOf } from './api';
import { Notices } from './notices';
import { Users } from './users';

const DAY = 24 * 60 * 60 * 1000;

// De rollen, met hoe ze in de app heten
export const ROLES: { code: RoleCode; name: string; text: string; icon: string }[] = [
  { code: 'user', name: 'User', text: 'Beheert enkel de eigen gegevens', icon: 'user' },
  { code: 'superadmin', name: 'Superadmin', text: 'Beheert ook de gebruikers', icon: 'user-shield' }
];

export function roleName(code: RoleCode): string {
  return ROLES.find((role) => role.code === code)!.name;
}

export function userIcon(user: ListedUser): string {
  if (user.id === null) {
    return 'envelope';
  }
  return user.roleCode === 'superadmin' ? 'user-shield' : 'user';
}

// Hoelang de code van een uitnodiging nog werkt
export function daysLeft(user: ListedUser): string {
  const days = Math.ceil((Date.parse(user.expiresAt ?? '') - Date.now()) / DAY);
  return days > 0 ? `Nog ${days} ${days === 1 ? 'dag' : 'dagen'}` : 'Vervallen';
}

// Een code om door te geven: van een uitnodiging (8 cijfers), of om iemand te redden (een herstelcode)
export interface GivenCode {
  name: string;
  email: string;
  code: string;
  role: RoleCode | null;   // null: een herstelcode
}

// Waar het venster Gebruikers mee bezig is. De stappen zijn aparte componenten met elk een eigen route,
// de kop van het venster (users-dialog.ts) toont hun melding.
@Service()
export class UserAdmin {
  private router = inject(Router);
  private notices = inject(Notices);
  private users = inject(Users);

  errorMessage = signal('');
  sending = signal(false);                        // true zolang we op de server wachten
  given = signal<GivenCode | null>(null);         // de code die nu 1 keer te zien is
  private invitedEmail = signal('');              // de uitnodiging die open staat: die heeft geen id
  invitation = computed(() => this.users.invited().find((user) => user.email === this.invitedEmail()) ?? null);

  private hidden = signal(false);                 // true: er is bevestigd en de wijziging loopt nog
  // Onder een melding is het venster even weg
  isOpen = computed(() => this.notices.current() === null && !this.hidden());

  // Het venster opent of sluit: een code of een melding blijft nooit staan
  clear() {
    this.errorMessage.set('');
    this.given.set(null);
    this.invitedEmail.set('');
  }

  openList() {
    return this.router.navigate(['/instellingen/gebruikers']);
  }

  openInvitation(user: ListedUser) {
    this.invitedEmail.set(user.email);
    return this.router.navigate(['/instellingen/gebruikers/uitnodiging']);
  }

  showCode(given: GivenCode) {
    this.given.set(given);
    return this.router.navigate(['/instellingen/gebruikers/code']);
  }

  // Uitnodigen geeft een code die maar 1 keer te zien is. Nog eens uitnodigen geeft een nieuwe code.
  invite(email: string, role: RoleCode) {
    return this.run(async () => {
      const { code } = await this.users.invite(email, role);
      await this.showCode({ name: email.split('@')[0], email: email, code: code, role: role });
    });
  }

  // Een vraag aan de server, met de fout in de kop van het venster
  async run(action: () => Promise<unknown>) {
    if (this.sending()) {
      return;
    }
    this.sending.set(true);
    this.errorMessage.set('');
    try {
      await action();
    } catch (error) {
      this.errorMessage.set(messageOf(error));
    }
    this.sending.set(false);
  }

  // Eerst vragen of je zeker bent. Bij Annuleren staat het venster er weer zoals het was.
  ask(title: string, lines: string[], label: string, action: () => Promise<void>) {
    this.notices.ask(title, { lines: lines }, label, () => this.carryOut(action));
  }

  // Zeggen wat er gewijzigd is. Daarna staat de lijst er.
  async tell(title: string, lines: string[], undo?: () => Promise<void>) {
    this.notices.success(title, { lines: lines }, undo && (() => this.carryOut(undo)));
    await this.openList();
  }

  private async carryOut(action: () => Promise<void>) {
    this.hidden.set(true);
    try {
      await action();
    } catch (error) {
      this.notices.error('Dat is niet gelukt', { lines: [messageOf(error)] });
      await this.openList();
    }
    this.hidden.set(false);
  }
}
