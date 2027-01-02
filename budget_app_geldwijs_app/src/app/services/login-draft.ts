import { Service, signal } from '@angular/core';
import { readDevice, removeDevice, writeDevice } from './device';

const PENDING_TIME = 60 * 60 * 1000;   // zo lang onthouden we een half ingevuld account

// Halverwege een nieuw account: de app kan afgesloten zijn terwijl je de code opzocht, bv. in WhatsApp.
// Het wachtwoord staat hier nooit bij.
interface Pending {
  email: string;
  name: string;
  time: number;
}

// Wat je op een aanmeldscherm intypte en op het volgende nog nodig is.
// Het wachtwoord staat enkel in het geheugen, tot het account gemaakt is.
@Service()
export class LoginDraft {
  name = signal('');
  email = signal('');
  password = signal('');

  // Is er een account half ingevuld? Dan gaat het verder bij de code.
  resume(): boolean {
    const pending = readDevice<Pending | null>('pending', null);
    if (!pending || Date.now() - pending.time >= PENDING_TIME) {
      return false;
    }
    this.name.set(pending.name);
    this.email.set(pending.email);
    return true;
  }

  save(name: string, email: string, password: string) {
    this.name.set(name);
    this.email.set(email);
    this.password.set(password);
    const pending: Pending = { email: email, name: name, time: Date.now() };
    writeDevice('pending', pending);
  }

  // Het account is er, of je stopt ermee: de app onthoudt het half ingevulde account niet langer
  forgetPending() {
    this.password.set('');
    removeDevice('pending');
  }

  clear() {
    this.forgetPending();
    this.name.set('');
    this.email.set('');
  }
}
