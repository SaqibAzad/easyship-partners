// Builds a CSV in the browser and downloads it. The byte-order mark makes
// Excel read Urdu and other non-English text correctly. A cell a spreadsheet
// would run as a formula (=, @, or + / - before a non-digit) starts with an
// apostrophe; phone numbers like +92300... stay as they are.

const FORMULA = /^([=@\t\r]|[+-][^0-9\s])/;

function cell(v) {
  let s = v == null ? '' : String(v);
  if (FORMULA.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function downloadCsv(rows, name) {
  const text = `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// 2026-12-27 in Pakistan time, for file names.
export function todayStamp() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
}

export function csvDate(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString('en-GB', {
      timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return value;
  }
}
