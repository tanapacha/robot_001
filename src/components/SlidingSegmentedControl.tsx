import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

interface SlidingSegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  variant?: 'default' | 'dark' | 'nav';
  className?: string;
}

export function SlidingSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  variant = 'default',
  className = '',
}: SlidingSegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const labelsKey = options.map((o) => `${o.id}:${o.label}`).join('|');

  const measure = useCallback(() => {
    const container = containerRef.current;
    const activeBtn = btnRefs.current[value];
    if (!container || !activeBtn) {
      setThumb((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    if (width > 0) {
      setThumb({ left, width, ready: true });
    }
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const rafId = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(rafId);
  }, [measure, variant, labelsKey]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    Object.values(btnRefs.current).forEach((btn) => {
      if (btn) ro.observe(btn);
    });

    window.addEventListener('resize', measure);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => measure());
    }

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure, labelsKey, variant]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = options[(idx + 1) % options.length];
      onChange(next.id);
      btnRefs.current[next.id]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = options[(idx - 1 + options.length) % options.length];
      onChange(prev.id);
      btnRefs.current[prev.id]?.focus();
    }
  };

  const roleContainer = variant === 'nav' ? 'navigation' : 'tablist';

  return (
    <div
      ref={containerRef}
      role={roleContainer}
      aria-label={ariaLabel}
      className={`sliding-seg sliding-seg-${variant} ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className="sliding-seg-thumb"
        style={{
          transform: `translate3d(${thumb.left}px, 0, 0)`,
          width: `${thumb.width}px`,
          opacity: thumb.ready ? 1 : 0,
        }}
      />
      {options.map((opt, idx) => {
        const isActive = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              btnRefs.current[opt.id] = el;
            }}
            type="button"
            role={variant === 'nav' ? undefined : 'tab'}
            aria-current={variant === 'nav' && isActive ? 'page' : undefined}
            aria-selected={variant === 'nav' ? undefined : isActive}
            className={`sliding-seg-btn ${isActive ? 'is-active' : ''}`}
            onClick={() => onChange(opt.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
