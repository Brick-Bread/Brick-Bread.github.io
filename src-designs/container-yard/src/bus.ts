// Bridge between the plan and the optional 3D crane.
export type BoxInfo = { id: string; label: string; color: string; long: boolean; x: number; y: number };
type Ev = "select";

const subs = new Map<Ev, Set<() => void>>();
export const bus = {
  boxes: [] as BoxInfo[],
  selected: null as string | null,
  reduce: false,
  pick: (_id: string) => {},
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
