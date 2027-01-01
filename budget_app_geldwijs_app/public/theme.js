// Zet het thema op <html> voor het eerste beeld, zo zie je bij het openen nooit even de verkeerde kleuren.
// Daarna houdt services/theme.ts het bij.
try {
  const account = JSON.parse(localStorage.getItem('geldwijs-account'));
  document.documentElement.dataset.theme = account?.theme === 'olive' ? 'olive' : 'pink';
  document.documentElement.dataset.bsTheme = account?.isDark === true ? 'dark' : 'light';
} catch {
  // Zonder bewaard account blijft het roze in licht
}
