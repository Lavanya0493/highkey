// Highkey look: soft and modern. Warm cream background, hot pink to orange gradient,
// electric purple accents, white cards with soft shadows. Plus Jakarta Sans type.
export const C = {
  bg: '#FFF7F1',
  card: '#FFFFFF',
  ink: '#1D1030',
  muted: '#6E6283',
  line: 'rgba(29,16,48,0.10)',
  placeholder: '#9A90AB',
  pink: '#FF3D7F',
  orange: '#FF7A2F',
  purple: '#6A3CFF',
  violet: '#C13CFF',
  butter: '#FFD23F',
  sage: '#3DDC97',
  sky: '#4CC9FF',
  lilac: '#C9B6FF',
  peach: '#FFB199',
  danger: '#B3261E',
  dangerSoft: '#FFE6E9',
  onAccent: '#FFFFFF',
  dock: '#1D1030',
};

export const GRAD = ['#FF3D7F', '#FF7A2F'] as const;
export const GRAD2 = ['#6A3CFF', '#C13CFF'] as const;
export const SCRIM = ['transparent', 'rgba(29,16,48,0.15)', 'rgba(29,16,48,0.8)'] as const;

export const CATEGORY_COLOR: Record<string, string> = {
  Social: C.peach, Outdoors: C.sage, Drinks: C.butter, Food: C.lilac, University: C.sky, Creative: C.peach,
  Music: C.lilac, Comedy: C.butter, Trivia: C.sky, Sport: C.sage, Arts: C.peach,
  Festival: C.butter, Footy: C.sage, Culture: C.lilac, Markets: C.peach,
};
export const EVENT_KINDS = ['Trivia', 'Music', 'Comedy', 'Drinks', 'Food', 'Social', 'Outdoors', 'Creative', 'Sport', 'Footy', 'Festival', 'Markets', 'Culture', 'University'];

export const CARD_SHADOW = {
  shadowColor: '#6A3CFF', shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 4,
} as const;

const AVATAR_COLORS = ['#f4a7b9', '#9ec5e8', '#c5b3ea', '#f2c77a', '#9fd3ad', '#f6b49c'];
export function colourFor(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 97;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

// Where people live (suburb centre points are used to show how far an event is)
export const SUBURBS: Record<string, [number, number]> = {
  Reservoir: [-37.7156, 145.007],
  Preston: [-37.74, 145.0],
  Brunswick: [-37.7667, 144.96],
  Carlton: [-37.8, 144.9667],
  'Melbourne CBD': [-37.8136, 144.9631],
  Richmond: [-37.8183, 144.9984],
  Footscray: [-37.8, 144.8995],
  Clayton: [-37.925, 145.12],
};
export const SUBURB_LIST = Object.keys(SUBURBS);

export const UNIS = [
  'University of Melbourne', 'Monash University', 'RMIT University',
  'La Trobe University', 'Victoria University', 'Swinburne University',
];
export const LOOKING = ['Something serious', 'Something casual', 'Friends first', 'Not sure yet'];
export const DRINKS = ['Yes', 'Sometimes', 'No'];
export const SMOKES = ['No', 'Sometimes', 'Yes'];
export const PROMPTS = [
  'A perfect Sunday is...', 'I am weirdly good at...', 'The way to win me over...',
  'My best first date idea...', 'I geek out about...', 'Two truths and a lie...',
  'Best parma (or parmi) in Melbourne is...', 'My footy team, and how much I care...',
  'My go-to beach or day trip from Melbourne...', 'The festival I never miss...',
  'My Christmas in Australia looks like...', 'Hot take about Melbourne coffee...',
];

export function distanceKm(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180;
  const dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r;
  const x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2;
  return 12742 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
