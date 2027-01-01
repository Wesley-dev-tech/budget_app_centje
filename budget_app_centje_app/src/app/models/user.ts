// Het profiel van de gebruiker, zoals GET /me het teruggeeft
export interface User {
  id: string;
  email: string;
  name: string | null;
  avatarVersion: string | null;   // verandert bij elke nieuwe foto, null = geen foto
}
