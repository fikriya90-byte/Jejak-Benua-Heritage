# Jejak Benua Heritage — Arsip Cagar Budaya • Kalimantan Timur

Aplikasi web statis (*offline-first* dengan dukungan sinkronisasi Firebase Firestore untuk administrator dan layanan kontribusi warga) untuk dokumentasi, peta sebaran, ruang kajian material, dan Studio Lensa Waktu Cagar Budaya Provinsi Kalimantan Timur (mengacu pada **UU No. 11 Tahun 2010**).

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

## Deploy ke GitHub Pages

Repositori ini sudah dilengkapi workflow otomatis di `.github/workflows/deploy.yml`:

1. Push kode ke branch `main` atau `master`.
2. Di GitHub repository, buka **Settings → Pages**.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Workflow akan menjalankan `npm ci`, `npm run lint`, `npm run build`, lalu menerbitkan folder `dist/` ke GitHub Pages.

## Catatan Konfigurasi Firebase Auth

Agar fitur **Login Google** pada kolom Aduan, Donasi, Ruang Kajian, dan Panel Admin berfungsi di URL GitHub Pages Anda:

1. Buka **Firebase Console → Authentication → Settings → Authorized domains**.
2. Tambahkan domain GitHub Pages Anda (misalnya `<username>.github.io`).
