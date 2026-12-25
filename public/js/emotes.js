// Gesten der Bots. Hände und Kopf werden relativ zur Blickrichtung gestellt.
import * as THREE from 'three';
const UP = new THREE.Vector3(0, 1, 0), tilt = new THREE.Quaternion(), e = new THREE.Euler();
const sin = Math.sin, abs = Math.abs, max = Math.max;

// jede Geste: Dauer und Funktion(t) => { l, r: Hand [x,y,z] zum Kopf, y: Höhe, pitch, roll, spin }
// Schlüsselbilder mit weichem Übergang. Bild: [Zeit 0..1, links xyz, rechts xyz, Höhe, pitch, roll, yaw]
const keys = frames => (t, len) => {
  const u = t / len;
  let i = 1; while (i < frames.length - 1 && u > frames[i][0]) i++;
  const a = frames[i - 1], b = frames[i];
  let k = Math.min(1, max(0, (u - a[0]) / (b[0] - a[0]))); k = k * k * (3 - 2 * k);
  const mix = j => a[j] + (b[j] - a[j]) * k, hand = j => [mix(j), mix(j + 1), mix(j + 2)];
  return { l: hand(1), r: hand(4), y: mix(7) + sin(t * 2.4) * .012, pitch: mix(8), roll: mix(9), yaw: mix(10) };
};
// Ruhehaltung als erstes und letztes Bild
const move = (len, ...frames) => {
  const rest = u => [u, -.36, -.72, -.34, .36, -.72, -.34, 0, 0, 0, 0];
  const f = keys([rest(0), ...frames, rest(1)]);
  return [len, t => f(t, len)];
};

