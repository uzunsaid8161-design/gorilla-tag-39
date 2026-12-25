// Rollen liegen nur auf dem Server. Eintragen in roles.json: { "spieler-id": "OWNER" }
import fs from 'node:fs';
import crypto from 'node:crypto';
const file = new URL('./roles.json', import.meta.url);
export const ROLES = ['OWNER', 'ADMIN', 'MODERATOR', 'TESTER', 'VIP'];
// Feste Spieler-ID aus dem geheimen Geräteschlüssel. Die ID darf jeder sehen, der Schlüssel bleibt geheim.
export const playerId = key => typeof key === 'string' && key.length >= 16 && key.length <= 64
  ? crypto.createHash('sha256').update('player:' + key).digest('hex').slice(0, 12) : '';
let roles = {}, stamp = 0, broken = false;
function load() {
  try {                                   // Änderungen gelten ohne Neustart
    const t = fs.statSync(file).mtimeMs;
    if (t !== stamp) { roles = JSON.parse(fs.readFileSync(file, 'utf8')); stamp = t; }
    broken = false;
  } catch (e) { roles = {}; stamp = 0; broken = e.code !== 'ENOENT'; if (broken) console.error('roles.json fehlerhaft:', e.message); }
}
export function roleOf(id) {
  load();
  const r = String(Object.hasOwn(roles, id) ? roles[id] : '').toUpperCase();
  return ROLES.includes(r) ? r : '';
}
export const assignedIds = () => { load(); return Object.keys(roles).filter(roleOf); };
// Vom Owner-Panel: OWNER wird nur von Hand in roles.json vergeben oder entzogen
export function setRole(id, role) {
  if (!/^[0-9a-f]{12}$/.test(id) || (role && (role === 'OWNER' || !ROLES.includes(role))) || roleOf(id) === 'OWNER' || broken) return false;
  const next = { ...roles };
  if (role) next[id] = role; else delete next[id];
  try {                                   // erst daneben schreiben, dann tauschen: nie halbe Datei
    const tmp = new URL('./roles.json.tmp', import.meta.url);
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + '\n'); fs.renameSync(tmp, file);
  } catch (e) { console.error('roles.json nicht gespeichert:', e.message); return false; }
  roles = next; stamp = fs.statSync(file).mtimeMs;
  return true;
}
