# Security Specification — Jejak Benua Heritage Firestore

## 1. Data Invariants
1. **Default-Deny Catch-All:** Semua path di luar 6 koleksi terdeklarasi + `/test/connection` (read-only) ditolak (`allow read, write: if false;`).
2. **Spatial Obfuscation Lock:** Pada `/public_heritages/{heritageId}`, jika `statusHukum == 'ODCB'` atau `rawanPenjarahan == true`, maka `mapVisibility` WAJIB `'terkabur_ketat'`, `lat == null`, `lng == null`, dan `mapsUrl == ''`.
3. **10 Official East Kalimantan Regencies:** `keteranganDetail.kabKota` wajib masuk daftar tepat 10 Kabupaten/Kota resmi Provinsi Kalimantan Timur.
4. **Strict RBAC (No Self-Escalation):** Peran admin diperiksa melalui `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` atau email runtime terverifikasi (`fikriya90@gmail.com` dengan `email_verified == true`). Tidak ada user biasa yang dapat menulis ke `/admins/{userId}`.
5. **Immutable Ownership & Server Timestamps:** `ownerId` wajib sama dengan `request.auth.uid` pada create dan tidak boleh berubah pada update; `createdAt == request.time` pada create (immutable pada update); `updatedAt == request.time` pada create/update.
6. **Zero Draft Leakage:** Pada `/articles/{articleId}`, pembacaan publik (`get`/`list`) hanya diizinkan jika `resource.data.statusPublikasi == 'Publikasi'`.
7. **Report Privacy & Terminal Lock:** Pada `/citizen_reports/{reportId}`, pelapor hanya bisa membaca laporannya sendiri (`ownerId == request.auth.uid`) dan membuat status awal `'Baru'`. Setelah berstatus `'Selesai'`, non-admin tidak dapat mengubahnya.
8. **Size & Array Bounds:** Semua string dibatasi `.size()` dan array `fotoUrls` dibatasi `<= 10` item.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **ODCB Coordinate Leak:** Write `public_heritages` with `statusHukum: "ODCB"`, `lat: -0.5`, `lng: 117.1` -> DENIED.
2. **Rawan MapsUrl Leak:** Write `public_heritages` with `rawanPenjarahan: true`, `mapsUrl: "https://maps.google.com/..."` -> DENIED.
3. **Outside Kaltim Regency:** Write `public_heritages` with `kabKota: "Kota Tarakan"` -> DENIED.
4. **Ghost Field Shadow Write:** Write `public_heritages` with extra key `isAdminApproved: true` -> DENIED (`hasOnly`).
5. **Admin Self-Escalation:** Non-admin writes `/admins/{uid}` -> DENIED.
6. **Email Spoof (Unverified):** User with `email: "fikriya90@gmail.com"`, `email_verified: false` writes `site_settings` -> DENIED.
7. **Draft Article Scrape:** Unauthenticated `list` on `/articles` without `where('statusPublikasi', '==', 'Publikasi')` -> DENIED.
8. **Private Coordinate Theft:** Non-admin reads `/admin_heritages_private/{id}` -> DENIED.
9. **Report Status Jump:** Citizen creates report with `status: "Selesai"` -> DENIED.
10. **Cross-User Report Read:** User A reads User B's `/citizen_reports/{id}` -> DENIED.
11. **Oversized ID Poisoning:** Write `/public_heritages/` with 200-char ID or invalid chars (`$!`) -> DENIED (`isValidId`).
12. **Client Timestamp Tamper:** Create doc with `createdAt` set to past date instead of `request.time` -> DENIED.
