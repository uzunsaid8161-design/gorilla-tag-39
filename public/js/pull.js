// Käsezieh-Effekt: Körper mit zwei Händen packen und auseinanderziehen
import * as THREE from 'three';
import { sound } from './audio.js';
import { strands } from './dismember.js';

const UP = new THREE.Vector3(0, 1, 0);
const bead = new THREE.SphereGeometry(1, 10, 8), gutMat = new THREE.MeshStandardMaterial({ color: 0xc46a72, roughness: 0.15, emissive: 0x1e0406 });
// Darmschlingen, die zwischen den Hälften durchhängen und am Ende reißen
function ropes(scene) {
  const group = new THREE.Group(); scene.add(group);
  const list = [0, 1, 2].map(k => Array.from({ length: 40 }, () => { const m = new THREE.Mesh(bead, gutMat); group.add(m); return m; }));
  function set(a, b, pull, time) {
    list.forEach((beads, k) => beads.forEach((m, i) => {
      const t = i / 39, arc = Math.sin(t * Math.PI), loop = (1 - pull) * arc;
      m.position.lerpVectors(a, b, t);
      m.position.x += Math.sin(t * 19 + k * 2.1) * 0.11 * loop + (k - 1) * 0.07;
      m.position.z += Math.cos(t * 15 + k) * 0.11 * loop;
      m.position.y -= arc * (0.45 - k * 0.1) * (1 - pull * 0.75) + Math.sin(time * 5 + t * 9 + k) * 0.015 * arc;
      m.scale.setScalar((0.032 - k * 0.004) * (1 - pull * 0.55 * arc) * (i % 3 ? 1 : 0.86));
      m.visible = !(pull > 0.65 + k * 0.12 && Math.abs(t - 0.5) < 0.12);
    }));
  }
  return { set, remove: () => group.removeFromParent() };
}
export function createPull(scene, gore, cutter) {
  let cur = null, after = [];   // Fäden, die nach dem Riss noch hängen
  const axis = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();
  // hands = [Index oben, Index unten]; null = automatisch (Flachbild)
  function start(n, hands, pa, pb) {
    if (cur) return false;
    const top = cutter.part(n, true), bottom = cutter.part(n, false), shown = n.g.root.children.map(o => o.visible);
    for (const o of n.g.root.children) o.visible = false;
    n.pulled = true; n.carried = null;
    cur = { n, hands, top, bottom, shown, s: strands(scene, 26, 18), guts: ropes(scene), from: pa.clone(), to: pb.clone(), d0: pa.distanceTo(pb), t: 0, drip: 0 };
    sound('grunt');
    return true;
  }
  function end(keep = false) {
    if (!keep) cur.s.remove();
    cur.guts.remove(); cur.n.pulled = false; cur = null;
  }
  function cancel() {      // losgelassen: schnappt zurück
    if (!cur) return;
    const { n, shown, top, bottom } = cur;
    cutter.remove({ obj: top }); cutter.remove({ obj: bottom });
    n.g.root.children.forEach((o, i) => o.visible = shown[i] ?? true);
    n.stun = 3; n.seen = null; n.goal = null; n.foot = null; n.wait = 1.5;
    n.pos?.set(n.head.x, n.head.y, n.head.z);
    end();
  }
  // gibt true zurück, wenn der Körper gerade zerrissen ist
  function update(dt, time, hands) {
    after = after.filter(x => {
      if ((x.t += dt) > 2.5 || !x.top.parent || !x.bottom.parent) { x.s.remove(); return false; }
      x.s.set(x.top.position, x.bottom.position, Math.min(1, 0.7 + x.t), time);
      return true;
    });
    if (!cur) return false;
    const c = cur; c.t += dt;
    if (c.hands) {
      if (c.hands.some(i => !hands[i].grip)) { cancel(); return false; }
      a.copy(hands[c.hands[0]].p); b.copy(hands[c.hands[1]].p);
    } else {
      const k = Math.min(1, c.t / 1.4) * 0.65;
      mid.addVectors(c.from, c.to).multiplyScalar(0.5);
      a.subVectors(c.from, mid).multiplyScalar(1 + k * 8).add(mid); b.subVectors(c.to, mid).multiplyScalar(1 + k * 8).add(mid);
    }
    const d = a.distanceTo(b), need = Math.max(0.75, c.d0 + 0.4), pull = Math.max(0, Math.min(1, (d - c.d0) / (need - c.d0)));
    axis.subVectors(a, b).normalize(); mid.addVectors(a, b).multiplyScalar(0.5);
    const gap = Math.max(0.02, d - 0.4) / 2;
    c.top.position.copy(mid).addScaledVector(axis, gap); c.bottom.position.copy(mid).addScaledVector(axis, -gap);
    for (const o of [c.top, c.bottom]) {
      o.quaternion.setFromUnitVectors(UP, axis);
      o.scale.set(1 - pull * 0.3, 1 + pull * 0.45, 1 - pull * 0.3);          // Körper wird lang und dünn
    }
    c.s.set(c.top.position, c.bottom.position, pull * 0.92, time);
    c.guts.set(c.top.position, c.bottom.position, pull, time);
    for (const o of [c.top, c.bottom]) o.position.x += Math.sin(time * 70 + o.id) * 0.012 * pull;      // Zittern unter Spannung
    if ((c.drip -= dt) <= 0 && pull > 0.35) { c.drip = 0.2 - pull * 0.14; gore.burst(mid, 0.05 + pull * 0.15); sound('slap', 0.15 + pull * 0.3); }
    if (pull < 1) return false;
    // Riss: Hälften bleiben in den Händen, Fäden hängen noch kurz nach
    [c.top, c.bottom].forEach((o, i) => {
      o.scale.setScalar(1);
      const p = cutter.piece(o, axis.clone().multiplyScalar(i ? -2 : 2).setY(2), i ? 2 : -3, 0.2);
      p.holder = c.hands ? c.hands[i] : -1;
      gore.fountain(o);
    });
    gore.burst(mid, 3); sound('bounce'); sound('coin');
    const n = c.n; n.dead = 6; n.holder = -1; n.vel.set(0, 0, 0);
    after.push({ s: c.s, top: c.top, bottom: c.bottom, t: 0 });
    end(true);
    return true;
  }
  return { start, update, cancel, ends: [a, b], get bot() { return cur?.n; }, clear: () => { cancel(); after.forEach(x => x.s.remove()); after = []; } };
}
