// De thema's van de database (themes)
export type ThemeCode = 'pink' | 'olive';

// Het profiel van de gebruiker, zoals GET /me het teruggeeft
export interface User {
  id: string;
  email: string;
  name: string | null;
  themeCode: ThemeCode;
  isDark: boolean;
  avatarVersion: string | null;   // verandert bij elke nieuwe foto, null = geen foto
}
