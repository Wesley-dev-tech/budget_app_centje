import { Service, computed, inject, signal } from '@angular/core';
import { Invitation, ListedUser, RoleCode } from '../models/user';
import { Account } from './account';
import { api, sendJson } from './api';

// Het beheer van de gebruikers, enkel voor een superadmin. De API kijkt dat bij elke vraag opnieuw na.
// Deze lijst staat nooit op het toestel: ze komt telkens van de server.
@Service()
export class Users {
  private account = inject(Account);
  list = signal<ListedUser[]>([]);
  active = computed(() => this.list().filter((user) => user.id));
  invited = computed(() => this.list().filter((user) => !user.id));
  isOnlySuperadmin = computed(() => this.account.isSuperadmin() && this.active().filter((user) => user.roleCode === 'superadmin').length === 1);
  // Verdwijnt deze superadmin, dan blijft er niemand over om de andere gebruikers te beheren
  isLastSuperadmin = computed(() => this.isOnlySuperadmin() && this.active().length > 1);

  // De gebruiker met dit id, zoals het in het adres staat
  find(id: string) {
    return this.active().find((user) => user.id === id) ?? null;
  }

  isMe(user: ListedUser) {
    return !!user.id && user.email === this.account.current()?.email;
  }

  async load() {
    this.list.set(await api<ListedUser[]>('/users'));
  }

  // Geeft een code die maar 1 keer te zien is. Nog eens uitnodigen geeft een nieuwe code.
  async invite(email: string, roleCode: RoleCode): Promise<Invitation> {
    const invitation = await sendJson<Invitation>('POST', '/users/invitations', { email: email, roleCode: roleCode });
    await this.load();
    return invitation;
  }

  async withdraw(email: string) {
    await sendJson('DELETE', '/users/invitations', { email: email });
    await this.load();
  }

  async setRole(user: ListedUser, roleCode: RoleCode) {
    await sendJson('PUT', `/users/${user.id}/role`, { roleCode: roleCode });
    if (this.isMe(user)) {
      this.account.update({ role: roleCode });
    }
    if (this.account.isSuperadmin()) {
      await this.load();
    }
  }

  // Een nieuwe herstelcode voor wie alles kwijt is
  rescue(user: ListedUser, password: string) {
    return sendJson<{ code: string; expiresAt: string }>('POST', `/users/${user.id}/recovery`, { password: password });
  }

  async remove(user: ListedUser, confirmKey: string) {
    await sendJson('DELETE', `/users/${user.id}`, { confirmKey: confirmKey });
    await this.load();
  }
}
