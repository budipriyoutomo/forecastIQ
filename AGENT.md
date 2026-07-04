# AGENTS.md — ForecastIQ (AI-Powered Demand Forecasting Platform)

Dokumen ini adalah instruksi wajib untuk semua AI coding assistant yang mengerjakan project ForecastIQ.
Baca seluruh dokumen ini sebelum menulis satu baris kode pun.

---

## 1. Tentang Project Ini

**ForecastIQ** adalah platform SaaS forecasting berbasis AI, ditujukan untuk business user non-teknis (PPIC / demand planner). User upload CSV data historis demand, sistem secara otomatis **menganalisis karakteristik data**, **memilih metode forecasting terbaik** (Auto Model Selection), lalu menyajikan hasil forecast lengkap dengan **natural language explanation** agar planner memahami *mengapa* metode tersebut dipilih — tanpa perlu paham statistik.

Value proposition inti bukan sekadar "menjalankan forecast", tapi **mesin seleksi model otomatis yang bisa dipercaya dan dijelaskan**.

**Monorepo structure:**
```
forecastiq/
├── frontend/     → Next.js (React, TypeScript, TanStack Query)
├── backend/      → FastAPI (Python)
└── AGENTS.md     → (file ini)
```

---

## 2. Referensi Teknis Wajib

Sebelum mengerjakan task apapun, pahami urutan referensi berikut dari Tech Docs (Notion):

| Urutan | Section | Baca untuk |
|---|---|---|
| 1 | Section 1 — System Architecture | Gambaran keseluruhan sistem, stack, dan flow |
| 2 | Section 2 — Database Schema | Schema tabel (Supabase) sebelum implement endpoint apapun |
| 3 | Section 3 — API Response Standard | Format response yang wajib diikuti semua endpoint |
| 4 | Section 4 — Auto Model Selection Engine | Detail scoring engine, demand classification, backtesting |
| 5 | Section 5 — Storage Flow | Logic temp vs permanent file di Cloudflare R2 |
| 6 | Section 6 — Error Handling | Aturan graceful error untuk semua kondisi |
| 7 | Section 7 — TDD Workflow | Workflow test wajib sebelum implementasi |
| 8 | Section 8 — Project Structure | Struktur folder dan konvensi penamaan |
| 9 | Section 9 — Forecast Engine Provider Design | Desain Registry/Factory pattern untuk model engine |
| 10 | Section 10 — Frontend Structure | Routing, komponen, hooks, state management, types |

---

## 3. TDD — Aturan Tidak Dapat Dilanggar

TDD adalah **workflow wajib**, bukan opsional. Tidak ada implementasi tanpa test.

### Urutan yang benar: Red → Green → Refactor

```
🔴 RED     →  Tulis test untuk fitur yang BELUM ada. Test harus failing.
🟢 GREEN   →  Tulis implementasi MINIMUM yang membuat test passing. Tidak lebih.
🔵 REFACTOR →  Perbaiki kode tanpa mengubah behavior. Test harus tetap passing.
```

### Larangan keras:
- ❌ Jangan tulis implementasi sebelum ada test yang failing
- ❌ Jangan tulis lebih dari yang dibutuhkan untuk membuat test passing
- ❌ Jangan merge jika ada test yang failing

### Test wajib per endpoint (minimal):

| Test case | Deskripsi |
|---|---|
| ✅ Happy path | Input valid → response sesuai schema Section 3 |
| ✅ Auth failure | Request tanpa token / token expired → 401 |
| ✅ Forbidden | User akses project/session milik user lain → 403 |
| ✅ Not found | Resource ID (project/session/dataset) tidak ada → 404 |
| ✅ Validation error | CSV kosong, kolom wajib hilang, format tanggal salah → 400 |
| ✅ Insufficient data | Data historis di bawah minimum periode untuk metode tertentu → `INSUFFICIENT_DATA` |
| ✅ Model engine failure mock | Simulasi satu engine (ETS/Prophet/ARIMA/LightGBM) gagal saat backtest → sesuai Section 6 |
| ✅ Business logic | Validasi rule bisnis spesifik (contoh: session expired → `SESSION_EXPIRED`, override tanpa alasan → `OVERRIDE_REASON_REQUIRED`) |

### Coverage minimum (jalankan `pytest --cov=app --cov-report=term-missing`):

| Layer | Minimum |
|---|---|
| Endpoints (routes) | 90% |
| Services (business logic) | 85% |
| Forecasting engine module (registry, factory, scoring) | 85% — gunakan mock/fixture data |
| Storage service module | 80% — gunakan mock |
| Database models | 70% |

---

## 4. API Response Standard

**Semua endpoint tanpa terkecuali** harus mengikuti format ini.

