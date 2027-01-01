import { Category } from './category';
import { Transaction } from './transaction';

// 1 stap van een wijziging: wat er stond en wat er komt. null = bestond niet, of wordt verwijderd.
// In de omgekeerde richting uitvoeren is ongedaan maken.
export type Change =
  | { kind: 'category'; id: string; from: Category | null; to: Category | null }
  | { kind: 'transaction'; id: string; from: Transaction | null; to: Transaction | null };
