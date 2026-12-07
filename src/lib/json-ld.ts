const LS = String.fromCharCode(0x2028);
const PS = String.fromCharCode(0x2029);

/**
 * JSON for an inline <script type="application/ld+json"> tag. JSON.stringify
 * leaves "<" alone, so a value like "</script><script>…" would close the tag
 * and run as code. Escaping "<" (and the line separators) keeps the data
 * inert while staying valid JSON.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .split(LS)
    .join("\\u2028")
    .split(PS)
    .join("\\u2029");
}
