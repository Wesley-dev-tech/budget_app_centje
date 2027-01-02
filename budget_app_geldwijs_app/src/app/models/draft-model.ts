import { FrequencyCode } from './transaction';

// De velden van het formulier voor inkomsten en uitgaven, zoals je ze invult
export interface DraftModel {
  amount: string;                  // met een komma, bv. 12,50
  categoryId: string | null;       // null: nog niets gekozen
  date: string;
  description: string;
  rhythm: FrequencyCode | null;    // null: komt niet terug
}
