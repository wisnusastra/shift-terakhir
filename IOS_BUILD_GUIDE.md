# Panduan Build File `.ipa` iOS — Shift Terakhir

Karena Apple mewajibkan **macOS + Xcode (`xcodebuild`)** untuk mengompilasi aplikasi iOS menjadi file `.ipa`, komputer Windows tidak bisa menghasilkan binary `.ipa` secara lokal. Namun proyek ini **sudah disiapkan penuh dengan Capacitor iOS (`ios/`)** dan memiliki **2 cara termudah** untuk langsung mendapatkan file `.ipa`:

---

## Cara 1: Tanpa Mac — Build `.ipa` Gratis lewat GitHub Actions (macOS Cloud)
1. Upload/push folder proyek ini ke repository GitHub Anda.
2. Buka tab **Actions** di GitHub → pilih workflow **Build iOS IPA (Shift Terakhir)** → klik **Run workflow**.
3. Tunggu ~3–5 menit, lalu unduh artifact **`ShiftTerakhir-iOS-IPA`** berisi file **`ShiftTerakhir-unsigned.ipa`**.
4. Install file `.ipa` ke iPhone Anda menggunakan **AltStore**, **Sideloadly**, atau **SideStore** (cukup dengan Apple ID gratis).

---

## Cara 2: Menggunakan Mac + Xcode (Langsung ke iPhone / TestFlight / App Store)
1. Salin folder proyek ke Mac, lalu jalankan di Terminal:
   ```bash
   npm install
   npm run build
   npx cap sync ios
   npx cap open ios
   ```
2. Di Xcode: pilih target **App → Signing & Capabilities → pilih Team (Apple ID Anda)**.
3. Colok iPhone untuk langsung **Run (▶)**, atau pilih menu **Product → Archive → Distribute App** untuk export file **`.ipa`** (Ad Hoc / Development / App Store Connect).

---

## Cara 3: Instan Tanpa `.ipa` (PWA Fullscreen di Safari iPhone)
Buka link game di **Safari iPhone → tombol Share → Add to Home Screen** — ikon **Shift Terakhir** langsung muncul di layar utama iPhone dan berjalan *fullscreen*!
