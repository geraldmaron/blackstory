/**
 * What the `/archive` opening says about the kinds, read from the same per-kind counts the Kind
 * filter shows. Null when places are not the largest kind, which drops the first paragraph.
 */
const REST_LABEL: Readonly<Record<string, string>> = {
  people: 'people',
  organizations: 'organizations',
  events: 'events',
  inventions: 'inventions',
  sources: 'the documents themselves',
};

/** The kinds after places, largest first, with the documents always last. */
export function archiveRestKinds(
  kinds: readonly { readonly id: string; readonly count: number }[],
): readonly string[] | null {
  const places = kinds.find((kind) => kind.id === 'places');
  if (!places || kinds.some((kind) => kind.count > places.count)) return null;
  const rest = kinds.filter(
    (kind) => kind.id !== 'places' && kind.count > 0 && REST_LABEL[kind.id] !== undefined,
  );
  const ordered = [
    ...rest.filter((kind) => kind.id !== 'sources').sort((a, b) => b.count - a.count),
    ...rest.filter((kind) => kind.id === 'sources'),
  ];
  return ordered.map((kind) => REST_LABEL[kind.id] as string);
}

/** "a", "a and b", "a, b and c". */
export function joinList(items: readonly string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}
