// Tägliche Aufträge: Fortschritt im Browser (me.daily)
const TASKS = { ore: ['Zerlege 10 Erze in der Mine', 10, 80], night: ['Sichere 3 Fundstücke in der Nacht-Expedition', 3, 120], flood: ['Überlebe 60 s im Sumpf', 60, 120] };

export function createDaily(me, save, hats, show) {
  function today() {
    const date = new Date().toLocaleDateString('sv');   // lokales Datum
    if (me.daily?.date !== date) me.daily = { date, prog: {}, done: [] };
    return me.daily;
  }
  function text() {
    const d = today();
    return Object.entries(TASKS).map(([k, [name, goal, bolts]]) => `${d.done.includes(k) ? '✔' : `${d.prog[k] || 0}/${goal}`}  ${name} (+${bolts})`).join('\n');
  }
  // Erze und Fundstücke zählen zusammen, beim Sumpf zählt der beste Versuch
  function event(k, n = 1) {
    const d = today(), [, goal, bolts] = TASKS[k];
    if (d.done.includes(k) || !n) return;
    d.prog[k] = Math.min(goal, k === 'flood' ? Math.max(d.prog[k] || 0, n) : (d.prog[k] || 0) + n);
    if (d.prog[k] >= goal) {
      d.done.push(k); me.bananas += bolts;
      if (d.done.length === 3) {                        // alle drei: ein neuer Hut
        const i = hats.findIndex(([, price], i) => price !== 999 && !me.owned.includes('h' + i));
        if (i >= 0) me.owned.push('h' + i); else me.bananas += 100;
      }
    }
    save(); show(text());
  }
  show(text());
  return { event, text };
}
