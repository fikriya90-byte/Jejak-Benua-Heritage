# Jejak Benua Heritage — Arsip Cagar Budaya • Kalimantan Timur

Aplikasi web statis (*offline-first* dengan dukungan sinkronisasi Supabase PostgreSQL & Auth untuk administrator dan layanan kontribusi warga) untuk dokumentasi, peta sebaran, ruang kajian material, dan Studio Lensa Waktu Cagar Budaya Provinsi Kalimantan Timur (mengacu pada **UU No. 11 Tahun 2010**).

## Pengembangan Lokal

```bash
npm install
npm run dev
```

Pemeriksaan tipe dan build produksi:

```bash
npm run lint
npm run build
```

Hasil build statis berada di folder `dist/` dengan jalur aset relatif (`base: './'`) dan hash routing (`#/...`) sehingga langsung kompatibel untuk hosting di root domain maupun sub-path repositori GitHub Pages (`https://<username>.github.io/<nama-repo>/`).

## Deploy ke GitHub Pages & Konfigurasi Supabase

1. Buat proyek di [Supabase](https://supabase.com) dan jalankan seluruh SQL di `supabase/schema.sql` melalui **SQL Editor**.
2. Di **Supabase → Authentication → URL Configuration**, tambahkan URL situs Anda (misalnya `https://<username>.github.io/Jejak-Benua-Heritage/` dan `http://localhost:3000/`) ke **Redirect URLs**, lalu aktifkan provider **Email** dan **Google**.
3. Di GitHub repository, buka **Settings → Secrets and variables → Actions**, lalu tambahkan:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_GOOGLE_OAUTH_CLIENT_ID` (opsional, untuk sinkronisasi otomatis Google Drive & Gmail di Panel Admin)
4. Buka **Settings → Pages → Build and deployment → Source** dan pilih **GitHub Actions**.
5. Push kode ke branch `main` atau `master` — workflow `.github/workflows/deploy.yml` akan menjalankan `npm ci`, `npm run lint`, `npm run build`, dan menerbitkan `./dist` ke GitHub Pages.
