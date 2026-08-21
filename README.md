<div align="center">

# ⚡ ARASA PURCHASING SYSTEM (APS) ⚡
> *Enterprise-Grade Procurement Management via BaaS Architecture*

![Version](https://img.shields.io/badge/build-v.1.0.0--stable-brightgreen.svg?style=for-the-badge&logo=appveyor)
![Stack](https://img.shields.io/badge/stack-Vanilla_JS_ES6-f7df1e.svg?style=for-the-badge&logo=javascript)
![BaaS](https://img.shields.io/badge/database-Supabase_PostgreSQL-3ecf8e.svg?style=for-the-badge&logo=supabase)
![Security](https://img.shields.io/badge/security-Strict_RLS_%7C_RBAC-red.svg?style=for-the-badge&logo=spring-security)

</div>

## 💻 System Overview
**Arasa Purchasing System (APS)** adalah *monolithic frontend client* yang didesain secara khusus untuk menangani alur *supply chain* dan *procurement* internal perusahaan. Mengusung arsitektur *Backend-as-a-Service* (BaaS) menggunakan **Supabase**, sistem ini berjalan murni di atas Vanilla JavaScript (ES6 Modules) tanpa *framework* reaktif, memastikan *payload* yang super ringan dan manipulasi DOM yang *blazing fast*.

UI/UX mengadopsi konsep *Dosage Glassmorphism* yang responsif, mengkombinasikan CSS *variables* dinamis dengan integrasi *Phosphor Icons*.

---

## 🏗️ Core Architecture & Security Protocol

Sistem ini tidak hanya berfokus pada fungsionalitas, tetapi juga memprioritaskan *Data Integrity* dan perlindungan *Cyber Security* berlapis:

### 1. 🛡️ Role-Based Access Control (RBAC) & Double Verification
- **URL Routing Guard:** *Interceptor* di level klien menahan eksploitasi *Path Traversal*. *User* secara otomatis di-*kick* ke habitat asalnya jika mencoba mengakses *directory* `/admin/`, `/kepala-divisi/`, atau `/purchasing/` di luar kapabilitas JWT *claims/role* mereka.
- **Double-Layer Auth:** Setiap tranksasi (Insert/Update) menerapkan *Cross-Check Role* ke *database* tepat sebelum eksekusi `Promise`, mencegah eksploitasi manipulasi *payload* di `localStorage`.

### 2. 🗄️ PostgreSQL Row Level Security (RLS)
Sistem *database* dikonfigurasi menggunakan standar *Row Level Security* yang ketat (*Drop & Recreate Policy*) untuk memastikan eksekusi *query* anonim (`anon`) dari REST API *Client-Side* diproses sesuai hierarki *privilege* dan *Data Access Object* (DAO).

### 3. ⚔️ Anti-XSS (Cross-Site Scripting) Sanitization
Semua data *string* yang di-*render* ke UI melewati fungsi `escapeHtml()`. Mekanisme ini memblokir injeksi *malicious script* (seperti `<script>`) dari *input user* nakal yang mencoba mengeksploitasi fungsi `innerHTML`.

### 4. ⏱️ Promise Race & API Timeout Handling
Memitigasi isu *infinite hang/blocking* saat klien mengalami *packet loss* atau koneksi *unstable*. Semua koneksi API Supabase dibungkus dalam asinkronus `withTimeout()` *wrapper* dengan batas toleransi 8000ms.

### 5. 🔄 Atomic Transactions & Data Integrity
Menerapkan skema eksekusi DB di akhir baris kodingan (*End-of-Stack Execution*) untuk mitigasi *partial insert* atau data *corrupt*. Kalkulasi *Array* menggunakan `.reduce()` secara rekursif untuk mencegah *Null/NaN Return* pada iterasi `purchase_details`.

---

## 📂 Project Structure (Tree)

```text
APS_BY_ME/
├── admin/                  # VIP Room: Ledger, Laporan, Validasi, Master Data
├── kepala-divisi/          # Requestor Room: Pengajuan, Histori
├── purchasing/             # Execution Room: Daftar Belanja, Saldo Kas
├── components/             # Reusable UI Chunks (Navbars)
├── js/                     # Core Engine (ES6 Modules)
│   ├── app.js              # Entry point & Global Event Listener
│   ├── auth.js             # Authentication Engine
│   ├── auth-guard.js       # Standalone Security Guard
│   ├── supabase-client.js  # API Gateway, XSS Escape, Notif Helper
│   └── ...                 # Feature-specific controllers
├── theme.css               # Global Stylesheet (Glassmorphism & Variables)
└── index.html              # Login Gateway

🚀 Environment Setup & Deployment
Clone the Repository:

Bash
git clone [https://github.com/adminarasastore-sketch/arasa-purchasing-system.git](https://github.com/adminarasastore-sketch/arasa-purchasing-system.git)
cd arasa-purchasing-system
Supabase Initialization:
Pastikan credentials Supabase sudah disuntikkan ke dalam environment wrapper di js/supabase-client.js:

Sistem ini menggunakan ES6 Modules (import/export), sehingga tidak bisa di-run langsung lewat skema file://. Gunakan Live Server (VS Code Extension) atau Node HTTP server.

Bash
# Jika menggunakan Node.js (http-server)
npx http-server -p 3000
Akses http://localhost:3000 di browser.

📜 Dependencies
Supabase JS Client v2 - Backend-as-a-Service integration.

ExcelJS - Rich Excel report generation.

FileSaver.js - Client-side file saving.

Phosphor Icons - UI Iconography.
