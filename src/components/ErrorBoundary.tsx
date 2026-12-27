import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Terjadi gangguan pada tampilan.' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-xl px-5 py-20">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--status-redacted-fg)]">
              Peringatan Sistem
            </p>
            <h1 className="mt-2 font-serif text-2xl font-normal text-[var(--text-primary)]">
              Jejak Benua Heritage
            </h1>
            <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              Terjadi kendala saat memproses data atau koneksi Firestore. Muat ulang halaman untuk
              kembali ke mode arsip lokal.
            </p>
            <pre className="mt-4 overflow-x-auto border border-[var(--border-divider)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] text-[var(--text-secondary)]">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-white"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
