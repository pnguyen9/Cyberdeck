/** Whole sentences one after the other, a space between them, leaving out those empty. */
export function joinSentences(sentences: readonly string[]): string {
    return sentences.filter(sentence => sentence !== '').join(' ')
}
