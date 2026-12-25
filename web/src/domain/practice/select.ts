export type ItemHistory = { lastAt: number; correct: boolean; assisted: boolean };

export function pickItems<T extends { id: string }>(items: T[], history: Map<string, ItemHistory>, variant: string, n = 5): T[] {
  const open = (i: T) => {
    const h = history.get(i.id);
    return !!h && (!h.correct || h.assisted);
  };
  const isNew = (i: T) => !history.has(i.id);
  const at = (i: T) => history.get(i.id)?.lastAt ?? 0;
  const group = (i: T): number => {
    if (variant === "review") return isNew(i) ? 1 : 0;
    if (variant === "contrast" || variant === "simplify" || variant === "retry_unaided") return open(i) ? 0 : isNew(i) ? 1 : 2;
    return isNew(i) ? 0 : 1;
  };
  return items
    .map((item, order) => ({ item, order }))
    .sort((a, b) => group(a.item) - group(b.item) || at(a.item) - at(b.item) || a.order - b.order)
    .slice(0, n)
    .map((x) => x.item);
}
