// A light check that stops the worst words being posted in bios, prompts and messages.
// It is a first line of defence only: reports and blocks do the real work.
const BLOCKED = [
  'nigger', 'nigga', 'faggot', 'kike', 'chink', 'spic', 'retard', 'tranny', 'cunt', 'rape',
  'kill yourself', 'kys', 'nazi', 'paedo', 'pedo', 'child porn',
];

export function isClean(text: string | null | undefined): boolean {
  if (!text) return true;
  const t = text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ');
  return !BLOCKED.some((w) => new RegExp(`(^| )${w}( |$)`).test(t));
}

export const NOT_ALLOWED_MESSAGE = 'That includes words that are not allowed on Highkey. Please change it and try again.';
