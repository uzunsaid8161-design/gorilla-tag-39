// Co-op: gefangene Mitspieler durch kurzen Handkontakt befreien (läuft beim Host)
const HOLD = 0.6, REACH = 0.45, SAFE = 4;

export const makeRescue = () => ({ touch: new Map(), safe: new Map() });

// caught: IDs der Gefangenen (wird verändert), all: alle Spieler { id, head, hands }
export function rescue(r, dt, caught, all) {
  for (const [id, t] of r.safe) t > dt ? r.safe.set(id, t - dt) : r.safe.delete(id);
  const helpers = all.filter(p => !caught.includes(p.id)), freed = [];
  for (const p of all.filter(p => caught.includes(p.id))) {
    const chest = p.head.clone(); chest.y -= 0.35;
    const touched = helpers.some(h => h.hands.some(x => x.distanceTo(p.head) < REACH || x.distanceTo(chest) < REACH));
    const t = touched ? (r.touch.get(p.id) || 0) + dt : 0;
    r.touch.set(p.id, t);
    if (t >= HOLD) { caught.splice(caught.indexOf(p.id), 1); r.safe.set(p.id, SAFE); r.touch.delete(p.id); freed.push(p.id); }
  }
  return freed;
}
