// Sets the theme before the first paint, so that a dark page does not flash white.
// src/app/uiStore.ts writes this entry and keeps the class up to date afterwards.
try {
  const theme = JSON.parse(localStorage.getItem('dashboard-kit:ui'))?.state?.theme ?? 'system'
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
} catch {
  // storage is blocked or damaged: the light theme is fine
}
