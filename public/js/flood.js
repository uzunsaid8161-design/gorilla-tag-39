// Sumpf-Überleben (Solo und Co-op, der Host simuliert): Wasser steigt, Plattformen sinken, das Monster jagt
import * as THREE from 'three';
import { addCollider, MAP } from './world.js';
import { Gorilla } from './gorilla.js';
import { makeMonster } from './monster.js';
import { jumpscare } from './scare.js';
import { makeRescue, rescue } from './rescue.js';

const LIMIT = 180, R = 1.2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createFlood(api) {
  const { scene, camera } = api;
  let run = null;

  const net = api.net;

  function start(coop) {
    stop(); api.enter('swamp');
    const root = new THREE.Group(); scene.add(root);
    run = { root, coop, help: makeRescue(), drowned: [], dead: [], sendT: 0, t: 0, pads: [] };
    const geo = new THREE.SphereGeometry(R, 20, 14);
    for (let i = 0; i < 16; i++) {                     // Kugel = Aussehen und Kollision passen genau
      const a = i * 1.15, d = 3.5 + (i % 4) * 1.7, top = 0.7 + (i % 6) * 0.42;
      const c = V(Math.cos(a) * d, top - R, Math.sin(a) * d);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x5b7a3a, roughness: 0.8 })); mesh.position.copy(c); root.add(mesh);
      addCollider(c, c, R); run.pads.push({ c, mesh, home: c.y });
    }
    run.water = new THREE.Mesh(new THREE.PlaneGeometry(180, 180).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f4a3a, transparent: true, opacity: 0.75, roughness: 0.15, side: THREE.DoubleSide }));
    run.water.position.y = -0.4; root.add(run.water);
    run.monster = new Gorilla(scene, '', false); makeMonster(run.monster, 0); run.m = V(25, 0, 25);
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 128;
    run.cv = cv; run.tex = new THREE.CanvasTexture(cv); run.tex.colorSpace = THREE.SRGBColorSpace;
    run.hud = new THREE.Sprite(new THREE.SpriteMaterial({ map: run.tex, depthTest: false, fog: false, toneMapped: false }));
    run.hud.scale.set(0.6, 0.1, 1); run.hud.renderOrder = 99; root.add(run.hud);
  }
  function stop() {
    if (!run) return;
    for (const p of run.pads) p.c.y = -100;            // Kollision aus dem Weg räumen
    run.monster.dispose(); run.root.removeFromParent(); run.tex.dispose(); run = null;
  }
  function scared() { jumpscare(camera, run.monster.head.clone()); api.pulse(1, 900); }
  function apply(s) {
    if (s.k !== 'flood' || !run || net.host()) return;
    if (s.dead.includes(net.id()) && !run.dead.includes(net.id())) scared();
    run.t = s.t; run.dead = s.dead; run.drowned = s.drowned; run.m.fromArray(s.m);
    s.p.forEach((y, i) => run.pads[i].c.y = y);
  }
  function end(r) {
    if (!run?.coop) return;
    const bolts = Math.floor(r.secs) + (r.won ? 150 : 0);
    api.reward(bolts); api.event('flood', Math.floor(r.secs)); stop(); api.over(`${r.text} +${bolts} Bolts`);
  }
  function finish(won, text) {
    if (run.coop) { if (!run.sentOver) { run.sentOver = true; net.send({ t: 'over', won, text, secs: run.t }); } return; }
    const secs = Math.floor(run.t), bolts = secs + (won ? 150 : 0);
    api.reward(bolts); api.event('flood', secs); stop(); api.over(`${text} +${bolts} Bolts`);
  }
  function update(dt, time, head, paused, pose) {
    if (!run) return;
    if (MAP !== 'swamp' || api.busy() || (run.coop && !net.on())) return stop();
    if (!paused || run.coop) {
      dt = Math.min(dt, 0.05); run.t += dt;
      const lead = !run.coop || net.host(), me = run.coop ? net.id() : 0, out = run.dead.includes(me) || run.drowned.includes(me);
      const all = [{ id: me, head, hands: pose.map(h => h.p) }, ...(run.coop ? net.others() : [])].filter(p => !run.drowned.includes(p.id));
      if (lead && run.coop) rescue(run.help, dt, run.dead, all);
      const alive = all.filter(p => !run.dead.includes(p.id));
      const water = run.water.position.y = -0.4 + 2.6 * run.t / LIMIT;
      for (const p of run.pads) {
        const top = p.c.y + R, on = alive.some(({ head: h }) => Math.hypot(h.x - p.c.x, h.z - p.c.z) < R && h.y > top && h.y < top + 1.4);
        if (lead) p.c.y = on ? p.c.y - dt * 0.16 : Math.min(p.home, p.c.y + dt * 0.04);
        p.mesh.position.y = p.c.y; p.mesh.material.color.setHex(on ? 0xc9822f : 0x5b7a3a);
      }
      const m = run.m, dist = p => Math.hypot(p.x - m.x, p.z - m.z);
      const prey = alive.sort((a, b) => dist(a.head) - dist(b.head))[0]?.head || head;
      const dx = prey.x - m.x, dz = prey.z - m.z, len = Math.hypot(dx, dz) || 1;
      if (lead) {
        if (run.t > 10) { const s = Math.min(len, (1.3 + run.t / LIMIT * 1.2) * dt); m.x += dx / len * s; m.z += dz / len * s; }
        m.y = Math.max(1.3, water + 0.35) + Math.sin(time * 4) * 0.1;
      }
      const q = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(-dx, -dz));
      run.monster.update(m, q, [-1, 1].map(s => ({ p: V(s * 0.5, -0.4 + Math.sin(time * 6) * s * 0.3, -0.35).applyQuaternion(q).add(m), q })));
      const d = dist(head);
      api.heartbeat(out ? 0 : Math.max(0, 1 - d / 12));
      if (lead) {
        for (const p of alive) {
          const grabbed = m.distanceTo(p.head) < 1, sunk = run.t > 2 && p.head.y < water - 0.05;
          if (run.help.safe.has(p.id) || (!grabbed && !sunk)) continue;
          if (!run.coop) { const caught = m.distanceTo(head) < 1; if (caught) scared(); return finish(false, caught ? 'Erwischt!' : 'Untergegangen!'); }
          (grabbed ? run.dead : run.drowned).push(p.id); if (grabbed && p.id === me) scared();
        }
        if (run.coop && (run.sendT += dt) > 0.1) { run.sendT = 0; net.send({ t: 'sync', s: { k: 'flood', t: run.t, dead: run.dead, drowned: run.drowned, m: m.toArray(), p: run.pads.map(p => +p.c.y.toFixed(2)) } }); }
        if (run.coop && all.every(p => run.dead.includes(p.id) || run.drowned.includes(p.id))) return finish(false, 'Alle erwischt!');
        if (run.t >= LIMIT) return finish(true, 'Überlebt!');
      }
      const g = run.cv.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, 768, 128); g.textAlign = 'center'; g.font = 'bold 42px sans-serif';
      g.fillStyle = d < 6 ? '#ff5a4a' : '#ffd35a'; g.fillText(`⏱ ${Math.ceil(LIMIT - run.t)} s · Monster ${Math.round(d)} m`, 384, 55);
      g.fillStyle = '#fff'; g.font = '30px sans-serif'; g.fillText(run.coop && run.drowned.includes(net.id()) ? 'Untergegangen, dein Team spielt weiter' : run.coop && run.dead.includes(net.id()) ? 'Gefangen! Ein Mitspieler muss dich berühren' : run.dead.length ? `Gefangen: ${run.dead.length} – mit der Hand berühren` : run.t < 10 ? 'Kletter auf die Kugeln!' : 'Orange = sinkt, spring weiter', 384, 105); run.tex.needsUpdate = true;
    }
    run.hud.position.copy(head).addScaledVector(camera.getWorldDirection(V()), 1).y += 0.27;
  }
  return { start, stop, update, end, net: apply, get stuck() { return !!run?.coop && (run.dead.includes(net.id()) || run.drowned.includes(net.id())); } };
}
