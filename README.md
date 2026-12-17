# Conference Energy Reveal (`conference-energy-reveal`)

Aplikasi web interaktif *real-time* untuk gimmick area **Conference / Summit / Townhall**:

1. **Login Peserta dengan Nama Asli (Google Sign-In)**: Peserta memindai QR Code di layar panggung, masuk menggunakan akun Google masing-masing, dan dapat memastikan Nama Lengkap Asli serta Instansi/Divisi tercatat rapi untuk pengumuman pemenang *reward*.
2. **Kirim Energy & Live Logo Reveal (`Layar Utama`)**:
   - **Mode HP Peserta (`Kirim Energy`)**: Tombol pemancar energi interaktif dengan umpan balik suara harmonik, getar haptik, indikator *combo streak*, dan *batching* pintar bebas *lag* meski ratusan peserta melakukan klik serentak.
   - **Mode Proyektor Panggung (`Layar Utama`)**: Menampilkan kode QR bergabung otomatis, pancaran nama peserta yang sedang mengirim energi secara *live*, dan efek **Logo Acara** yang terbuka/menyala bertahap dari `0%` hingga `100%` (*Fullscreen Projector Mode*).
   - **Panel Panitia**: Mengunggah file **Logo Kustom Acara** (`PNG / SVG / WebP / JPG`) atau memilih emblem bawaan, mengatur target total energi (`250` – `1.000.000`), menjeda/membuka sesi sebelum aba-aba MC, serta memulai **Ronde Baru** (reset skor ke `0`).
3. **Statistik Akhir & Podium Pemenang Reward (`Statistik & Reward`)**:
   - Menampilkan total energi, total klik, jumlah peserta, **Podium Top 1–3 Peraih Reward Gimmick**, tabel peringkat lengkap dengan pencarian nama, serta ekspor **`.csv`** untuk panitia.

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:5173` di browser.

---

## Mengaktifkan Database & Login Google di Project Firebase Anda (`petpon-99cc9` atau Project Baru)

Seluruh koleksi pada aplikasi ini sudah di-*namespace* menggunakan awalan `conf*` (`confSessions`, `confParticipants`, `confEnergyPulses`, `confPrivateProfiles`) sehingga **aman digabungkan** di project Firebase yang sama (misalnya `petpon-99cc9` bersama `virtuoso-piano-studio`) tanpa bentrok data.

1. Buka [Firebase Console](https://console.firebase.google.com/?utm_source=antigravity) dengan akun Google Anda (`reimundoraynaldo@gmail.com`).
2. Pastikan **Authentication → Sign-in method → Google** sudah aktif.
3. Buka **Firestore Database → Rules**:
   - Jika menggunakan project Firebase khusus untuk aplikasi ini, salin seluruh isi file `firestore.rules`.
   - Jika menggabungkan ke project `petpon-99cc9` yang sudah memiliki aturan `piano*`, cukup salin blok di antara `// --- BEGIN CONFERENCE ENERGY REVEAL RULES ---` hingga `// --- END CONFERENCE ENERGY REVEAL RULES ---` dari file `firestore.rules` dan tempelkan tepat di dalam `match /databases/{database}/documents { ... }` lalu klik **Publish**.
4. Setelah deploy ke Vercel, tambahkan domain aplikasi Anda (misalnya `conference-energy-reveal.vercel.app`) ke **Firebase Console → Authentication → Settings → Authorized domains**.

---

## Deploy dari GitHub ke Vercel

1. Buka Vercel Dashboard → **Add New Project** → pilih repositori GitHub `raynaldofr/conference-energy-reveal`.
2. Konfigurasi `vercel.json` sudah otomatis mengatur `npm run build` dan direktori output `dist`.
3. Klik **Deploy** — aplikasi langsung siap digunakan di layar proyektor (`?view=stage`) maupun HP peserta!
