// Keeps slurs and swearing out of player names and custom genres. Shared by the browser (to say so
// as you type) and the server (which has the final say).
//
// The old app matched these anywhere inside a word, which refused "Classical", "Bass Face" and
// "Dickens". Here a name is split into words and only whole words count, plus plurals and a few
// common forms. Letters typed apart ("f u c k", "f.u.c.k") are joined back up and checked too.

const WORDS = [
  "fuck",
  "shit",
  "ass",
  "bitch",
  "cunt",
  "dick",
  "cock",
  "pussy",
  "fag",
  "faggot",
  "nigger",
  "nigga",
  "kike",
  "chink",
  "spic",
  "wetback",
  "gook",
  "cracker",
  "whore",
  "slut",
  "retard",
  "tranny",
  "dyke",
  "bastard",
  "piss",
  "twat",
  "wop",
  "heeb",
  "jap",
];

/** Common longer forms of the words above that whole-word matching would otherwise miss. */
const FORMS = [
  "fucking",
  "fuckin",
  "fucked",
  "fucker",
  "fuckers",
  "motherfucker",
  "motherfuckers",
  "motherfucking",
  "shitty",
  "shithead",
  "bullshit",
  "asshole",
  "assholes",
  "dickhead",
  "dickheads",
  "bitchy",
  "pissed",
  "retarded",
];

const BLOCKED = new Set<string>();
for (const word of [...WORDS, ...FORMS]) {
  BLOCKED.add(word);
  BLOCKED.add(`${word}s`);
  BLOCKED.add(`${word}es`);
}

/** Lower-case words of letters only, accents removed ("Café-Bar 9" → ["cafe", "bar"]). */
function words(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

/** Whether `text` contains a blocked word. */
export function containsBadWord(text: string): boolean {
  const list = words(text);
  if (list.some((word) => BLOCKED.has(word))) return true;
  // Runs of single letters, joined: "f u c k" → "fuck".
  let run = "";
  for (const word of [...list, ""]) {
    if (word.length === 1) {
      run += word;
      continue;
    }
    if (run.length > 1 && BLOCKED.has(run)) return true;
    run = "";
  }
  return false;
}
