export const CSV_COLUMNS = [
  { key: 'customer_name',    label: 'customer_name',    required: true,  hint: 'Full name of the customer' },
  { key: 'customer_phone',   label: 'customer_phone',   required: true,  hint: 'e.g. +923001234567' },
  { key: 'city',             label: 'city',             required: true,  hint: 'Islamabad or Rawalpindi' },
  { key: 'delivery_address', label: 'delivery_address', required: true,  hint: 'Full delivery address' },
  { key: 'amount',           label: 'amount',           required: true,  hint: 'Total PKR to collect' },
  { key: 'weight',           label: 'weight',           required: true,  hint: 'Weight in kg, e.g. 0.5' },
  { key: 'product_name',     label: 'product_name',     required: false, hint: 'Optional product description' },
  { key: 'order_ref',        label: 'order_ref',        required: false, hint: 'Optional your order ID' },
  { key: 'alternate_phone',  label: 'alternate_phone',  required: false, hint: 'Optional second phone number' },
  { key: 'prepaid',          label: 'prepaid',          required: false, hint: 'TRUE or FALSE (default FALSE)' },
];

export const SAMPLE_ROWS = [
  {
    customer_name: 'Ahmed Khan',
    customer_phone: '+923001234567',
    city: 'Islamabad',
    delivery_address: 'House 5, Street 3, F-10/2, Islamabad',
    amount: '2500',
    weight: '0.5',
    product_name: 'Fleece Jacket',
    order_ref: 'ORD-001',
    alternate_phone: '',
    prepaid: 'FALSE',
  },
  {
    customer_name: 'Sara Ahmed',
    customer_phone: '+923219876543',
    city: 'Rawalpindi',
    delivery_address: 'Flat 2, Block C, Gulraiz Housing, Rawalpindi',
    amount: '1800',
    weight: '0.3',
    product_name: 'Winter Shawl',
    order_ref: 'ORD-002',
    alternate_phone: '+923009876543',
    prepaid: 'FALSE',
  },
];

export function generateSampleCSV() {
  // Header row: mark mandatory vs optional
  const header = CSV_COLUMNS.map(c => c.required ? c.key : `${c.key} (optional)`).join(',');
  const rows = SAMPLE_ROWS.map(r =>
    CSV_COLUMNS.map(c => `"${(r[c.key] || '').replace(/"/g, '""')}"`).join(',')
  );
  return [header, ...rows].join('\n');
}

export function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return { rows: [], errors: ['File has no data rows.'] };

  // Parse header — strip " (optional)" suffix
  const rawHeader = lines[0];
  const headers = parseCSVLine(rawHeader).map(h => h.replace(/\s*\(optional\)\s*/i, '').trim().toLowerCase());

  const rows = [];
  const errors = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const values = parseCSVLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => { row[h] = (values[idx] || '').trim(); });

    const missing = CSV_COLUMNS.filter(c => c.required && !row[c.key]);
    rows.push({
      _rowNum: i + 1,
      _errors: missing.map(c => `${c.key} is required`),
      customer_name: row.customer_name || '',
      customer_phone: row.customer_phone || '',
      city: row.city || '',
      delivery_address: row.delivery_address || '',
      amount: row.amount || '',
      weight: row.weight || '',
      product_name: row.product_name || '',
      order_ref: row.order_ref || '',
      alternate_phone: row.alternate_phone || '',
      prepaid: (row.prepaid || '').toUpperCase() === 'TRUE',
    });
  }

  return { rows, errors };
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (ch === ',' && !inQuotes) {
      result.push(current); current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}
