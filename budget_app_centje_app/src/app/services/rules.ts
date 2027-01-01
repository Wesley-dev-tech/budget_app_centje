// Dezelfde regels als in de API (rules.js), enkel om meteen een melding te tonen. De API beslist.
export const MIN_PASSWORD = 8;
export const SHORT_PASSWORD = 'Je wachtwoord heeft minstens 8 tekens nodig';
export const isEmail = (text: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(text);
