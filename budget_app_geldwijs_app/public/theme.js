// Zet het thema op <html> voor het eerste beeld, zo zie je bij het openen nooit even de verkeerde kleuren.
// Daarna houdt services/theme.ts het bij.
try {
  // Na het afmelden staat enkel het laatst gekozen thema nog op het toestel
  const account = JSON.parse(localStorage.getItem('geldwijs-account') ?? localStorage.getItem('geldwijs-theme'));
  document.documentElement.dataset.theme = account?.theme === 'olive' ? 'olive' : 'pink';
  document.documentElement.dataset.bsTheme = account?.isDark === true ? 'dark' : 'light';
} catch {
  // Zonder bewaard account blijft het roze in licht
}