const EMOTES = {
  // Gorillas
  chestbeat: [2.8, t => { const up = max(0, sin(t * 15)); return { l: [-.13 - up * .14, -.33, -.24 - up * .16], r: [.13 + (1 - up) * .1 * (sin(t * 15) < 0), -.33, -.24 - max(0, -sin(t * 15)) * .16], y: .1, pitch: .28, roll: sin(t * 7.5) * .05 }; }],
  look:    move(4.2, [.2, -.36,-.72,-.34, .36,-.72,-.34, .03, .05, 0, .7], [.45, -.36,-.72,-.34, .36,-.72,-.34, .03, .05, 0, .7], [.65, -.36,-.72,-.34, .36,-.72,-.34, .03, 0, 0, -.7], [.85, -.36,-.72,-.34, .36,-.72,-.34, .03, 0, 0, -.7]),
  stretch: move(3.6, [.3, -.3,.45,-.05, .3,.45,-.05, .1, .35, 0, 0], [.55, -.45,.4,.05, .2,.5,-.05, .12, .3, .2, 0], [.75, -.2,.5,-.05, .45,.4,.05, .12, .3, -.2, 0]),
  yawn:    move(3, [.35, -.5,-.1,.05, .08,-.08,-.28, .05, .4, .1, 0], [.7, -.55,-.05,.1, .08,-.08,-.28, .07, .45, .12, 0]),
  ground:  move(3.8, [.2, -.25,-.8,-.5, .25,-.8,-.5, -.22, -.55, 0, 0], [.45, -.25,-.8,-.5, .1,-.45,-.45, -.2, -.45, .1, .15], [.7, -.25,-.8,-.5, .12,-.4,-.4, -.18, -.35, -.18, 0]),
  shrug:   move(2, [.3, -.55,-.3,-.3, .55,-.3,-.3, .05, .1, .18, 0], [.7, -.55,-.3,-.3, .55,-.3,-.3, .05, .1, .18, 0]),
  cheer:   move(2.4, [.2, -.3,-.4,-.2, .3,-.4,-.2, -.15, -.1, 0, 0], [.4, -.45,.45,-.15, .45,.45,-.15, .35, .35, 0, 0], [.55, -.35,.1,-.25, .35,.1,-.25, 0, .1, 0, 0], [.75, -.45,.5,-.15, .45,.5,-.15, .28, .35, 0, 0]),
  bow:     move(2.4, [.4, -.5,-.45,-.1, .12,-.4,-.3, -.18, -.65, 0, 0], [.65, -.5,-.45,-.1, .12,-.4,-.3, -.18, -.65, 0, 0]),
  think:   move(3.4, [.25, -.1,-.45,-.28, .05,-.13,-.27, 0, .12, .2, .2], [.75, -.1,-.45,-.28, .07,-.15,-.27, 0, .18, -.12, -.2]),
  sniff:   move(2.6, [.25, -.3,-.75,-.45, .3,-.75,-.45, .02, .3, 0, .25], [.4, -.3,-.75,-.45, .3,-.75,-.45, .06, .42, 0, .2], [.6, -.3,-.75,-.45, .3,-.75,-.45, .02, .3, 0, -.3], [.75, -.3,-.75,-.45, .3,-.75,-.45, .06, .42, 0, -.25]),
  // Monster
  howl:    move(3.2, [.2, -.3,-.6,-.3, .3,-.6,-.3, -.2, -.45, 0, 0], [.42, -.75,-.15,.1, .75,-.15,.1, .22, .85, 0, 0], [.8, -.8,-.1,.12, .8,-.1,.12, .25, .9, .06, 0]),
  slam:    move(2, [.35, -.3,.5,-.1, .3,.5,-.1, .25, .4, 0, 0], [.48, -.25,-.85,-.65, .25,-.85,-.65, -.3, -.6, 0, 0], [.72, -.25,-.85,-.65, .25,-.85,-.65, -.28, -.5, 0, 0]),
  stalk:   move(4, [.2, -.55,-.65,-.6, .45,-.8,-.3, -.3, .1, .1, .5], [.5, -.45,-.8,-.3, .55,-.65,-.6, -.34, .1, -.1, -.5], [.8, -.55,-.65,-.6, .45,-.8,-.3, -.3, .15, .1, .4]),
  claws:   move(2.6, [.22, -.6,-.05,-.3, .4,-.55,-.3, .08, .15, -.2, -.2], [.38, .15,-.5,-.6, .4,-.55,-.3, -.05, -.15, .2, .25], [.6, -.4,-.55,-.3, .6,-.05,-.3, .08, .15, .2, .2], [.74, -.4,-.55,-.3, -.15,-.5,-.6, -.05, -.15, -.2, -.25]),
  twitch:  move(2.2, [.2, -.36,-.72,-.34, .36,-.72,-.34, 0, 0, .65, 0], [.26, -.36,-.72,-.34, .36,-.72,-.34, 0, 0, .65, 0], [.5, -.45,-.6,-.3, .36,-.72,-.34, 0, .2, -.55, .3], [.56, -.45,-.6,-.3, .36,-.72,-.34, 0, .2, -.55, .3], [.8, -.36,-.72,-.34, .45,-.6,-.3, -.05, -.2, .3, -.2]),
  rise:    move(3.4, [.25, -.3,-.75,-.3, .3,-.75,-.3, -.35, -.55, 0, 0], [.65, -.55,-.35,-.2, .55,-.35,-.2, .4, .15, 0, 0], [.85, -.6,-.3,-.25, .6,-.3,-.25, .42, -.2, .15, 0]),
  drum:   [2.2, t => ({ l: [-.14, -.34, -.3 - max(0, sin(t * 16)) * .14], r: [.14, -.34, -.3 - max(0, -sin(t * 16)) * .14] })],
  dance:  [3.5, t => ({ l: [-.5, -.1 + sin(t * 8) * .3, -.2], r: [.5, -.1 - sin(t * 8) * .3, -.2], y: abs(sin(t * 8)) * .14, roll: sin(t * 4) * .3 })],
  laugh:  [2.4, t => ({ l: [-.2, -.55, -.3], r: [.2, -.55, -.3], y: abs(sin(t * 18)) * .06, pitch: .45 + sin(t * 18) * .1 })],
  jump:   [2.4, t => ({ l: [-.45, .25, -.1], r: [.45, .25, -.1], y: abs(sin(t * 5)) * .7 })],
  spin:   [1.8, t => ({ l: [-.65, -.25, 0], r: [.65, -.25, 0], spin: t * Math.PI * 2 / .9 })],
  wave:   [2.5, t => ({ l: [-.36, -.75, -.34], r: [.45 + sin(t * 12) * .18, .25, -.2], roll: -.12 })],
  scratch:[2.8, t => ({ l: [-.36, -.75, -.34], r: [.2 + sin(t * 20) * .04, .2, -.05], roll: .25 })],
  clap:   [2.2, t => { const g = abs(sin(t * 11)) * .2 + .03; return { l: [-g, -.15, -.4], r: [g, -.15, -.4] }; }],
  sleep:  [5,   t => ({ l: [-.3, -.6, -.3], r: [.3, -.6, -.3], y: -.25 + sin(t * 2) * .03, pitch: -.5, roll: .35 })],
  roar:   [1.8, t => ({ l: [-.6, .05 + sin(t * 40) * .03, -.3], r: [.6, .05 - sin(t * 40) * .03, -.3], y: .12, pitch: .5, roll: sin(t * 35) * .08 })]
};
export function emote(n, name) {
  const pool = (n.isMonster ? ['roar', 'howl', 'slam', 'stalk', 'claws', 'twitch', 'rise', 'sniff', 'look', 'chestbeat']
    : ['chestbeat', 'look', 'stretch', 'yawn', 'ground', 'shrug', 'cheer', 'bow', 'think', 'sniff', 'wave', 'clap', 'dance', 'scratch']).filter(x => x !== n.lastEmote);   // nie zweimal dasselbe
  n.emote = { name: name || pool[Math.random() * pool.length | 0], t: 0 };
  n.lastEmote = n.emote.name;
}
export function animateEmote(n, dt) {
  if (!n.emote) { if ((n.nextEmote = (n.nextEmote ?? 2 + Math.random() * 6) - dt) <= 0) { emote(n); n.nextEmote = n.isMonster ? 2 + Math.random() * 3 : 4 + Math.random() * 6; } return; }
  const [length, pose] = EMOTES[n.emote.name], t = (n.emote.t += dt);
  if (t > length) return void (n.emote = null);
  const p = pose(t), blend = Math.min(1, t * 5, (length - t) * 5);     // weich ein- und ausblenden
  if (p.spin) n.q.multiply(tilt.setFromAxisAngle(UP, p.spin));
  if (p.yaw) n.q.multiply(tilt.setFromAxisAngle(UP, p.yaw * blend));
  n.head.y += (p.y || 0) * blend;
  [p.l, p.r].forEach((h, i) => {
    const goal = new THREE.Vector3(...h).multiplyScalar(n.size).applyQuaternion(n.q).add(n.head);
    n.hands[i].p.lerp(goal, blend); n.hands[i].q.copy(n.q);
  });
  n.q.multiply(tilt.setFromEuler(e.set((p.pitch || 0) * blend, 0, (p.roll || 0) * blend)));
}
