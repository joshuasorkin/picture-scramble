// How a tile shows its letter: in capitals where the capital is a single
// letter. The tile keeps its original letter for checking the answer, since
// upper-casing doesn't always lower-case back: Turkish "ı" comes back as "i",
// and "ß" becomes "SS", which would also change the number of tiles.
export function tileLetter(char: string): string {
  const upper = char.toUpperCase();
  return [...upper].length === 1 ? upper : char;
}

// Words in Hebrew or Arabic letters read right to left, so their first letter
// goes in the rack's rightmost tile
export function isRightToLeft(word: string): boolean {
  return /[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(word);
}

// The word spelled by the rack's tiles (given left to right), in reading order
export function rackToWord(rack: string, rightToLeft: boolean): string {
  return rightToLeft ? [...rack].reverse().join("") : rack;
}

// Rack positions (from the left) of letter positions in the word (from its
// start), e.g. the wrong letters a check found
export function wordPositionsInRack(
  positions: number[],
  length: number,
  rightToLeft: boolean
): number[] {
  return rightToLeft ? positions.map((p) => length - 1 - p) : positions;
}
