// Dry Run: students fill in the trace table, then check it
const fmt = v => typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : typeof v === 'number' ? String(+v.toPrecision(12)) : String(v);
async function traceTable(code, inputs) {
  const cols = [], rows = [];
  let row = null, i = 0;
  const add = (col, v, line) => {
    if (!cols.includes(col)) cols.push(col);
    if (!row || col in row) { rows.push(row = {}); if (rows.length > 40) throw new Error('This trace is over 40 rows. Use smaller loops or inputs'); }
    row[col] = { v: fmt(v), line };
  };
  await runPseudo(code, {
    trace: add,
    print: (s, line) => add('OUTPUT', s, line),
    read: async () => { if (i >= inputs.length) throw new Error('Add more input values, separated by commas'); return inputs[i++]; },
    pause: async () => {},
  });
  if (cols.includes('OUTPUT')) cols.push(...cols.splice(cols.indexOf('OUTPUT'), 1));
  return { cols, rows };
}
const sameValue = (a, b) => {
  const x = a.trim().replace(/^["']|["']$/g, ''), y = b.trim();
  return x === y || (x !== '' && y !== '' && Number(x) === Number(y));
};
if (typeof document !== 'undefined') {
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const overlay = el('div', '', 'modal-overlay'), box = el('div', '', 'modal modal-wide'), head = el('div', '', 'modal-header'), body = el('div', '', 'modal-body');
  const close = el('button', '✕', 'modal-close'), inputs = el('input'), start = el('button', 'Make my table', 'btn btn-run');
  const check = el('button', 'Check answers', 'btn btn-run'), reveal = el('button', 'Show answers', 'btn btn-secondary');
  const area = el('div'), score = el('p'), actions = el('div');
  inputs.placeholder = 'Input values, e.g. 5, 12, -1';
  inputs.setAttribute('aria-label', 'Input values separated by commas');
  inputs.style.cssText = 'font:inherit;padding:8px;width:min(100%,320px);margin:0 8px 8px 0';
  area.style.cssText = 'overflow-x:auto;margin:12px 0';
  actions.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
  score.setAttribute('aria-live', 'polite');
  head.append(el('h2', 'Dry Run: complete the trace table'), close);
  actions.append(check, reveal);
  body.append(el('p', 'Trace the program in your editor. Write a value only when it changes.'), inputs, start, area, score, actions);
  box.append(head, body); overlay.append(box); document.body.append(overlay);
  let cells = [];
  const reset = () => { cells = []; area.textContent = ''; score.textContent = ''; actions.hidden = true; actions.style.display = 'none'; };
  const open = el('button', '📝 Dry Run', 'btn btn-secondary');
  document.querySelector('.topbar-right').prepend(open);
  open.onclick = () => { reset(); overlay.classList.add('open'); };
  close.onclick = () => overlay.classList.remove('open');
  start.onclick = async () => {
    reset();
    try {
      const list = inputs.value.trim() ? inputs.value.split(',').map(s => s.trim()) : [];
      const { cols, rows } = await traceTable(editor.value, list);
      if (!rows.length) { score.textContent = 'Nothing to trace yet. Write a program with variables or OUTPUT.'; return; }
      const table = el('table'), top = table.insertRow();
      table.style.borderCollapse = 'collapse';
      cols.forEach(c => { const th = el('th', c); th.style.padding = '6px'; top.append(th); });
      rows.forEach((r, n) => {
        const tr = table.insertRow();
        cols.forEach(c => {
          const field = el('input');
          field.setAttribute('aria-label', `Row ${n + 1}, ${c}`);
          field.style.cssText = 'font:inherit;width:90px;padding:6px;border:1px solid #9aa3bd';
          tr.insertCell().append(field);
          cells.push({ field, want: r[c] });
        });
      });
      area.append(table); actions.hidden = false; actions.style.display = 'flex';
    } catch (e) { score.textContent = e.line ? `Line ${e.line}: ${e.message}` : e.message; }
  };
  check.onclick = () => {
    let right = 0, total = 0; const lines = new Set();
    cells.forEach(({ field, want }) => {
      const ok = sameValue(field.value, want?.v ?? '');
      if (want) { total++; if (ok) right++; else lines.add(want.line); }
      const shown = want || field.value.trim();
      field.style.background = !shown ? '' : ok ? '#c9f2d8' : '#ffd3da';
      field.style.color = shown ? '#0f1430' : '';
      field.title = ok ? 'Correct' : 'Check this value';
    });
    const extra = cells.filter(c => !c.want && c.field.value.trim()).length;
    score.textContent = `${right} of ${total} values correct` + (extra ? `, ${extra} extra value(s)` : '') + (lines.size ? `. Look again at line(s) ${[...lines].join(', ')}.` : extra ? '.' : '. Well done!');
  };
  reveal.onclick = () => cells.forEach(({ field, want }) => { field.value = want?.v ?? ''; field.style.background = ''; field.style.color = ''; });
}
