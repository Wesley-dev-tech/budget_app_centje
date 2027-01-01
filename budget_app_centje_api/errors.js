// Een fout die de client mag zien: met een status en een Nederlandse melding.
// Gooi ze overal in de API (throw new HttpError(404, '...')), server.js maakt er het antwoord van.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = true;
  }
}

// Gooit een 400 als een check-functie uit rules.js een melding teruggaf
export function assertValid(message) {
  if (message) {
    throw new HttpError(400, message);
  }
}
