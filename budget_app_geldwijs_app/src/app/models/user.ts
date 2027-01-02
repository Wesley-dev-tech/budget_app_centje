// De thema's van de database (themes)
export type ThemeCode = 'pink' | 'olive';

// De rollen van de database (roles). Een superadmin beheert ook de gebruikers.
export type RoleCode = 'user' | 'superadmin';

// Het profiel van de gebruiker, zoals GET /me het teruggeeft
export interface User {
  id: string;
  email: string;
  name: string | null;
  roleCode: RoleCode;
  themeCode: ThemeCode;
  isDark: boolean;
  avatarVersion: string | null;   // verandert bij elke nieuwe foto, null = geen foto
}

// Een regel uit de lijst van GET /users. Bij een uitnodiging zijn id en name null,
// en zegt expiresAt tot wanneer de code werkt.
export interface ListedUser {
  id: string | null;
  email: string;
  name: string | null;
  roleCode: RoleCode;             // bij een uitnodiging: de rol die hij krijgt
  expiresAt: string | null;
}

// Een nieuwe uitnodiging. De code komt maar 1 keer van de server.
export interface Invitation {
  email: string;
  code: string;
  expiresAt: string;
}
