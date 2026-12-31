// localStorage persistence with safe fallbacks (private mode / quota errors never crash the app).
const NS = 'cpl.';
const read = (k, d) => { try { const v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch {} };

export const store = {
  get: read, set: write,

  // Hard-marked question ids
  hard() { return new Set(read('hard', [])); },
  toggleHard(id) {
    const s = this.hard(); s.has(id) ? s.delete(id) : s.add(id);
    write('hard', [...s]); return s.has(id);
  },

  // Per-question stats: { id: { seen, correct, last } }
  qstats() { return read('qstats', {}); },
  recordAnswer(id, ok) {
    const s = this.qstats(); const e = s[id] || { seen: 0, correct: 0, last: null };
    e.seen++; if (ok) e.correct++; e.last = ok; s[id] = e; write('qstats', s);
  },

  // Session history (most recent first, max 50)
  history() { return read('history', []); },
  addSession(sess) { write('history', [sess, ...this.history()].slice(0, 50)); },

  // Acronym flashcards: ids of acronyms marked "known"
  known() { return new Set(read('known', [])); },
  setKnown(a, yes) { const s = this.known(); yes ? s.add(a) : s.delete(a); write('known', [...s]); },

  // In-progress session (resume after refresh)
  saveActive(s) { write('active', s); },
  active() { return read('active', null); },
  clearActive() { try { localStorage.removeItem(NS + 'active'); } catch {} },

  resetAll() { try { Object.keys(localStorage).filter(k => k.startsWith(NS)).forEach(k => localStorage.removeItem(k)); } catch {} },
  exportJSON() {
    const o = {}; try { Object.keys(localStorage).filter(k => k.startsWith(NS)).forEach(k => o[k] = localStorage.getItem(k)); } catch {}
    return JSON.stringify(o, null, 2);
  },
  importJSON(text) {
    const o = JSON.parse(text);
    for (const [k, v] of Object.entries(o)) if (k.startsWith(NS) && typeof v === 'string') localStorage.setItem(k, v);
  },
};
