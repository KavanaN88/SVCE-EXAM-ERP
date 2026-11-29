import { useEffect, useRef, type ReactNode } from 'react';

export function Asset({ file, className = '', label = '' }: { file: string; className?: string; label?: string }) {
  return <img className={className} src={`/assets/${file}.svg`} alt={label} draggable={false} />;
}

export function Close({ onClose }: { onClose: () => void }) {
  return <button className="close-button" aria-label="Close overlay" onClick={onClose}>×</button>;
}

export function Modal({ children, className = '', label, onClose }: {
  children: ReactNode; className?: string; label: string; onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab') {
        const items = ref.current?.querySelectorAll<HTMLElement>('button, input, select, [tabindex="0"]');
        if (!items?.length) return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); previous?.focus(); };
  }, [onClose]);
  return <div className={`overlay-layer ${className.includes('profile') ? 'profile-layer' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={`modal ${className}`}>{children}</div>
  </div>;
}

export function PortalHeader({ onProfile, onNotifications, query, setQuery }: {
  onProfile: () => void; onNotifications: () => void; query: string; setQuery: (value: string) => void;
}) {
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'k') { event.preventDefault(); search.current?.focus(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return <header className="portal-header">
    <div className="college"><Asset file="5994b" label="Sri Venkateshwara College of Engineering crest" /><div><h2>Sri Venkateshwara College of Engineering</h2><p>Exam Section</p></div></div>
    <div className="workspace-search"><Asset file="ccd92" /><input ref={search} aria-label="Search your workspace" placeholder="Search your workspace" value={query} onChange={e => setQuery(e.target.value)} /><span>⌘ K</span></div>
    <button className="notifications" aria-label="Notifications" onClick={onNotifications}><Asset file="78ff4" /><Asset file="0f528" className="unread" /></button>
    <div className="account-divider" />
    <button className="account" onClick={onProfile} aria-label="Open My Profile"><span className="avatar"><Asset file="91058" /><span>AP</span></span><span className="account-copy"><strong>Dr. Rajesh Jirkar</strong><small>rajesh.j@svce.ac.in</small></span><Asset className="account-chevron" file="caf50" /></button>
  </header>;
}

export function Dock({ onNavigate }: { onNavigate: (module: string) => void }) {
  return <nav className="dock" aria-label="ERP modules">
    {['Dashboard', 'Fees', 'Data', 'Hall Ticket', 'More'].map(item => <button key={item} onClick={() => onNavigate(item)} aria-current={item === 'Fees' ? 'page' : undefined}>
      <span className="dock-icon">{item === 'Dashboard' ? <Asset file="a6ae2" /> : item === 'Fees' ? <span className="rupee">₹</span> : item === 'More' ? <Asset file="c2988" /> : null}</span><span>{item}</span>
    </button>)}
  </nav>;
}
