import { useState } from 'react';
import SelectMenu from './SelectMenu';

const pad = n => String(n).padStart(2, '0');
const numbers = (length, start = 0) => Array.from({ length }, (_, i) => [pad(i + start), pad(i + start)]);
const months = 'Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'
  .split(' ').map((name, i) => [pad(i + 1), name]);
const hours = numbers(24);
const minutes = numbers(60);

export function DateField({ value, onChange, error, future = false }) {
  const [parts, setParts] = useState(() => value ? value.split('-') : ['', '', '']);
  const [year, month] = parts;
  const [current] = useState(() => new Date().getFullYear());
  const years = Array.from({ length: 121 }, (_, i) => [String(current + (future ? i : -i)), String(current + (future ? i : -i))]);
  const limit = (y, m) => m ? new Date(Number(y || 2000), Number(m), 0).getDate() : 31;
  function update(index, v) {
    const next = [...parts];
    next[index] = v;
    if (Number(next[2]) > limit(next[0], next[1])) next[2] = '';
    setParts(next);
    onChange(next.every(Boolean) ? next.join('-') : '');
  }
  return <div className="grid grid-cols-[1fr_1.4fr_1.2fr] gap-1.5">
    {[[2, 'Hari', numbers(limit(year, month), 1)], [1, 'Bulan', months], [0, 'Tahun', years]].map(([i, label, options]) =>
      <SelectMenu key={i} label={label} value={parts[i]} options={options} invalid={!!error} onChange={v => update(i, v)}
        className="flex min-w-0 items-center justify-between gap-1 rounded-xl border border-blue-300 bg-white px-2 py-3 text-sm text-navy-800 aria-invalid:border-danger"/>)}
  </div>;
}

export function TimeField({ label, value, onChange }) {
  const parts = (value || '').split(':');
  return <div role="group" aria-label={label} className="inline-flex items-center rounded-xl border border-blue-200 bg-blue-50 text-sm text-navy-800 tabular-nums">
    {[hours, minutes].map((options, i) => <div key={i} className="flex items-center">
      {i === 1 && <span>:</span>}
      <SelectMenu compact label={i ? label.replace('Jam', 'Menit') : label} options={options} value={parts[i] || '00'}
        className="flex items-center justify-center gap-0.5 rounded-lg px-1.5 min-h-10 hover:bg-blue-200"
        onChange={v => onChange(i ? (parts[0] || '00') + ':' + v : v + ':' + (parts[1] || '00'))}/>
    </div>)}
  </div>;
}
