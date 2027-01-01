/** What each file is called after `rename`. Two never end up with the same name, since one of them would
 *  be lost: the second one gets a number. Files that keep their name go first, then in the given order. */
export function renamedFiles(names: string[], rename: (name: string) => string): Record<string, string> {
  const result: Record<string, string> = {};
  const taken = new Set<string>();
  const order = [...names.filter((n) => rename(n) === n), ...names.filter((n) => rename(n) !== n)];
  for (const name of order) {
    const wanted = rename(name);
    let free = wanted;
    for (let i = 2; taken.has(free); i++) free = wanted.replace(/(\.[^.]*)?$/, `_${i}$1`);
    taken.add(free);
    result[name] = free;
  }
  return result;
}

/** The same values under the new names, in the same order. */
export const withNames = <T,>(values: Record<string, T>, names: Record<string, string>): Record<string, T> =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [names[name] ?? name, value]));
