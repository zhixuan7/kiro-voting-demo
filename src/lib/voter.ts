const VOTER_KEY = 'bookspace.voterId';
const choiceKey = (sessionId: string) => `bookspace.vote.${sessionId}`;

let memoryId: string | undefined;

function randomHex(bytes = 16): string {
  const buf = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Random Voter_Identifier generated in the browser and kept in localStorage. It carries no personal information. */
export function getVoterId(): string {
  try {
    const existing = localStorage.getItem(VOTER_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = randomHex();
    localStorage.setItem(VOTER_KEY, created);
    return created;
  } catch {
    // Storage blocked (private mode): keep one id for the life of the page.
    return (memoryId ??= randomHex());
  }
}

export function getStoredChoice(sessionId: string): string | null {
  try {
    return localStorage.getItem(choiceKey(sessionId));
  } catch {
    return null;
  }
}

export function storeChoice(sessionId: string, featureId: string): void {
  try {
    localStorage.setItem(choiceKey(sessionId), featureId);
  } catch {
    /* Not persisting is acceptable: the server still returns the existing choice on a duplicate. */
  }
}