### Success
```json
{
  "success": true,
  "data": {},
  "message": "string (optional)"
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message"
  }
}
```

### Error codes yang valid (gunakan konstanta, bukan string bebas):

```
AUTH_INVALID_CREDENTIALS     AUTH_EMAIL_NOT_VERIFIED       AUTH_TOKEN_EXPIRED
PROJECT_NOT_FOUND            DATASET_NOT_FOUND             SESSION_NOT_FOUND
SESSION_EXPIRED              INVALID_CSV_FORMAT            INSUFFICIENT_DATA
MODEL_SELECTION_FAILED       FORECAST_GENERATION_FAILED    BACKTEST_FAILED
OVERRIDE_REASON_REQUIRED     STORAGE_UPLOAD_FAILED         RATE_LIMIT_EXCEEDED
```

### HTTP Status Code:
- `200` — berhasil | `201` — resource dibuat | `400` — input validation error
- `401` — unauthorized | `403` — forbidden | `404` — not found
- `422` — invalid secara bisnis (contoh: data tidak cukup untuk metode manapun) | `429` — rate limit
- `500` — internal error | `503` — dependency eksternal (Supabase/R2) unavailable

---

## 5. Aturan Auto Model Selection Engine

### Prinsip utama:
- **Semua proses seleksi model harus melalui `app/services/forecasting/forecast_service.py`** — tidak boleh inline di router manapun
- Seleksi model **wajib berbasis weighted scoring**, bukan if-else rigid berdasarkan pola data
- Nama/daftar metode aktif dan bobot scoring **tidak boleh hardcode tersebar di kode** — baca dari config/env, bisa diubah tanpa ubah kode
- Setiap forecasting method (ETS, Prophet, ARIMA, LightGBM, dst) diperlakukan sebagai **engine terpisah** dengan interface yang sama (Registry/Factory pattern)

### Alur seleksi model (wajib diikuti urutannya):
1. **Klasifikasi pola demand** — hitung ADI (Average Demand Interval) dan CV² (Coefficient of Variation squared) → petakan ke kuadran Syntetos-Boylan: `smooth`, `erratic`, `intermittent`, `lumpy`
2. **Filter engine kandidat** — hanya engine yang cocok dengan kuadran & minimum data requirement yang ikut kompetisi (contoh: pola `intermittent`/`lumpy` mengecualikan smoothing method standar tanpa dukungan intermittent)
3. **Backtesting per engine kandidat** — jalankan rolling-origin backtest, hitung **MASE sebagai metrik utama**
4. **Guardrail check** — cek bias dan tracking signal; engine dengan bias sistematis besar diberi penalti skor meski MASE rendah
5. **Weighted scoring** — kombinasikan MASE, guardrail, dan kecocokan karakteristik data menjadi skor akhir per engine
6. **Pilih skor tertinggi** → generate forecast final dari engine terpilih → generate natural language explanation dari hasil scoring

### Struktur forecasting service (Registry/Factory pattern):
```
backend/app/services/forecasting/
├── forecast_service.py     ← Orkestrasi utama (klasifikasi → backtest → scoring → hasil)
├── classification.py       ← Hitung ADI/CV², mapping kuadran Syntetos-Boylan
├── scoring_engine.py       ← Weighted scoring (MASE + guardrail + fit kuadran)
├── registry.py             ← Daftar engine terdaftar (method_name → class)
├── factory.py              ← Instansiasi engine berdasarkan nama dari registry
└── engines/
    ├── base_engine.py       ← Interface/Protocol wajib untuk semua engine
    ├── ets_engine.py
    ├── prophet_engine.py
    ├── arima_engine.py
    └── lightgbm_engine.py
```

> Post-MVP (tier lebih tinggi): `sarima_engine.py`, `lstm_engine.py`, `nhits_engine.py`, `tft_engine.py` — cukup didaftarkan ke `registry.py`, tidak boleh mengubah struktur `forecast_service.py`.

### Aturan failure engine (wajib diikuti):

| Kondisi | Tindakan |
|---|---|
| Satu engine gagal / timeout saat backtest | Exclude engine tersebut dari kompetisi, lanjutkan dengan engine lain, catat di log |
| Semua engine kandidat gagal | Return `MODEL_SELECTION_FAILED`, session status → `failed` |
| Data historis di bawah minimum periode | Return `INSUFFICIENT_DATA` sebelum backtest dijalankan (fail fast) |
| Backtest per engine timeout | Timeout individual per engine (bukan timeout global), default dibaca dari config |

> ⚠️ **Kegagalan satu engine tidak boleh menggagalkan seluruh proses seleksi.** Selama minimal satu engine kandidat berhasil di-backtest, proses seleksi tetap lanjut.

