# Supabase + Google нэвтрэлт тохируулах (Хуягаа, ~20 мин)

Шийдвэр 12/11: Google нэвтрэлт, Supabase. Supabase-д зөвхөн бүртгэл, нэр, дүр, эрдэнэ, хувцас хадгална. Mood, тест, тэмдэглэл утсан дээр үлдэнэ (CLAUDE.md 5-р дүрэм).

**Нууцлал:**
- Database password, Google **Client secret**, Supabase **secret / service_role** түлхүүрийг чатад, кодонд хэзээ ч бичихгүй.
- App-д зөвхөн **Project URL** ба **publishable (anon) key** орно. Хоёулаа нийтэд ил байхаар бүтээгдсэн. Өгөгдлийг RLS дүрэм хамгаална.

`<VERCEL>` гэсэн газар Vercel-ийн домэйноо бичнэ (жишээ нь `amar-xxx.vercel.app`). `<REF>` бол Supabase төслийн ID.

---

## 1. Supabase төсөл (5 мин)
1. https://supabase.com/dashboard → нэвтэрнэ → **New project**.
   - Name: `amar-test`
   - Database password: хүчтэй нууц үг. Password manager-тээ хадгална.
   - Region: **Northeast Asia (Seoul)** эсвэл **(Tokyo)**. Монголд хамгийн ойр нь эдгээр.
   - Plan: Free.
2. Төсөл үүссэний дараа **Project Settings → API Keys** (эсвэл **Data API**) руу орно. Тэндээс дараах хоёрыг хуулна:
   - **Project URL**: `https://<REF>.supabase.co`
   - **Publishable key** (`sb_publishable_…`, хуучнаар `anon public`)
   - ⚠️ `secret` / `service_role` түлхүүрийг хуулахгүй.
3. Төслийн үндсэн хавтсанд байгаа `.env` файлд нэмнэ (git-д орохгүй):
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<REF>.supabase.co
   EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_...
   ```
4. **Vercel → Project → Settings → Environment Variables** хэсэгт яг ижил 2 хувьсагчийг нэмнэ. Production ба Preview хоёуланд нь нэмнэ.

## 2. Supabase-ийн буцах хаяг (2 мин)
**Authentication → URL Configuration**
- **Site URL:** `https://<VERCEL>`
- **Redirect URLs** (нэг нэгээр нэмнэ):
  - `http://localhost:8081/**`
  - `https://<VERCEL>/**`
  - `amar://**` (дараа утасны апп хийхэд хэрэгтэй)

## 3. Google Cloud OAuth (10 мин)
1. https://console.cloud.google.com → дээд талын төслийн цэс → **New project** → `amar-test`.
2. **APIs & Services → OAuth consent screen** (шинэ UI дээр **Google Auth Platform**) → **Get started**:
   - App name: `Амар`, User support email: өөрийн gmail.
   - Audience: **External**.
   - Contact email: өөрийн gmail → Create.
3. **Audience → Test users → Add users**: багийн гишүүд, туршигчдын gmail-ийг нэмнэ (100 хүртэл).
   - ⚠️ Testing горимд зөвхөн энд нэмсэн хүмүүс нэвтэрч чадна.
   - 12/24-ийн бэлтгэлээс өмнө **Publish app** дарна. Бид зөвхөн `email`, `profile`, `openid` эрх авдаг тул Google-ийн шалгалт шаардлагагүй.
4. **Clients → Create client**:
   - Application type: **Web application**, Name: `amar-web`.
   - **Authorized JavaScript origins:**
     - `http://localhost:8081`
     - `https://<VERCEL>`
   - **Authorized redirect URIs:**
     - `https://<REF>.supabase.co/auth/v1/callback`
     - (Яг энэ хаягийг Supabase-ийн Google provider хуудас дээрх **Callback URL** талбараас хуулж болно.)
   - Create дарна → **Client ID** ба **Client secret** гарч ирнэ.

## 4. Google-ийг Supabase-д холбох (2 мин)
**Supabase → Authentication → Sign In / Providers → Google**
- Enable дарна.
- **Client ID** ба **Client secret**-ийг энд оруулна. Secret зөвхөн Supabase дотор хадгалагдана.
- Save дарна.

## 5. Дууссаны дараа PM-д хэлэх
- "Supabase бэлэн" гэж хэлнэ.
- Vercel домэйн (`<VERCEL>`) ба `<REF>`-ийг хэлнэ. Эдгээр нь нууц биш.
- Түлхүүрүүдээ чатад бичихгүй, зөвхөн `.env` ба Vercel-д.

Дараа нь `backend` агент хүснэгт ба RLS дүрмийн SQL-ийг `supabase/migrations/`-д бэлдэнэ. Чи түүнийг **SQL Editor → New query** хэсэгт хуулж Run дарна. Хүснэгтийг агент өөрөө үүсгэхгүй. Ингэснээр database руу шууд хандах эрх агентад хэрэггүй болно.

## 6. SQL ажиллуулах (2 мин, backend бэлдсэн)
1. **SQL Editor → New query** → `supabase/migrations/0001_avatar.sql`-ийг бүтнээр хуулж буулгаад **Run**.
2. Дахин **New query** → `supabase/seed_catalog.sql` → **Run** (дэлгүүрийн 58 бараа).
3. Шалгах: **Table Editor**-т `catalog` (58 мөр), `profiles`, `owned_items`, `equipped_items`, `gem_ledger` харагдана.
4. Каталог өөрчлөгдвөл: `npm run catalog:sql` → шинэ `seed_catalog.sql`-ийг дахин Run.
5. Жинхэнэ хувилбарын өмнө туршилтын +200-г унтраах:
   `update amar_private.app_config set value = 'false' where key = 'test_mode';`
6. `.env`/Vercel-д туршилтын товч харуулах бол `EXPO_PUBLIC_TEST_MODE=1` (нууц биш).

Env байхгүй үед апп автоматаар **локал горим**оор ажиллана (дүр, эрдэнэ, дэлгүүр бүгд утсан дээр).

## Анхаарах
- Free төсөл 7 хоног идэвхгүй байвал түр зогсдог. Dashboard-оос **Restore** дарж сэргээнэ. Demo Day-ийн өмнөх өдөр нэг шалга.
- Хэрэглэгч "Бүртгэл устгах" дарахад Supabase дахь мөр нь устна, утсан дээрх өгөгдөл ч устна. Энэ функцийг `backend` хийнэ.
