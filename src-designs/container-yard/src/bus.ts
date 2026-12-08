// Tiny bridge between the HTML manifest and the 3D yard.
export type BoxInfo = { id: string; label: string; sub: string; code: string; color: "orange" | "navy" | "rust"; marks: string[]; live: boolean };
type Ev = "select" | "motion" | "live";

const subs = new Map<Ev, Set<() => void>>();
export const bus = {
  boxes: [] as BoxInfo[],
  selected: null as string | null,
  reduce: false,
  live: null as boolean | null,
  openFromScene: (_id: string | null) => {},
  select(id: string | null) {
    this.selected = id;
    this.emit("select");
  },
  on(e: Ev, fn: () => void) {
    if (!subs.has(e)) subs.set(e, new Set());
    subs.get(e)!.add(fn);
    return () => subs.get(e)!.delete(fn);
  },
  emit(e: Ev) { subs.get(e)?.forEach((f) => f()); },
};