### Planner Override — non-negotiable:
- Setiap forecast **harus bisa di-override manual** oleh planner
- Setiap override **wajib disertai audit trail**: siapa, kapan, nilai sebelum/sesudah, dan alasan (`OVERRIDE_REASON_REQUIRED` jika alasan kosong)
- Override tidak menghapus hasil forecast asli — disimpan sebagai revisi, bukan overwrite

### Environment variables yang diperlukan:
```env
# backend/.env
FORECAST_ENGINES_ENABLED=ets,prophet,arima,lightgbm   # daftar engine aktif — ganti di sini, 0 perubahan kode
SCORING_WEIGHT_MASE=0.6
SCORING_WEIGHT_GUARDRAIL=0.3
SCORING_WEIGHT_FIT=0.1
BACKTEST_MIN_PERIODS=12
ENGINE_TIMEOUT_SECONDS=45
SUPABASE_URL=...
SUPABASE_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
CLOUDFLARE_R2_ACCOUNT_ID=...
CLOUDFLARE_R2_ACCESS_KEY=...
CLOUDFLARE_R2_SECRET_KEY=...
CLOUDFLARE_R2_BUCKET_NAME=forecastiq-bucket
JWT_SECRET_KEY=...
JWT_ALGORITHM=HS256
JWT_EXPIRE_HOURS=24
```

```env
# frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:8000
```

> 📌 Untuk MVP, job processing **synchronous**. Celery/Redis **tidak** diimplementasikan sampai ada sinyal kebutuhan real dari user (jangan tambahkan infrastruktur async secara prematur).

---

## 6. Data & Model Integrity

Dataset upload (CSV) dan hasil forecast adalah anchor kepercayaan planner — **tidak pernah dimodifikasi secara silent**.

### Yang boleh dilakukan sistem:
- ✅ Validasi dan normalisasi format CSV (parsing tanggal, tipe data) — dengan log jelas apa yang diubah
- ✅ Generate forecast, confidence interval, dan natural language explanation
- ✅ Menyimpan revisi override sebagai entri baru dengan audit trail

### Yang dilarang keras:
- ❌ Mengubah data historis asli yang diupload user tanpa jejak (silent mutation)
- ❌ Overwrite hasil forecast/override sebelumnya tanpa menyimpan riwayat
- ❌ Auto-apply override planner ke dataset lain tanpa konfirmasi eksplisit

### Menambah/mengubah forecasting engine baru

> 📐 **Sebelum menulis atau mengubah file engine baru** (di `backend/app/services/forecasting/engines/`),
> WAJIB baca dulu **`backend/app/services/forecasting/engines/README.md`** — kontrak `base_engine.py`
> (method wajib: `fit`, `predict`, `backtest`), minimum data requirement, dan cara registrasi ke `registry.py`.

---

## 7. Storage Flow

### Struktur folder R2:
```
forecastiq-bucket/
├── temp/
│   └── uploads/{session_id}/{filename}.csv           ← TTL 1 jam sebelum diproses
└── permanent/
    ├── datasets/{user_id}/{project_id}/raw.csv         ← Dataset asli setelah divalidasi
    ├── forecasts/{user_id}/{project_id}/{run_id}.json  ← Hasil forecast per run
    ├── exports/{user_id}/{project_id}/export.xlsx      ← Export hasil forecast
    └── overrides/{user_id}/{project_id}/{override_id}.json ← Audit trail override
```

### Lifecycle file:
1. Upload CSV → masuk ke `temp/uploads/` dengan TTL 1 jam
2. Validasi & klasifikasi berhasil → **move** (bukan copy) ke `permanent/datasets/`
3. Forecast berhasil digenerate → simpan ke `permanent/forecasts/`
4. User export → upload ke `permanent/exports/`
5. Session expire tanpa validasi selesai → auto-delete file di `temp/` (cron setiap 30 menit)

> ⚠️ Implement scheduled cleanup job yang baca `expires_at` dari tabel `upload_sessions` untuk hapus file temp yang sudah expired.

---

## 8. Konvensi Penamaan

### Backend (Python/FastAPI):

| Layer | Konvensi | Contoh |
|---|---|---|
| Router | snake_case, noun plural | `forecast_sessions.py` |
| Service | snake_case + `_service` suffix | `forecast_service.py` |
| Model (ORM) | snake_case, noun singular | `forecast_session.py` |
| Schema (Pydantic) | snake_case, noun singular | `forecast.py` |
| Engine | snake_case + `_engine` suffix | `prophet_engine.py` |
| Test file | prefix `test_` | `test_forecast.py` |

### Frontend (TypeScript/Next.js):

| Layer | Konvensi | Contoh |
|---|---|---|
| Component | PascalCase | `UploadForm.tsx` |
| Hook | camelCase + prefix `use` | `useForecastSession.ts` |
| Type/Interface | PascalCase | `ForecastSession.ts` |
| Service/API layer | camelCase | `forecastService.ts` |
| Util | camelCase | `formatDate.ts` |

