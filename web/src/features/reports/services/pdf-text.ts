/*
 * The built-in PDF fonts draw the Windows-1252 set only, and write anything else as a wrong glyph.
 * Words for what is common here, and a question mark for the rest.
 */
const WORDS: Readonly<Record<string, string>> = { "₱": "PHP ", "→": " to ", "✓": "yes", "≥": ">=", "≤": "<=" };

const DRAWABLE = /^[\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ\n]$/;

export function toPdfText(text: string): string {
  return [...text.normalize("NFC").replace(/\t/g, " ")]
    .map((character) => (DRAWABLE.test(character) ? character : (WORDS[character] ?? "?")))
    .join("");
}
