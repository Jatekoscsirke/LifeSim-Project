/** Small building blocks shared by every screen: the IPC bridge, the logo and the gold headings. */
import type { ReactNode } from 'react';
import { KEY_PROVIDERS, type AiMode } from '../../shared/api';
import { Icon } from './icons';

export const api = window.hollow;

export function aiLabel(mode: AiMode): string {
  return mode === 'mock'
    ? 'Mock (free, offline)'
    : (KEY_PROVIDERS.find((p) => p.id === mode)?.label ?? mode);
}

export function Logo() {
  return (
    <div className="logo">
      <small>THE</small>
      <span>HOLLOW AGE</span>
    </div>
  );
}

export function Ribbon({ children }: { children: ReactNode }) {
  return (
    <div className="ribbon">
      <Icon name="star" size={16} />
      <span>{children}</span>
    </div>
  );
}

export function SectionTitle({ icon = 'star', children }: { icon?: string; children: ReactNode }) {
  return (
    <h3 className="section-title">
      <Icon name={icon} size={14} /> {children}
    </h3>
  );
}

/** An error from the main process in plain words, without Electron's "Error invoking remote method" wrapper. */
export function errorText(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  return text.replace(/^Error invoking remote method '[^']*': (?:\w*Error: )?/, '');
}
