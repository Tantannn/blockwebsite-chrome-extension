export const ROUNDS = 20;
export const CODE_LENGTH = 8;

// No 0/O, 1/I/L, 2/Z, 5/S, 8/B: they look the same once distorted.
const ALPHABET = "ACDEFGHJKMNPQRTUVWXY34679";

export const PLEDGE =
  "I blocked this website on purpose, when I was thinking clearly. " +
  "Right now I am choosing to undo that decision. " +
  "I have asked myself whether I am bored, tired, stressed or lonely, " +
  "and whether I will still be happy about this choice tomorrow morning. " +
  "I could close this tab, stand up and drink a glass of water instead.";

export const createCode = (random = Math.random) =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join("");

export const isCodeCorrect = (code, answer) => answer.trim().toUpperCase() === code;

// A mistake costs one solved round.
export const nextSolved = (solved, isCorrect) => (isCorrect ? solved + 1 : Math.max(0, solved - 1));
