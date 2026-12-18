// Source artwork is 2048 × 682. Crop transparent padding in the layout,
// keeping the pin and period outside the text-only contrast filter.
const parts = [
  { name: 'pin', x: 0, width: 400 },
  { name: 'word', x: 400, width: 1554 },
  { name: 'period', x: 1954, width: 94 },
];

export default function BrandLogo({ dark = false, compact = false, className = '' }) {
  const width = compact ? parts[0].width : 2048;
  return (
    <span role="img" aria-label="PesanLokal" className={`flex items-center ${className}`}
      style={{ aspectRatio: `${width} / 480` }}>
      {(compact ? parts.slice(0, 1) : parts).map(part => (
        <span key={part.name} data-brand-part={part.name} aria-hidden="true"
          className="relative block h-full overflow-hidden"
          style={{ width: `${100 * part.width / width}%` }}>
          <img src="/pesanlokal.webp" alt="" draggable={false}
            className="absolute max-w-none transition-[filter] duration-300 motion-reduce:transition-none"
            style={{
              width: `${100 * 2048 / part.width}%`,
              left: `${-100 * part.x / part.width}%`,
              top: '-21%',
              filter: dark && part.name === 'word' ? 'brightness(0) invert(1)' : 'none',
            }}
          />
        </span>
      ))}
    </span>
  );
}
