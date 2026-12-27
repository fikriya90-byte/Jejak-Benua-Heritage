import { Language, SiteSettings, StrataRoute } from '../types/strata';

interface MobileNavProps {
  route: StrataRoute;
  lang: Language;
  settings: SiteSettings;
  onNavigate: (hash: string) => void;
}

/**
 * Navigasi kapsul melayang mobile dinonaktifkan sesuai disiplin desain arsip.
 * Navigasi ponsel ditangani oleh drawer bersih "Menu / Tutup" di dalam Navbar.
 */
export function MobileNav(_props: MobileNavProps) {
  return null;
}
