import { FieldTree, SchemaPath, validate } from '@angular/forms/signals';
import { isEmail, passwordProblem } from './rules';

// De regels die in meer dan 1 formulier voorkomen. Het zijn dezelfde als in de API (rules.js).

// De melding van het eerste veld dat niet in orde is, of '' als alles klopt
export function firstError(form: FieldTree<unknown>): string {
  return form().errorSummary()[0]?.message ?? '';
}

// Verplicht, en enkel spaties telt niet als ingevuld
export function filled(field: SchemaPath<string>, message: string) {
  validate(field, ({ value }) => (value().trim() === '' ? { kind: 'filled', message: message } : null));
}

export function emailAddress(field: SchemaPath<string>) {
  validate(field, ({ value }) => (isEmail(value().trim()) ? null : { kind: 'email', message: 'Vul een geldig e-mailadres in' }));
}

// Een nieuw wachtwoord: de melding zegt wat er nog ontbreekt
export function newPassword(field: SchemaPath<string>) {
  validate(field, ({ value }) => {
    const problem = passwordProblem(value());
    return problem ? { kind: 'password', message: problem } : null;
  });
}
