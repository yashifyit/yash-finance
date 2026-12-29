export const hindi = document.documentElement.lang === 'hi';
export function label(english: string, translation: string) {
  return hindi ? translation : english;
}
