import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from './icons';

export function Sheet({ title, sub, onClose, children }: { title: string; sub?: string; onClose(): void; children: ComponentChildren }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); before?.focus?.(); };
  }, []);
  return (
    <div class="sheet" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} style={{ outline: 'none' }}>
        <header>
          <div style={{ minWidth: 0 }}><h1 style={{ fontSize: '26px' }}>{title}</h1>{sub && <p class="soft">{sub}</p>}</div>
          <button class="icon" aria-label="Kapat" onClick={onClose}><Icon name="close" /></button>
        </header>
        {children}
      </section>
    </div>
  );
}
