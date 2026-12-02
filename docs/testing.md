# Panduan Testing — Maranatha

Dokumentasi ini menjelaskan peta test, cara menjalankan, pola penulisan test baru, kontrak error API, dan pemecahan masalah umum di proyek **Maranatha**.

---

## 1. Peta Test

| File / Lokasi | Apa yang Diuji | Jenis | Kebutuhan |
|---|---|---|---|
| `apps/api/tests/db.test.ts` | Skema database, idempotensi seed, keunikan `orders.code` | Integration | MySQL (`mysql-test` :3308) |
| `apps/api/tests/products.test.ts` | `GET /api/products`, `GET /api/products/:id`, `GET /api/health` | Integration | MySQL (`mysql-test` :3308) |
| `apps/api/tests/orders.test.ts` | Pembuatan order, validasi zod, cek stok, `GET /api/orders/:code` | Integration | MySQL (`mysql-test` :3308) |
| `apps/api/tests/member-auth.test.ts` | Register, login, logout, session cookie member | Integration | MySQL (`mysql-test` :3308) |
| `apps/api/tests/admin-auth.test.ts` | Login/logout admin, middleware `requireAdmin`, validasi cookie | Integration | MySQL (`mysql-test` :3308) |
| `apps/api/tests/admin-orders.test.ts` | List order admin, approve (potong stok), cancel, transisi status | Integration | MySQL (`mysql-test` :3308) |
| `apps/api/tests/admin-products.test.ts` | CRUD produk admin, arsip produk, presign upload (mock) | Integration | MySQL (`mysql-test` :3308) |
| `apps/api/tests/unit/*.test.ts` | Fungsi murni & validasi skema (`order-code`, `auth`, `member-session`, `s3`, `env`, `shared`) | Unit | Tidak butuh DB/jaringan |
| `apps/web/e2e/*.spec.ts` | Alur E2E browser: katalog SSR, cart `localStorage`, checkout, approve admin, auth member | E2E (Playwright) | Web (:5173) + API (:8787) + MySQL |
| `scripts/smoke.sh` | Smoke test E2E via `curl` (order → approve admin → `paid`) | E2E (Script) | Web + API + MySQL + `python3` |

---

## 2. Cara Menjalankan Test

### Prasyarat Database Test (untuk Integration Test)
Integration test API menggunakan MySQL nyata di port **`3308`** (`mysql://root:root@localhost:3308/maranatha_test`, didefinisikan di `apps/api/tests/setup.ts`).

Nyalakan container `mysql-test` terlebih dahulu:
```bash
docker compose up -d mysql-test
```

> **Catatan:** Pada startup pertama kali, MySQL 8 membutuhkan waktu ~10–20 detik untuk inisialisasi database `maranatha_test`.

### Integration & Unit Test API (`bun:test`)
Selalu jalankan dari direktori **`apps/api`** (bukan dari root) agar `runMigrations()` menemukan folder `./drizzle`:

```bash
cd apps/api
bun test
```

Menjalankan file atau folder tertentu:
```bash
# Hanya unit test (tidak butuh MySQL)
cd apps/api && bun test tests/unit

# Hanya satu file integration test
cd apps/api && bun test tests/admin-auth.test.ts

# Filter berdasarkan nama test
cd apps/api && bun test -t "wrong password"
```

### Typecheck Web (`svelte-check`)
```bash
bun run check --filter web
```

### E2E Test Web (`Playwright`)
Pastikan `apps/web` sudah terpasang Playwright (`bunx playwright install`) dan database siap:
```bash
cd apps/web
bunx playwright test
```

### Variabel Environment yang Relevan
- `DATABASE_URL` — dipakai oleh API dan di-override otomatis di `apps/api/tests/setup.ts` menjadi `mysql://root:root@localhost:3308/maranatha_test` saat test berjalan.
- `DATABASE_URL_TEST` — jika ingin mengonfigurasi DSN test terpisah di environment/CI (port default `3308`).
- Di test API, `Env` tidak dibaca dari `process.env` melainkan disuntikkan langsung sebagai objek literal ke `buildApp({ pool, env })`.

---

## 3. Cara Menulis Test Baru

### Pola Integration Test API (`buildApp` + `app.request`)
- Jangan menyalakan server HTTP sungguhan; gunakan `buildApp({ pool, env, uploads })` lalu panggil `app.request(path, init)` secara in-process.
- Gunakan `setupTestDb()` di `beforeAll`, `teardownTestDb()` di `afterAll`, dan `resetToSeed()` untuk isolasi state antar test.
- Untuk endpoint terproteksi, **palsukan token cookie langsung** menggunakan helper `adminToken` / `memberToken` dan konstanta `ADMIN_COOKIE` / `MEMBER_COOKIE` (tidak perlu round-trip login).

