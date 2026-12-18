import { useEffect, useId, useMemo, useRef, useState } from 'react';
import BackButton from '../BackButton.jsx';
import { Search, X, Clock } from 'lucide-react';
import { suggest, SUGGESTIONS } from '../../../../shared/smartSearch.mjs';
import { fmtDistance } from '../../lib/routing.js';

const RECENT_KEY = 'pl_recent_searches';

export function readRecent() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); } catch { return []; }
}
export function pushRecent(text) {
  const t = text.trim();
  if (!t) return;
  const next = [t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* Storage is optional. */ }
}

// tebalkan bagian yang belum diketik, seperti autocomplete Google Maps
function Highlight({ text, typed }) {
  const i = text.toLowerCase().indexOf(typed.toLowerCase().trim());
  if (!typed.trim() || i !== 0) return <span className="font-semibold">{text}</span>;
  return <span>{text.slice(0, typed.trim().length)}<b className="font-bold">{text.slice(typed.trim().length)}</b></span>;
}

export default function SearchBox({ value, onChange, onSubmit, onPickPlace, pool, origin, placeholder, variant = 'panel', onFocus, onBack, autoFocus = false }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState(readRecent);
  const [debounced, setDebounced] = useState(value);
  const wrap = useRef(null);
  const input = useRef(null);
  const listId = useId();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), 120);
    return () => clearTimeout(t);
  }, [value]);

  useEffect(() => {
    const close = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  const floating = variant === 'floating';
  const start = !pool.length;
  const sugg = useMemo(() => (!start && debounced.trim() ? suggest(debounced, pool, origin) : null), [start, debounced, pool, origin]);

  const items = useMemo(() => {
    if (!sugg) {
      const defaults = [
        ...recent.map((t) => ({ kind: 'recent', text: t })),
        ...SUGGESTIONS.filter((s) => !recent.some((r) => r.toLowerCase() === s.toLowerCase())).slice(0, 5).map((t) => ({ kind: 'popular', text: t })),
      ];
      return start ? defaults.filter(item => item.text.toLowerCase().includes(value.trim().toLowerCase())) : defaults;
    }
    return [
      ...sugg.places.map((p) => ({ kind: 'place', ...p })),
      ...sugg.queries.map((q) => ({ kind: 'query', ...q })),
    ];
  }, [sugg, recent, start, value]);

  const commit = (text) => {
    onSubmit(text);
    setRecent(readRecent());
    setOpen(false);
    setActive(-1);
    input.current?.blur();
  };

  const pick = (item) => {
    if (item.kind === 'place') {
      pushRecent(item.biz.name);
      setRecent(readRecent());
      setOpen(false);
      onPickPlace(item.biz);
      return;
    }
    onChange(item.text);
    commit(item.text);
  };

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(items.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(-1, i - 1)); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && active >= 0 && items[active]) pick(items[active]);
      else if (value.trim()) commit(value);
    } else if (e.key === 'Escape') { setOpen(false); setActive(-1); }
  };

  const removeRecent = (t) => {
    const next = readRecent().filter((x) => x !== t);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* Storage is optional. */ }
    setRecent(next);
  };

  const shell = floating
    ? 'h-[52px] md:h-12 bg-white rounded-full pl-1.5 md:pl-5 pr-1.5 ring-1 ring-navy-900/10 shadow-lg shadow-navy-900/15 focus-within:ring-navy-500'
    : 'bg-white rounded-full px-4 h-12 ring-1 ring-slate-200 focus-within:bg-white focus-within:ring-navy-500';
  const showList = open && items.length > 0;
  const firstQuery = items.findIndex((x) => x.kind === 'query');
  const firstPopular = items.findIndex((x) => x.kind === 'popular');

  return (
    <div ref={wrap} className="relative">
      <div className={`flex items-center gap-1.5 transition-colors ${shell} ${showList && !floating ? '!rounded-b-none !bg-white !ring-navy-900/15' : ''}`}>
        {floating
          ? <BackButton variant="ghost" label="" onClick={onBack} className="md:hidden shrink-0 !rounded-full" />
          : null}
        <input
          ref={input}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-label="Cari usaha, kategori, atau menu"
          autoFocus={autoFocus}
          enterKeyHint="search"
          value={value}
          onChange={(e) => {
            const next = e.target.value;
            if (!next.trim() && onBack) onSubmit('');
            else onChange(next);
            setOpen(Boolean(next.trim()));
            setActive(-1);
          }}
          onFocus={() => { setRecent(readRecent()); setOpen(true); onFocus?.(); }}
          onKeyDown={onKey}
          placeholder={placeholder}
          className={`min-w-0 flex-1 outline-none text-navy-800 placeholder:text-navy-500 bg-transparent ${floating ? 'text-base' : 'text-sm'}`}
        />
        <button type="button" disabled={!value.trim()} onClick={() => commit(value)}
          aria-label="Cari" className={`grid size-10 shrink-0 place-items-center rounded-full disabled:cursor-default ${floating ? 'bg-yellow-500 text-navy-900 md:bg-transparent md:text-[#007c83] order-last md:order-none' : 'text-slate-600'} hover:bg-slate-100`}>
          <Search size={19} aria-hidden="true" />
        </button>
        {value && (
          <button type="button" onClick={() => { onChange(''); onSubmit(''); setOpen(false); input.current?.blur(); }} className="p-2 text-navy-500 hover:text-navy-800" aria-label="Hapus pencarian">
            <X size={16} />
          </button>
        )}
      </div>

      {showList && (
        <ul id={listId} role="listbox" aria-label="Saran pencarian" className={`absolute left-0 right-0 top-full z-[1300] bg-white shadow-lg shadow-navy-900/10 ring-1 ring-navy-900/15 py-1 overflow-y-auto ${floating ? 'mt-2 rounded-2xl max-h-[48dvh]' : 'rounded-b-xl max-h-[60vh]'}`}>
          {items.map((it, i) => {
            const sel = i === active;
            const base = `flex items-center gap-3 px-4 py-2 cursor-pointer ${sel ? 'bg-blue-100' : 'hover:bg-blue-50'}`;
            const header = (i === 0 && it.kind === 'recent' && 'Terakhir dicari')
              || (i === firstPopular && 'Pencarian populer')
              || (i === 0 && it.kind === 'place' && 'Tempat')
              || (i === firstQuery && 'Pencarian');
            return (
              <li key={`${it.kind}-${it.text ?? it.biz.id}`} role="presentation">
                {header && <p className="px-4 pt-2.5 pb-1 text-[11px] font-medium text-navy-500">{header}</p>}
                <div
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={sel}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => pick(it)}
                  onMouseEnter={() => setActive(i)}
                  className={base}
                >
                  {it.kind === 'place' ? (
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-navy-800 truncate"><Highlight text={it.biz.name} typed={value} /></span>
                        <span className="block text-xs text-navy-500 truncate">{it.biz.subcategory ?? it.biz.category} · {it.biz.address?.split(',')[0] ?? ''}</span>
                      </span>
                      <span className="text-[11px] text-navy-500 shrink-0 tabular-nums">{fmtDistance(it.dist)}</span>
                    </>
                  ) : it.kind === 'query' ? (
                    <>
                      <Search size={14} className="text-navy-500 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-navy-800 truncate"><Highlight text={it.text} typed={value} /></span>
                        <span className="block text-[11px] text-navy-500 truncate">{it.chips.map((c) => c.label).join(' · ')}</span>
                      </span>
                      <span className="text-[11px] text-navy-500 shrink-0">{it.count} tempat</span>
                    </>
                  ) : (
                    <>
                      {it.kind === 'recent'
                        ? <Clock size={14} className="text-navy-500 shrink-0" aria-hidden="true" />
                        : <Search size={14} className="text-navy-500/60 shrink-0" aria-hidden="true" />}
                      <span className="flex-1 text-sm text-navy-800 truncate">{it.text}</span>
                      {it.kind === 'recent' && (
                        <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); removeRecent(it.text); }} className="p-1 rounded-full text-navy-500 hover:bg-blue-200" aria-label={`Hapus "${it.text}" dari riwayat`}>
                          <X size={13} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
          {sugg && (
            <li role="presentation" className="px-4 pt-2 pb-1.5 text-[11px] text-navy-500 border-t border-blue-100 mt-1">
              Tekan Enter untuk mencari &ldquo;{value.trim()}&rdquo;
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
