// Inkomsten of uitgaven. De soort hoort bij de categorie, een verrichting heeft er zelf geen.
export type TypeCode = 'income' | 'expense';

// Zoals de API ze bewaart (PUT /categories/:id)
export interface CategoryInput {
  typeCode: TypeCode;
  name: string;
  icon: string;
  archived: boolean;   // verwijderd, maar oude verrichtingen gebruiken ze nog
}

export interface Category extends CategoryInput {
  id: string;
  isStandard: boolean;   // voor iedereen dezelfde, niet te wijzigen
  isSavings: boolean;    // telt mee in de tegel Gespaard
}
