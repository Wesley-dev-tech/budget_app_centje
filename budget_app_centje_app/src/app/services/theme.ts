import { DOCUMENT, Service, computed, effect, inject, signal } from '@angular/core';
import { ThemeCode } from '../models/user';
import { Account } from './account';

// De thema's, in de volgorde van de keuze. De kleuren van de app staan in tokens.css.
// paper: het palet van de pdf. Papier is altijd licht, ook als de app donker is.
export const THEMES = {
  pink: { name: 'Roze', paper: { wijn: '#4a1230', framboos: '#b5305f', roos: '#e38fae', blos: '#f7d9e3', lijn: '#f7d9e3', wit: '#ffffff' } },
  olive: { name: 'Olijf', paper: { wijn: '#283618', framboos: '#a95f1e', roos: '#e6bd8b', blos: '#fefae0', lijn: '#eee8c6', wit: '#ffffff' } },
} as const satisfies Record<ThemeCode, { name: string; paper: Record<string, string> }>;

// Het thema van de gebruiker, in licht of donker, op <html>
@Service()
export class Theme {
  private readonly account = inject(Account);
  private readonly root = inject(DOCUMENT).documentElement;
  // Terwijl je kiest, kleurt de app al mee. Pas met Bewaren hoort de keuze bij het account.
  readonly preview = signal<{ theme: ThemeCode; isDark: boolean } | null>(null);
  private readonly chosen = computed(() => this.preview() ?? this.account.current());
  readonly code = computed<ThemeCode>(() => this.chosen()?.theme ?? 'pink');
  readonly isDark = computed(() => this.chosen()?.isDark ?? false);
  readonly paper = computed(() => THEMES[this.code()].paper);

  // Volgt het account, ook na het afmelden: dan is het weer het gewone thema
  private readonly follow = effect(() => {
    this.root.dataset['theme'] = this.code();
    this.root.dataset['bsTheme'] = this.isDark() ? 'dark' : 'light';
  });
}
