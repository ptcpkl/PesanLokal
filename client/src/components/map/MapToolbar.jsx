import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function MapToolbar({ children, className }) {
  const strip = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const el = strip.current;
    const measure = () => {
      const left = el.scrollLeft > 1;
      const right = el.scrollWidth - el.clientWidth - el.scrollLeft > 1;
      setEdges(old => old.left === left && old.right === right ? old : { left, right });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(el.firstElementChild);
    el.addEventListener('scroll', measure);
    return () => { observer.disconnect(); el.removeEventListener('scroll', measure); };
  }, []);
  const scroll = sign => strip.current.scrollBy({ left: sign * strip.current.clientWidth * .7, behavior: 'smooth' });
  const arrow = 'absolute top-1/2 -translate-y-1/2 hidden md:grid place-items-center size-9 rounded-full bg-white text-slate-800 shadow-md ring-1 ring-slate-200 hover:bg-slate-100';
  return (
    <div className={className} role="toolbar" aria-label="Filter peta">
      <div ref={strip} className="overflow-x-auto no-scrollbar">
        <div className="flex gap-2 w-max p-1.5">{children}</div>
      </div>
      {edges.left && <button aria-label="Filter sebelumnya" className={arrow + ' left-0'} onClick={() => scroll(-1)}><ChevronLeft size={17}/></button>}
      {edges.right && <button aria-label="Filter berikutnya" className={arrow + ' right-0'} onClick={() => scroll(1)}><ChevronRight size={17}/></button>}
    </div>
  );
}
