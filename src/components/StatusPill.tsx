import { DesignationStatus, LegalStatus, SpatialVisibility } from '../types/strata';

export function DesignationBadge({ status }: { status: DesignationStatus | LegalStatus }) {
  const normalized: 'ditetapkan' | 'pengkajian' | 'odcb' =
    status === 'Ditetapkan' || status === 'Cagar Budaya'
      ? 'ditetapkan'
      : status === 'Dalam Pengkajian'
        ? 'pengkajian'
        : 'odcb';

  const map = {
    ditetapkan: {
      fg: 'var(--status-ditetapkan-fg)',
      border: 'var(--status-ditetapkan-border)',
      bg: 'var(--status-ditetapkan-bg)',
    },
    pengkajian: {
      fg: 'var(--status-pengkajian-fg)',
      border: 'var(--status-pengkajian-border)',
      bg: 'var(--status-pengkajian-bg)',
    },
    odcb: {
      fg: 'var(--status-odcb-fg)',
      border: 'var(--status-odcb-border)',
      bg: 'var(--status-odcb-bg)',
    },
  };
  const s = map[normalized];
  const label = status === 'ODCB' ? 'ODCB (Diduga)' : status;
  return (
    <span
      className="inline-flex items-center whitespace-nowrap rounded-[2px] border px-2 py-0.5 font-mono text-[11px] font-medium"
      style={{ color: s.fg, borderColor: s.border, backgroundColor: s.bg }}
    >
      {label}
    </span>
  );
}

export function VisibilityBadge({ visibility }: { visibility: SpatialVisibility }) {
  if (visibility === 'terkabur_ketat') {
    return (
      <span
        className="inline-flex items-center whitespace-nowrap rounded-[2px] border px-2 py-0.5 font-mono text-[11px] font-medium"
        style={{
          color: 'var(--status-redacted-fg)',
          borderColor: 'var(--status-redacted-border)',
          backgroundColor: 'var(--status-redacted-bg)',
        }}
      >
        Zona Terkabur
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center whitespace-nowrap rounded-[2px] border px-2 py-0.5 font-mono text-[11px] font-medium"
      style={{
        color: 'var(--status-ditetapkan-fg)',
        borderColor: 'var(--status-ditetapkan-border)',
        backgroundColor: 'var(--status-ditetapkan-bg)',
      }}
    >
      Publik Presisi
    </span>
  );
}

export function HonestyTag({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
      {label}
    </span>
  );
}
