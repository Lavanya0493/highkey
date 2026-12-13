import type { EventRow, Profile } from './supabase';

// Opening lines that are friendly, not cheesy. Built from the other person's own profile,
// so they read like a real first message rather than a pick-up line.
const GENERAL = [
  "Hi! What's the best thing you've done in Melbourne lately?",
  'Okay, important question: best parma in Melbourne?',
  "Hey! What's your go-to order at a pub trivia night?",
  'Hi! Coffee person or tea person? This decides everything.',
  "What's a small thing that made your week better?",
];

export function openers(p: Profile, sharedEvents: EventRow[]): string[] {
  const out: string[] = [];
  if (sharedEvents[0]) out.push(`Looks like we're both going to ${sharedEvents[0].title}! Have you been to one before?`);
  const prompt = p.prompts.find((x) => x.a.trim());
  if (prompt) out.push(`"${prompt.q.replace(/\.\.\.$/, '')} ${prompt.a.trim()}" I need to hear more about this.`);
  if (p.interests[0]) out.push(`You're into ${p.interests[0].toLowerCase()}? Okay, what got you started?`);
  if (p.uni) out.push(`Another ${p.uni} person! What are you studying?`);
  for (const g of GENERAL) { if (out.length >= 4) break; out.push(g); }
  return out.slice(0, 4);
}

export const REPORT_REASONS = ['Fake profile or scam', 'Rude or harassing', 'Inappropriate photos', 'Seems under 18', 'Something else'];