---

## 9. Struktur Folder Referensi

```
forecastiq/
├── frontend/
│   └── src/
│       ├── app/                   ← Next.js App Router (routing only, tipis)
│       │   ├── (auth)/login/
│       │   ├── (auth)/register/
│       │   ├── (dashboard)/dashboard/
│       │   ├── (dashboard)/upload/
│       │   ├── (dashboard)/configure/
│       │   ├── (dashboard)/results/
│       │   └── (dashboard)/settings/
│       ├── components/
│       │   ├── ui/                ← Reusable UI components
│       │   ├── upload/            ← Upload & validasi CSV components
│       │   ├── configure/         ← Konfigurasi forecast components
│       │   ├── results/           ← Hasil forecast, chart, explanation
│       │   └── override/          ← Planner override & audit trail UI
│       ├── lib/
│       │   ├── api.ts             ← API client (semua fetch ke backend)
│       │   └── utils.ts
│       ├── hooks/                 ← Custom React hooks
│       └── types/                 ← TypeScript type definitions
│
└── backend/
    ├── app/
    │   ├── main.py                ← FastAPI entry point
    │   ├── config.py              ← Environment variables & settings
    │   ├── database.py            ← Supabase connection & session
    │   ├── models/                ← SQLAlchemy ORM models
    │   ├── schemas/                ← Pydantic request/response schemas
    │   ├── routers/                ← FastAPI route handlers
    │   ├── services/
    │   │   ├── forecasting/
    │   │   │   ├── forecast_service.py
    │   │   │   ├── classification.py
    │   │   │   ├── scoring_engine.py
    │   │   │   ├── registry.py
    │   │   │   ├── factory.py
    │   │   │   └── engines/
    │   │   ├── storage_service.py ← Cloudflare R2
    │   │   ├── auth_service.py
    │   │   └── override_service.py
    │   └── utils/
    │       ├── auth.py            ← JWT helpers
    │       └── exceptions.py      ← Custom exception handlers
    └── tests/
        ├── conftest.py            ← Fixtures global: test DB, mock engine, auth token
        ├── unit/
        │   ├── test_auth.py
        │   ├── test_upload.py
        │   ├── test_classification.py
        │   ├── test_scoring_engine.py
        │   ├── test_registry_factory.py
        │   ├── test_storage.py
        │   └── test_override.py
        └── integration/
            ├── test_forecast_flow.py
            └── test_auth_flow.py
```

---

## 10. Hal yang Dilarang — Ringkasan

| # | Larangan | Alasan |
|---|---|---|
| 1 | ❌ Hardcode daftar engine/bobot scoring di kode | Harus bisa ganti/tuning tanpa ubah kode |
| 2 | ❌ Panggil logic forecasting langsung dari router | Semua proses harus melalui `forecast_service.py` |
| 3 | ❌ Modifikasi data historis asli tanpa jejak | Data & Model Integrity — dataset asli tidak boleh silent mutation |
| 4 | ❌ Expose stack trace ke client response | Log di server, return error code yang bersih ke client |
| 5 | ❌ Tulis implementasi sebelum test failing | TDD adalah workflow wajib |
| 6 | ❌ Commit file `.env` ke repo | Secret management — gunakan `.env.example` sebagai referensi |
| 7 | ❌ Merge PR jika coverage di bawah minimum | Quality gate yang tidak boleh dikompromikan |
| 8 | ❌ Satu engine gagal menggagalkan seluruh seleksi model | Engine failure harus di-exclude, bukan menggagalkan proses |
| 9 | ❌ Override planner tanpa audit trail & alasan | Override tanpa jejak tidak diterima secara bisnis (PPIC adoption) |
| 10 | ❌ Simpan session state di backend memory | Backend harus stateless — semua state ada di Supabase |
| 11 | ❌ Menambahkan Celery/Redis di MVP tanpa sinyal kebutuhan nyata | Hindari premature infra complexity — sync-first untuk MVP |

---

## 11. Checklist Sebelum Submit PR

- [ ] Semua test baru berjalan dengan status PASSED
- [ ] Coverage tidak turun di bawah minimum per layer
- [ ] Semua response mengikuti format Section 4
- [ ] Tidak ada hardcode daftar engine/bobot scoring di kode
- [ ] Proses seleksi model dilakukan melalui `forecast_service.py`, bukan inline
- [ ] Error handling mengikuti aturan Section 5 (failure per engine)
- [ ] Tidak ada modifikasi silent pada data historis asli
- [ ] Override (jika ada) menyertakan audit trail lengkap
- [ ] File `.env` tidak ikut ter-commit