# Shift Terakhir

Game 3D *first-person psychological horror* pendek bergaya **Fears to Fathom** dengan estetika low-poly PS1/PS2 + VHS camcorder, berlatar kehidupan malam di Indonesia. Dibangun menggunakan **Three.js + TypeScript + Vite + Capacitor (iOS)** melalui **OhMyGame**.

---

## Episode

### Episode 1 — *Jaya Mart 24 Jam*
Menjaga shift malam sendirian di minimarket 24 jam pinggir jalan raya saat hujan deras (01:15 – 02:20 WIB).
- Rutinitas kasir, *restock* kulkas dari gudang, membuang sampah ke parkiran depan, dan melayani pelanggan malam.
- Memantau **Monitor CCTV 4-Channel** & membalas chat HP dari rekan kerja (Rian).
- Fase *blackout*, AI patroli penyusup bersenter, 4 spot persembunyian (kolong kasir, loker gudang, pojok kulkas, ruang kantor gudang), dan mekanik tahan napas hingga patroli polisi tiba.

### Episode 2 — *Kamar 304 (Kostan Lantai 2)*
Teror realistis di kostan lantai 2 (Kamar 304, kamar mandi, balkon, dan koridor 301–304).
- Mengintip lewat **lubang intip pintu (*peephole*)**, membalas chat Dina, ketukan pintu & gagang pintu dicoba dari luar.
- Fase *blackout* balkon, 3 spot sembunyi, checkpoint, dan cabang ending.

---

## Kontrol

| Aksi | Desktop (Keyboard + Mouse) | Mobile / iOS (Touch) |
| :--- | :--- | :--- |
| Bergerak | `W A S D` | Virtual Joystick (kiri) |
| Lihat Sekeliling | Mouse (Pointer Lock) / `←` `→` | Geser layar kanan |
| Jalan Cepat | `Shift` | — |
| Jongkok | `Ctrl` / `C` | Tombol Jongkok |
| Interaksi / Sembunyi | `E` / Klik Kiri | Tombol Interaksi |
| Buka / Tutup HP | `Tab` / `P` | Tombol HP |
| Pilih Balasan Chat/Dialog | Klik / `1` `2` | Tap pilihan |
| Tahan Napas (Stealth) | Tahan `Space` | Tahan tombol Tahan Napas |

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Build produksi web:

```bash
npm run build
npm run preview
```

---

## Build iOS (`.ipa`)

Proyek ini sudah dilengkapi **Capacitor iOS (`ios/`)** dan workflow GitHub Actions macOS ([`.github/workflows/build-ios-ipa.yml`](.github/workflows/build-ios-ipa.yml)).

- **Otomatis di GitHub Actions (Tanpa Mac):** Setiap push ke branch `main` (atau klik **Actions → Build iOS IPA (Shift Terakhir) → Run workflow**) akan menghasilkan artifact **`ShiftTerakhir-iOS-IPA`** berisi `ShiftTerakhir-unsigned.ipa` untuk di-sideload lewat AltStore / Sideloadly / SideStore.
- Panduan lengkap Xcode & Safari PWA tersedia di [`IOS_BUILD_GUIDE.md`](IOS_BUILD_GUIDE.md).
