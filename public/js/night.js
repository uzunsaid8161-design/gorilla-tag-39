// Nacht-Expedition (Solo und Co-op, der Host simuliert): Sachen sammeln, zum Ausgang bringen, leise bleiben
import * as THREE from 'three';
import { height, collide, MAP } from './world.js';
import { Gorilla } from './gorilla.js';
import { makeMonster } from './monster.js';
import { jumpscare } from './scare.js';
import { makeRescue, rescue } from './rescue.js';

const CELL = 1.2, NEED = 4, LIMIT = 300, V = () => new THREE.Vector3();
const KINDS = [['Schlüssel', 0xffd23a, new THREE.TorusGeometry(0.11, 0.035, 8, 14)], ['Batterie', 0x4dff7a, new THREE.CylinderGeometry(0.07, 0.07, 0.24, 10)], ['Erz', 0x55d8ff, new THREE.OctahedronGeometry(0.15)]];

export function createNight(api) {
  const { scene, camera } = api;
  let run = null, keys = {};

  const net = api.net, host = () => !run.coop || net.host(), me = () => run.coop ? net.id() : 0;
  const r2 = v => Math.round(v * 100) / 100;
  const players = head => [{ id: me(), head, hands: run.my }, ...(run.coop ? net.others() : [])].filter(p => !run.dead.includes(p.id));
  const tell = (text, snd) => { say(text, 2.5); if (snd) api.sound(snd); run.ev = [run.ev[0] + 1, text, snd]; };
  const send = a => host() ? act(me(), a) : net.send({ t: 'act', a });

  function start(map, coop) {
    stop();
    api.enter(map);
    run = { map, coop, help: makeRescue(), dead: [], ev: [0, '', ''], my: [V(), V()], sendT: 0, wasHost: true, fog: scene.fog.color.clone(), wait: 0.6, time: LIMIT, done: 0, held: [null, null], items: [], noise: 0, text: '', textT: 0, keep: null };
    const root = run.root = new THREE.Group(); scene.add(root);
    run.torch = new THREE.PointLight(0xffd9a0, 14, 16, 1.6); root.add(run.torch);
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 256;
    run.cv = cv; run.tex = new THREE.CanvasTexture(cv); run.tex.colorSpace = THREE.SRGBColorSpace;
    run.hud = new THREE.Sprite(new THREE.SpriteMaterial({ map: run.tex, depthTest: false, fog: false, toneMapped: false }));
    run.hud.scale.set(0.6, 0.2, 1); run.hud.renderOrder = 99; root.add(run.hud);
  }
  function stop() {
    if (!run) return;
    scene.fog.color.copy(run.fog); run.monster?.dispose(); run.root.removeFromParent(); run.tex.dispose(); run = null;
  }

  // ---------- Wegenetz: alle vom Start erreichbaren Felder ----------
  const key = (x, z) => `${x},${z}`, probe = V(), at = V(), normal = V();
  function free(x, z) {
    at.set(x, height(x, z) + 0.8, z); probe.copy(at); collide(probe, 0.3, normal);
    return Math.hypot(probe.x - x, probe.z - z) < 0.08;
  }
  function neighbours(c) {
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => run.cells.get(key(c.i + a, c.j + b))).filter(n => n && free((c.x + n.x) / 2, (c.z + n.z) / 2));
  }
  function build(origin) {
    const make = (i, j) => ({ i, j, x: origin.x + i * CELL, z: origin.z + j * CELL, next: null });
    const first = make(0, 0); run.cells = new Map([['0,0', first]]);
    const queue = [first];
    for (let n = 0; n < queue.length && run.cells.size < 1800; n++) {
      const c = queue[n]; c.next = [];
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(c.i + a, c.j + b), m = run.cells.get(k) || make(c.i + a, c.j + b);
        if (Math.hypot(m.x - origin.x, m.z - origin.z) > 40 || !free((c.x + m.x) / 2, (c.z + m.z) / 2) || !free(m.x, m.z)) continue;
        if (!run.cells.has(k)) { run.cells.set(k, m); queue.push(m); }
        c.next.push(m);
      }
    }
    for (const c of queue) c.next ||= neighbours(c);
    return queue;
  }
  const nearest = p => { let best, d = Infinity; for (const c of run.cells.values()) { const e = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (e < d) { d = e; best = c; } } return best; };
  function path(from, to) {
    const prev = new Map([[to, null]]), queue = [to];
    for (let n = 0; n < queue.length; n++) {
      if (queue[n] === from) break;
      for (const m of queue[n].next) if (!prev.has(m)) { prev.set(m, queue[n]); queue.push(m); }
    }
    return prev.get(from) || null;                    // nächstes Feld Richtung Ziel
  }

  function setup(head) {
    const cells = build(head), far = cells.slice(Math.floor(cells.length * 0.25));
    const pick = () => far[Math.random() * far.length | 0];
    const add = (mesh, c, y) => { mesh.position.set(c.x, height(c.x, c.z) + y, c.z); run.root.add(mesh); return mesh; };
    for (let i = 0; i < 11; i++) {                    // 6 Fundstücke und 5 Steine zum Ablenken
      const stone = i >= 6, [name, color, geo] = stone ? ['Stein', 0x888888, new THREE.DodecahedronGeometry(0.1)] : KINDS[i % 3];
      const mesh = add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: stone ? 0.08 : 0.8 })), pick(), 0.3);
      run.items.push({ name, stone, mesh, v: null, held: 0, gone: false });
    }
    run.exit = cells[0];
    const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 3, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x33ff88, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false })), run.exit, 1.5);
    beam.name = 'exit'; run.beam = beam;
    run.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5533, fog: false }));
    run.ring.visible = false; run.root.add(run.ring);
    const spawn = cells.at(-1);                       // Monster so weit weg wie möglich
    run.monster = new Gorilla(scene, '', false); makeMonster(run.monster, 0);
    run.m = { p: V().set(spawn.x, 0, spawn.z), goal: null, step: null, sleep: 12, yaw: 0, hunt: 0 };
    run.prev = head.clone(); run.vy = 0;
    say('Bring 4 Fundstücke zum grünen Licht. Sei leise!', 5);
  }

  const say = (text, t = 2) => { run.text = text; run.textT = t; };
  function noise(pos, strength, why) {
    run.noise = Math.min(1, Math.max(run.noise, strength));
    send({ k: 'noise', p: pos.toArray(), s: strength, why });
  }
  // Aktionen aller Spieler, läuft nur beim Host
  function act(id, a) {
    if (!run?.m || !host() || run.dead.includes(id) || !a) return;
    if (a.k === 'noise') {
      const pos = V().fromArray(a.p), s = Math.min(1, a.s);
      if (Math.hypot(pos.x - run.m.p.x, pos.z - run.m.p.z) > s * 40) return tell(`${a.why} – das Monster hat es nicht gehört`);
      run.m.goal = nearest(pos); run.m.hunt = 1; tell(`⚠ ${a.why} – das Monster kommt!`, 'growl');
      run.ring.position.set(pos.x, height(pos.x, pos.z) + 0.1, pos.z); run.ring.visible = true; run.ringT = 0; run.ringMax = s * 6;
      return;
    }
    const tag = `${id}:${a.h}`, held = run.items.find(o => o.held === tag);
    if (a.k === 'grab' && !held) {
      const p = V().fromArray(a.p), it = run.items.find(o => !o.held && !o.gone && o.mesh.position.distanceTo(p) < a.reach);
      if (it) { it.held = tag; it.v = null; tell(`${it.name} aufgehoben`, 'coin'); }
    } else if (a.k === 'drop' && held) { held.held = 0; held.v = V().fromArray(a.v).clampLength(0, 14); }
  }

  // Eigene Eingaben
  function input(dt, head, pose, grips, xr) {
    const forward = camera.getWorldDirection(V()), pressed = c => keys[c] && !run.keys?.[c];
    for (const h of xr ? [0, 1] : [0]) {
      const p = run.my[h].copy(xr ? pose[h].p : head.clone().addScaledVector(forward, 0.7).setY(head.y - 0.25));
      const held = run.items.some(o => o.held === `${me()}:${h}`), track = (run.track ||= [[], []])[h];
      track.push(p.clone()); if (track.length > 7) track.shift();
      if (!held) {
        if (xr ? grips[h] && !run.was?.[h] : pressed('KeyE')) send({ k: 'grab', h, p: (xr ? p : head).toArray(), reach: xr ? 0.5 : 2.2 });
        continue;
      }
      const drop = xr ? !grips[h] : pressed('KeyE'), toss = !xr && pressed('KeyB');
      if (!drop && !toss) continue;
      const v = toss ? forward.clone().multiplyScalar(11).add(V().set(0, 2, 0)) : xr ? p.clone().sub(track[0]).divideScalar(dt * Math.max(1, track.length - 1)).multiplyScalar(1.4) : V();
      send({ k: 'drop', h, v: v.toArray() });
    }
    run.was = [...grips]; run.keys = { ...keys };
  }

  function items(dt, head) {
    const all = players(head);
    for (const it of run.items) {
      if (it.gone) continue;
      const p = it.mesh.position;
      if (it.held) {
        const [id, h] = it.held.split(':').map(Number), owner = all.find(o => o.id === id);
        if (owner) p.copy(owner.hands[h]); else { it.held = 0; it.v = V(); }
        continue;
      }
      if (it.v) {
        const speed = it.v.length();
        it.v.y -= 9.8 * dt; p.addScaledVector(it.v, dt);
        const hit = collide(p, 0.12, normal), floor = height(p.x, p.z) + 0.15;
        if (hit || p.y <= floor) { p.y = Math.max(p.y, floor); it.v = null; if (speed > 5) noise(p, 0.8, 'Geworfenes Teil kracht auf'); }
      } else it.mesh.rotation.y += dt;
      if (!it.stone && !it.v && Math.hypot(p.x - run.exit.x, p.z - run.exit.z) < 1.5) {
        it.gone = true; it.mesh.visible = false; run.done++; tell(`${it.name} gesichert! ${run.done}/${NEED}`, 'tag');
      }
    }
  }

  // Host: jagt den nächsten sichtbaren Spieler
  function hunt(dt, head) {
    const m = run.m, d = p => Math.hypot(p.x - m.p.x, p.z - m.p.z);
    const sees = p => { const n = d(p); if (n >= 7) return false; for (let i = 1; i < n / 0.6; i++) { const t = i * 0.6 / n; if (!free(m.p.x + (p.x - m.p.x) * t, m.p.z + (p.z - m.p.z) * t)) return false; } return true; };
    if ((m.sleep -= dt) > 0) return;
    const all = players(head).filter(p => !run.help.safe.has(p.id)).sort((a, b) => d(a.head) - d(b.head)), prey = all.find(p => sees(p.head));
    if (prey) { if (m.hunt < 2) tell('👁 Es hat euch gesehen! Weg hier!', 'growl'); m.goal = nearest(prey.head); m.hunt = 2; }
    const here = nearest(m.p);
    if (!m.goal || here === m.goal) { const c = [...run.cells.values()]; m.goal = c[Math.random() * c.length | 0]; m.hunt = 0; }
    if (!m.step || Math.hypot(m.step.x - m.p.x, m.step.z - m.p.z) < 0.15) { m.step = path(here, m.goal); if (!m.step) m.goal = null; }
    if (m.step) {
      const dx = m.step.x - m.p.x, dz = m.step.z - m.p.z, n = Math.hypot(dx, dz) || 1, s = Math.min(n, [1.3, 2.4, 3][m.hunt] * dt);
      m.p.x += dx / n * s; m.p.z += dz / n * s; m.yaw = Math.atan2(-dx, -dz);
    }
    for (const p of all) if (d(p.head) < 0.9) {
      run.dead.push(p.id);
      if (run.coop) { m.sleep = 4; m.goal = m.step = null; m.hunt = 0; tell('Jemand ist gefangen! Befreit ihn mit der Hand.', 'growl'); break; }
    }
  }
  function show(time) {
    const m = run.m, y = height(m.p.x, m.p.z) + 1.25 + Math.abs(Math.sin(time * 5)) * 0.08, q = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, m.yaw);
    const pos = V().set(m.p.x, y, m.p.z);
    run.monster.update(pos, q, [-1, 1].map(s => ({ p: V().set(s * 0.45, -0.75, -0.2 + Math.sin(time * 5) * s * 0.25).applyQuaternion(q).add(pos), q })));
  }
  function scared() { jumpscare(camera, run.monster.head.clone()); api.pulse(1, 900); }

  function snapshot() {
    return { k: 'night', t: r2(run.time), d: run.done, x: [run.exit.x, run.exit.z], m: [r2(run.m.p.x), r2(run.m.p.z), r2(run.m.yaw)], i: run.items.map(o => [...o.mesh.position.toArray().map(r2), o.held, +o.gone]), dead: run.dead, ev: run.ev };
  }
  function apply(s) {
    if (s.k !== 'night' || !run?.m || host()) return;
    if (s.dead.includes(me()) && !run.dead.includes(me())) scared();
    run.time = s.t; run.done = s.d; run.dead = s.dead;
    run.exit = { x: s.x[0], z: s.x[1] }; run.beam.position.set(s.x[0], height(...s.x) + 1.5, s.x[1]);
    run.m.p.set(s.m[0], 0, s.m[1]); run.m.yaw = s.m[2];
    s.i.forEach(([x, y, z, held, gone], n) => { const o = run.items[n]; o.mesh.position.set(x, y, z); o.held = held; o.gone = !!gone; o.mesh.visible = !gone; });
    if (s.ev[0] !== run.ev[0]) { say(s.ev[1], 2.5); if (s.ev[2]) api.sound(s.ev[2]); }
    run.ev = s.ev;
  }

  function draw(head, dist) {
    const g = run.cv.getContext('2d'), m = run.m;
    g.clearRect(0, 0, 768, 256); g.fillStyle = '#000b'; g.fillRect(0, 0, 768, 256); g.textAlign = 'center'; g.font = 'bold 40px sans-serif';
    const t = Math.ceil(run.time);
    g.fillStyle = '#fff'; g.fillText(`⏱ ${t / 60 | 0}:${String(t % 60).padStart(2, '0')}   📦 ${run.done}/${NEED}`, 384, 48);
    const f = camera.getWorldDirection(V()), a = Math.atan2(m.p.x - head.x, m.p.z - head.z) - Math.atan2(f.x, f.z);
    const arrow = ['⬆ vorne', '⬅ links', '⬇ hinten', '➡ rechts'][((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4];
    g.fillStyle = dist < 8 ? '#ff5a4a' : '#ffd35a'; g.fillText(`Monster: ${arrow} · ${dist < 8 ? 'GANZ NAH' : dist < 18 ? 'nah' : 'weit weg'}`, 384, 108);
    g.fillStyle = '#333'; g.fillRect(184, 130, 400, 30); g.fillStyle = run.noise > 0.6 ? '#ff4030' : '#7dff8a'; g.fillRect(184, 130, 400 * run.noise, 30);
    g.fillStyle = '#fff'; g.font = '28px sans-serif'; g.fillText('Lärm', 120, 155);
    g.fillText(run.textT > 0 ? run.text : 'Langsam bewegen = leise', 384, 215, 740);
    run.tex.needsUpdate = true;
  }

  function end(r) {
    if (!run?.coop) return;
    const bolts = r.done * 40 + (r.won ? 200 + Math.floor(r.secs) : 0);
    api.reward(bolts); api.event('night', r.done); stop(); api.over(`${r.text} +${bolts} Bolts`);
  }
  function finish(won, text) {
    const r = { won, text, done: run.done, secs: run.time };
    if (run.coop) { if (!(run.sentOver > 0)) { net.send({ t: 'over', ...r }); run.sentOver = 1; } return; }
    const bolts = run.done * 40 + (won ? 200 + Math.floor(run.time) : 0);
    api.reward(bolts); api.event('night', run.done); stop();
    api.over(`${text} +${bolts} Bolts`);
  }

  function update(dt, time, head, pose, grips, xr, paused) {
    if (!run) return;
    if (MAP !== run.map || api.busy() || (run.coop && !net.on())) return stop();
    scene.fog.color.set(0x020203); scene.fog.near = 2; scene.fog.far = 17; api.dim();
    run.torch.position.copy(head);
    if (run.wait > 0) { if ((run.wait -= dt) <= 0) setup(head); return; }
    if (paused && !run.coop) return;
    dt = Math.min(dt, 0.05);
    const lead = host(), out = run.dead.includes(me());
    if (lead && !run.wasHost) { build(V().set(run.exit.x, 0, run.exit.z)); run.exit = run.cells.get('0,0'); run.m.goal = run.m.step = null; run.m.sleep = 0; }
    run.wasHost = lead;
    const v = head.clone().sub(run.prev).divideScalar(dt || 1); run.prev.copy(head);
    const speed = Math.hypot(v.x, v.z);
    run.noise = Math.max(0, run.noise - dt * 0.5); run.cool -= dt;
    if (speed < 20 && !out) {                         // Sprünge durch Teleport zählen nicht
      if (run.vy < -4 && v.y > -1) noise(head, 0.9, 'Harte Landung');
      else if (speed > 3.2 && !(run.cool > 0)) { noise(head, 0.6, 'Zu schnell gerannt'); run.cool = 2; }
      else run.noise = Math.max(run.noise, Math.min(0.5, speed / 7));
      run.vy = v.y;
    }
    if (!out && !paused) input(dt, head, pose, grips, xr);
    if (lead) {
      if (run.coop && rescue(run.help, dt, run.dead, [{ id: me(), head, hands: pose.map(h => h.p) }, ...net.others()]).length) tell('Befreit!', 'coin');
      items(dt, head); hunt(dt, head);
    }
    show(time);
    const dist = Math.hypot(head.x - run.m.p.x, head.z - run.m.p.z);
    if (run.ring.visible) { run.ringT += dt; run.ring.scale.setScalar(0.3 + run.ringT * run.ringMax); run.ring.visible = run.ringT < 1; }
    api.heartbeat(out ? 0 : Math.max(0, 1 - dist / 14));
    run.time -= dt; run.textT -= dt;
    if (out && run.coop) say('Gefangen! Ein Mitspieler muss dich berühren.', 0.5);
    else if (run.dead.length && run.textT <= 0) say(`Gefangen: ${run.dead.length} – mit der Hand berühren`, 0.5);
    run.hud.position.copy(head).addScaledVector(camera.getWorldDirection(V()), 1).y += 0.27;
    draw(head, dist);
    if (run.coop && lead && (run.sendT += dt) > 0.1) { run.sendT = 0; net.send({ t: 'sync', s: snapshot() }); }
    if (!lead) return;
    if (run.dead.includes(me()) && !out) scared();
    if (run.done >= NEED) return finish(true, 'Entkommen!');
    if (!players(head).length) return finish(false, run.coop ? 'Alle erwischt!' : 'Erwischt!');
    if (run.time <= 0) return finish(false, 'Zeit um!');
  }

  addEventListener('keydown', e => keys[e.code] = true);
  addEventListener('keyup', e => keys[e.code] = false);
  return { start, stop, update, act, end, net: apply, get active() { return !!run; }, get stuck() { return !!run?.coop && run.dead.includes(net.id()); } };
}
