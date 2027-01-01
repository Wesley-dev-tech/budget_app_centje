import { Category } from './category';

export type FrequencyCode = 'week' | 'month';

// De herhaling van een vaste verrichting. De datum van de verrichting is de eerste keer.
export interface Recurrence {
  frequencyCode: FrequencyCode;
  dayOfMonth: number | null;   // enkel bij elke maand. Dag 31 wordt in een kortere maand de laatste dag.
  endDate: string | null;      // de laatste dag van de reeks, null = loopt door
}

// Een verrichting zoals de API ze bewaart. Bedragen staan in hele centen, datums als JJJJ-MM-DD.
export interface Transaction {
  id: string;
  categoryId: string;
  amountCents: number;
  description: string;
  date: string;
  recurrence: Recurrence | null;
  createdAt: string;
}

// Een verrichting op 1 bepaalde dag. Een vaste verrichting komt zo meerdere keren voor:
// date is dan deze keer, start de eerste keer.
export interface Occurrence extends Transaction {
  start: string;
  category: Category;
}
