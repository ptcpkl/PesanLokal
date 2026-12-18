import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export default function SelectMenu({ label, options, value, onChange, className, icon: Icon, compact, invalid }) {
  const id = useId();
  const trigger = useRef(null);
  const list = useRef(null);
  const search = useRef({ time: 0, text: '' });
  const selected = options.findIndex(([key]) => key === value);
  const [cursor, setCursor] = useState(null);
  const open = cursor !== null;

  // Render outside scrollable toolbars and panels so they cannot clip the list.
  useLayoutEffect(() => {
    if (!open) return;
    const position = () => {
      const rect = trigger.current.getBoundingClientRect();
      const width = Math.min(innerWidth - 24, Math.max(rect.width, compact ? 106 : 184));
      const below = innerHeight - rect.bottom;
      const above = below < 240 && rect.top > below;
      Object.assign(list.current.style, {
        width: width + 'px',
        left: Math.max(12, Math.min(rect.left, innerWidth - width - 12)) + 'px',
        top: above ? 'auto' : rect.bottom + 6 + 'px',
        bottom: above ? innerHeight - rect.top + 6 + 'px' : 'auto',
        maxHeight: Math.min(300, (above ? rect.top : below) - 18) + 'px',
      });
    };
    const outside = e => {
      if (!list.current?.contains(e.target) && !trigger.current?.contains(e.target)) setCursor(null);
    };
    position();
    window.addEventListener('resize', position);
    document.addEventListener('scroll', position, true);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    return () => {
      window.removeEventListener('resize', position);
      document.removeEventListener('scroll', position, true);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
    };
  }, [open, compact]);

  useLayoutEffect(() => {
    if (open) list.current.children[cursor]?.scrollIntoView({ block: 'nearest' });
  }, [cursor, open]);

  function choose(i) {
    setCursor(null);
    trigger.current.focus({ preventScroll: true });
    onChange(options[i][0]);
  }

  function keyDown(e) {
    const last = options.length - 1;
    if (e.key === 'Tab') return setCursor(null);
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && open) { setCursor(null); e.stopPropagation(); }
    else if (e.key === 'Enter' || e.key === ' ') {
      if (open) choose(cursor);
      else setCursor(Math.max(0, selected));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      setCursor(Math.min(last, Math.max(0, (cursor ?? selected) + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Home') setCursor(0);
    else if (e.key === 'End') setCursor(last);
    else if (e.key.length === 1) {
      const now = Date.now();
      const text = (now - search.current.time < 800 ? search.current.text : '') + e.key.toLowerCase();
      search.current = { text, time: now };
      const match = options.findIndex(([, name]) => name.toLowerCase().startsWith(text));
      if (match >= 0) setCursor(match);
    } else return;
    e.preventDefault();
  }

  return <>
    <button type="button" ref={trigger} role="combobox" aria-label={label} aria-expanded={open}
      aria-invalid={invalid || undefined} aria-controls={open ? id : undefined}
      aria-activedescendant={open ? id + cursor : undefined} onKeyDown={keyDown}
      onClick={() => setCursor(open ? null : Math.max(0, selected))}
      className={className + ' focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600'}>
      {Icon && <Icon size={15}/>}
      <span className="truncate">{options[selected]?.[1] ?? label}</span>
      <ChevronDown size={compact ? 12 : 14} className={'shrink-0 transition-transform ' + (open ? 'rotate-180' : '')}/>
    </button>
    {open && createPortal(
      <div ref={list} id={id} role="listbox" aria-label={label}
        className="fixed z-[10000] overflow-y-auto overscroll-contain rounded-2xl bg-white shadow-xl ring-1 ring-navy-800/10 p-1.5 text-sm text-navy-800">
        {options.map(([key, name], i) => (
          <div key={key} id={id + i} role="option" aria-selected={selected === i}
            onMouseDown={e => e.preventDefault()} onClick={() => choose(i)}
            className={'flex items-center justify-between gap-2 min-h-11 px-3 rounded-xl cursor-pointer hover:bg-blue-100 ' +
              (cursor === i ? 'bg-blue-100 ' : '') + (selected === i ? 'font-bold text-teal-700' : '')}>
            <span className="break-words min-w-0">{name}</span>{selected === i && <Check size={16} className="shrink-0"/>}
          </div>
        ))}
      </div>, document.body)}
  </>;
}
