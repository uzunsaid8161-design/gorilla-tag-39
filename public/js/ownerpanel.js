// Owner-Panel im Rollenraum: Spieler antippen, dann Rolle wählen. Rechte prüft nur der Server.
import * as THREE from 'three';

const W = 1024, H = 768, SIZE = 3.2, ROWS = 6;
const BUTTONS = [['VIP', 'VIP'], ['TESTER', 'TESTER'], ['MODERATOR', 'MOD'], ['ADMIN', 'ADMIN'], ['', 'ENTZIEHEN']];

export function createOwnerPanel(parent, x, y, z) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE * H / W), new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false }));
  mesh.position.set(x, y, z); mesh.visible = false; parent.add(mesh);
  let players = [], selected = '', page = 0, hits = [], wait = 0;
  const api = { onSet: null };
  function draw() {
    const g = c.getContext('2d'); hits = [];
    const button = (text, bx, by, bw, bh, fill, fn) => {
      g.fillStyle = fill; g.fillRect(bx, by, bw, bh); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(text, bx + bw / 2, by + bh / 2, bw - 12);
      if (fn) hits.push({ x: bx, y: by, w: bw, h: bh, fn });
    };
    g.fillStyle = '#101824'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle';
    g.font = 'bold 48px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffd60a'; g.fillText('OWNER-PANEL', W / 2, 44);
    g.font = '30px sans-serif';
    const pages = Math.max(1, Math.ceil(players.length / ROWS)); page = Math.min(page, pages - 1);
    players.slice(page * ROWS, (page + 1) * ROWS).forEach((p, i) => {
      const top = 90 + i * 80, label = `${p.online ? '●' : '○'} ${p.name} · ${p.pid} · ${p.role || 'keine Rolle'}`;
      button(label, 24, top, W - 48, 70, p.pid === selected ? '#2f5f9f' : '#222c3c', () => selected = p.pid);
    });
    button('◀', 24, 580, 150, 60, '#333d4d', () => page = Math.max(0, page - 1));
    button(`Seite ${page + 1}/${pages}`, 362, 580, 300, 60, '#101824');
    button('▶', W - 174, 580, 150, 60, '#333d4d', () => page = Math.min(pages - 1, page + 1));
    const target = players.find(p => p.pid === selected), open = target && target.role !== 'OWNER';
    BUTTONS.forEach(([role, text], i) => button(text, 24 + i * 197, 660, 188, 88, !open ? '#2a2f38' : role ? '#2c7a3f' : '#9c2b2b',
      open ? () => api.onSet?.(selected, role) : null));
    map.needsUpdate = true;
  }
  function press(px, py) {
    const hit = wait <= 0 && hits.find(h => px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h);
    if (!hit) return false;
    wait = 0.4; hit.fn(); draw(); return true;
  }
  const touching = [false, false], local = new THREE.Vector3(), ray = new THREE.Raycaster();
  api.show = on => { mesh.visible = on; if (!on) selected = ''; };
  api.data = list => { players = list; draw(); };
  api.touch = (hands, dt) => {                       // VR: mit der Hand antippen
    wait -= dt;
    return hands.some((h, i) => {
      mesh.worldToLocal(local.copy(h.p));
      const near = mesh.visible && Math.abs(local.z) < 0.14 && Math.abs(local.x) < SIZE / 2 && Math.abs(local.y) < SIZE * H / W / 2;
      const first = near && !touching[i]; touching[i] = near;
      return first && press((local.x / SIZE + 0.5) * W, (0.5 - local.y / (SIZE * H / W)) * H);
    });
  };
  api.click = camera => {                            // PC: Bildschirmmitte anklicken
    if (!mesh.visible) return false;
    ray.setFromCamera(new THREE.Vector2(), camera); ray.far = 7;
    const hit = ray.intersectObject(mesh)[0];
    return !!hit && press(hit.uv.x * W, (1 - hit.uv.y) * H);
  };
  draw();
  return api;
}
