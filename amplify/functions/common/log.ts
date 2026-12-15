/** Structured log line. Callers must pass only non-personal fields (no emails, names or voter identifiers). */
export function log(event: string, fields: Record<string, string | number | boolean | undefined> = {}): void {
  console.log(JSON.stringify({ event, ...fields }));
}
