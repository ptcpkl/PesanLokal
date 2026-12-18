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
  const arrow = 'absolute top-1/2 -translate-y-1/2 hidden md:grid place-items-center size-9 rounded-full bg-navy-800 text-yellow-500 shadow-md ring-2 ring-white hover:bg-navy-700';
  return (
    <div className={className} role="toolbar" aria-label="Filter peta">
      <div ref={strip} className={`overflow-x-auto no-scrollbar ${edges.left ? 'md:mask-l-from-[calc(100%-3rem)] md:mask-l-to-[calc(100%-2rem)]' : ''} ${edges.right ? 'md:mask-r-from-[calc(100%-3rem)] md:mask-r-to-[calc(100%-2rem)]' : ''}`}>
        <div className="flex gap-2 w-max p-1.5">{children}</div>
      </div>
      {edges.left && <button aria-label="Filter sebelumnya" className={arrow + ' left-0'} onClick={() => scroll(-1)}><ChevronLeft size={17}/></button>}
      {edges.right && <button aria-label="Filter berikutnya" className={arrow + ' right-0'} onClick={() => scroll(1)}><ChevronRight size={17}/></button>}
    </div>
  );
}
