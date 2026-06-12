# 🎮 Dots and Boxes AI — Adversarial Search Simulator

> **Tugas Kecerdasan Buatan — S1 Teknik Informatika**
> Implementasi Minimax Algorithm & Alpha-Beta Pruning dengan Visualisasi Game Tree Real-time

[![Live Demo](https://img.shields.io/badge/🌐_Live_Demo-Available-brightgreen)](https://yourdomain.my.id)
[![GitHub](https://img.shields.io/badge/GitHub-Public-blue)](https://github.com/username/adversarial-search-nim)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

---

## 📋 Deskripsi

Aplikasi web interaktif yang mensimulasikan permainan **Dots and Boxes** dengan agen AI berbasis algoritma **Minimax** dan **Alpha-Beta Pruning**. Pemain dapat bermain melawan AI atau melawan pemain lain secara langsung, sambil melihat visualisasi game tree secara real-time.

Proyek ini merupakan implementasi mandiri dari fondasi Kecerdasan Buatan dalam pemodelan lingkungan kompetitif (*zero-sum game*), sesuai topik **Pencarian Adversarial (Game Playing)**.

---

## ✨ Fitur Lengkap

### Fitur Wajib
| # | Fitur | Status |
|---|-------|--------|
| 1 | **Human vs AI** menggunakan Minimax Algorithm | ✅ |
| 2 | **Alpha-Beta Pruning** sebagai optimasi Minimax | ✅ |
| 3 | **Visualisasi Game Tree** (minimal 3 level kedalaman) | ✅ |
| 4 | **Counter node** dievaluasi Minimax vs Alpha-Beta | ✅ |
| 5 | **Toggle mode**: Minimax murni vs Minimax + Alpha-Beta | ✅ |
| 6 | **Pengaturan kedalaman** pencarian (depth 1–5) | ✅ |
| 7 | **Indikator giliran** & status permainan | ✅ |
| 8 | **Tampilan responsif** (desktop & mobile) | ✅ |

### Fitur Bonus
| # | Fitur | Bonus |
|---|-------|-------|
| 9 | **Human vs Human** (2 pemain lokal) | +5 poin |
| 10 | **Animasi langkah AI** & highlight pruned node di game tree | +5 poin |

### Fitur Tambahan
- 🌙 **Dark/Light mode** dengan toggle
- 🔊 **Efek suara** interaktif
- 📊 **Tabel perbandingan akumulatif** node Minimax vs Alpha-Beta per giliran
- 🌳 **Highlight jalur terbaik** (selected path) pada game tree
- ✂️ **Visualisasi node dipangkas** dengan animasi blink dan stroke putus-putus

---

## 🛠️ Stack Teknologi

- **Frontend**: HTML5 + CSS3 Vanilla + JavaScript ES6+ (tanpa framework)
- **Rendering**: Canvas API (papan permainan) + SVG (game tree)
- **Algoritma**: Minimax & Alpha-Beta Pruning — diimplementasikan dari nol (zero dependency)
- **Audio**: Web Audio API
- **Hosting**: Domain `.my.id` (Niagahoster / IDCloudHost)

---

## 🚀 Cara Menjalankan

### Lokal (tanpa server)
```bash
# Cukup buka index.html di browser modern
# Tidak memerlukan build tool atau server
open index.html
```

### Lokal dengan server (opsional, menghindari CORS pada assets)
```bash
# Menggunakan Node.js serve
npx serve .

# Atau menggunakan Python
python -m http.server 8080
```

Lalu buka `http://localhost:8080` di browser.

### Dengan npm (jika tersedia)
```bash
npm start
```

---

## 📁 Struktur Proyek

```
dots-and-boxes-ai/
│
├── index.html              # Halaman utama aplikasi
├── css/
│   └── style.css           # Stylesheet (dark/light mode, animasi)
├── js/
│   ├── main.js             # Main application logic
│   ├── utils.js            # Fungsi utilitas (koordinat, edge, box)
│   ├── assets.js           # Helper URL aset
│   ├── tree.js             # TreeNode & TreeVisualizer (SVG)
│   ├── game.js             # GameState (papan, skor, giliran)
│   ├── minimax.js          # Minimax Algorithm (dari nol)
│   ├── alphabeta.js        # Alpha-Beta Pruning (dari nol)
│   ├── ai.js               # AI Engine controller
│   ├── audio.js            # Audio Manager
│   └── ui.js               # UI Renderer & event handling
│
├── assets/
│   ├── icons/              # SVG icon (logo, player, AI, dll.)
│   └── screenshots/        # Preview banner (dark & light)
│
└── README.md               # Dokumentasi proyek
```

---

## 🧠 Algoritma

### Minimax
```
minimax(state, depth, isMaximizing):
  if depth == 0 or terminal: return evaluate(state)
  if isMaximizing:
    maxVal = -∞
    for each move:
      maxVal = max(maxVal, minimax(next, depth-1, false))
    return maxVal
  else:
    minVal = +∞
    for each move:
      minVal = min(minVal, minimax(next, depth-1, true))
    return minVal
```

### Alpha-Beta Pruning
```
alphaBeta(state, depth, α, β, isMaximizing):
  if depth == 0 or terminal: return evaluate(state)
  if isMaximizing:
    for each move:
      value = alphaBeta(next, depth-1, α, β, false)
      α = max(α, value)
      if α ≥ β: break  ← β-cutoff
    return α
  else:
    for each move:
      value = alphaBeta(next, depth-1, α, β, true)
      β = min(β, value)
      if α ≥ β: break  ← α-cutoff
    return β
```

**Keunggulan Alpha-Beta**: Memangkas cabang yang tidak mungkin dipilih oleh pemain optimal, mengurangi jumlah node yang dievaluasi hingga **50–70%** dibanding Minimax murni.

---

## 📸 Screenshot

> _Tambahkan screenshot aplikasi di sini setelah deployment_

| Dark Mode | Light Mode |
|-----------|------------|
| ![Dark](assets/screenshots/preview-dark.svg) | ![Light](assets/screenshots/preview-light.svg) |

---

## 🔗 Links

- **🌐 Live Demo**: `[MASUKKAN LINK DEMO DI SINI]`
- **📁 Repository**: `https://github.com/[NAMA-GITHUB]/adversarial-search-[NAMA-ATAU-NIM]`
- **💼 LinkedIn**: `[MASUKKAN LINK LINKEDIN ANDA DI SINI]`

---

## 📚 Referensi

1. Russell, S., & Norvig, P. (2020). *Artificial Intelligence: A Modern Approach* (4th ed.). Pearson. [Bab 5]
2. Campbell, M., Hoane, A. J., & Hsu, F. H. (2002). Deep Blue. *Artificial Intelligence*, 134(1-2), 57-83.
3. Silver, D., et al. (2016). Mastering the game of Go. *Nature*, 529(7587), 484-489.
4. MDN Web Docs — Canvas API: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API
5. MIT OpenCourseWare 6.034 AI Lecture Notes: https://ocw.mit.edu

---

## 📄 Lisensi

MIT License — bebas digunakan untuk keperluan akademis dengan atribusi.

---

*"The best way to learn AI is to build it."*