Contoh dari `apps/api/tests/admin-auth.test.ts`:
```ts
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { setupTestDb, getTestPool, teardownTestDb } from "./setup";
import { buildApp } from "../src/app";
import { adminToken, ADMIN_COOKIE } from "../src/lib/auth";
import type { Env } from "../src/env";

let pool: ReturnType<typeof getTestPool>;

beforeAll(async () => {
  await setupTestDb();
  pool = getTestPool();
});

afterAll(async () => {
  await teardownTestDb();
});

const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

describe("admin auth", () => {
  test("protected endpoint 200 with valid cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/me", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken(env.adminSessionSecret)}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { role: string };
    expect(body.role).toBe("admin");
  });
});
```

### Pola Unit Test (`apps/api/tests/unit/`)
- Fokus pada fungsi murni (`src/lib/*`, `src/env.ts`, `packages/shared`).
- **Dilarang menyentuh DB atau jaringan** dan **jangan mengimpor `src/index.ts`** (karena `src/index.ts` langsung memanggil `envFromProcess()` dan membuat koneksi DB saat diimpor).

### Pola E2E Test Web (`apps/web/e2e/`)
- Gunakan Playwright (`*.spec.ts`) untuk menguji alur pengguna nyata dari browser (`page.goto`, `getByRole`, `getByText`, klik, isi form).
- Hindari memeriksa state internal kode; cukup assert apa yang terlihat di UI dan perubahan URL/teks.

---

## 4. Konvensi Penamaan & Struktur

- `apps/api/tests/unit/<modul>.test.ts` — **Unit test** (tanpa DB, cepat, isolasi penuh).
- `apps/api/tests/<fitur>.test.ts` — **Integration test** (memakai MySQL nyata di port `3308`).
- `apps/web/e2e/<skenario>.spec.ts` — **E2E test** menggunakan Playwright.

---

## 5. Kontrak Error API

Semua response error API selalu berbentuk JSON `{ "error": "CODE" }` (huruf kapital). Test harus melakukan assert persis pada status HTTP dan field `error` tersebut:

| Kode Error | HTTP Status | Kapan Terjadi |
|---|---|---|
| `VALIDATION` | `400` | Payload JSON tidak valid atau gagal validasi skema Zod |
| `PRODUCT_UNAVAILABLE` | `400` | Produk tidak ditemukan atau sedang diarsipkan (`isActive = false`) saat checkout |
| `INVALID_CONTENT_TYPE` | `400` | Upload gambar selain `image/jpeg`, `image/png`, atau `image/webp` |
| `UNAUTHORIZED` | `401` | Cookie sesi admin/member tidak ada atau tidak valid |
| `WRONG_PASSWORD` | `401` | Password admin salah saat `POST /api/admin/login` |
| `WRONG_CREDENTIALS` | `401` | Email atau password member salah saat `POST /api/auth/login` |
| `NOT_FOUND` | `404` | Produk atau order tidak ditemukan |
| `EMAIL_TAKEN` | `409` | Email sudah terdaftar saat `POST /api/auth/register` |
| `OUT_OF_STOCK` | `409` | Stok tidak mencukupi saat checkout atau saat admin approve (menyertakan `items: [{ productId, available }]`) |
| `INVALID_STATE` | `409` | Transisi status order tidak valid (selain `pending → paid` atau `pending → cancelled`) |

---

## 6. Pemecahan Masalah Umum

1. **`PROTOCOL_CONNECTION_LOST` saat pertama kali menjalankan `bun test`**
   - Penyebab: container `mysql-test` baru menyala dan MySQL 8 masih menginisialisasi database.
   - Solusi: tunggu ~10–20 detik hingga `docker compose ps` menunjukkan status `healthy`, lalu jalankan `bun test` ulang.

2. **`ER_ACCESS_DENIED_ERROR` saat koneksi ke MySQL**
   - Penyebab: ada MySQL lokal atau container lain di port `3308` dengan password berbeda, atau volume `mysql-test` pernah dibuat dengan kredensial lama.
   - Solusi: pastikan tidak ada service MySQL lain di port `3308`, atau reset container test dengan `docker compose rm -sf mysql-test && docker compose up -d mysql-test`.

3. **Migrasi tidak ditemukan (`Can't find meta/_journal.json` / folder `./drizzle`)**
   - Penyebab: `bun test` dijalankan dari root repository (`bun run test`), sedangkan `runMigrations()` membaca `./drizzle` relatif terhadap direktori kerja saat ini.
   - Solusi: selalu masuk ke `apps/api` terlebih dahulu (`cd apps/api && bun test`).

4. **Port `3308` bentrok (`address already in use`)**
   - Penyebab: ada proses/container lain yang sudah memakai port `3308`.
   - Solusi: cek dengan `docker ps` atau hentikan proses yang memakai port `3308` sebelum menjalankan `docker compose up -d mysql-test`.

5. **Test flaky / gagal acak pada `db.test.ts` atau urutan file**
   - Penyebab: seluruh file integration test berbagi satu database `maranatha_test`. Jika file test sebelumnya mengubah data tanpa mengembalikan state awal, file berikutnya bisa terdampak.
   - Solusi: panggil `await resetToSeed()` di `beforeAll` / `beforeEach` pada test yang sensitif terhadap kondisi awal database.
