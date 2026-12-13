# Pro горим — сервер, өгөгдлийн урсгал (backend)

Pro горим заавал биш (opt-in), **зөвхөн нэвтэрсэн** хэрэглэгчид. Апп төлбөр авахгүй: "Захиалах" нь Taobao эсвэл карго агент руу гадагш холбоно.

## Урсгал
1. Хэрэглэгч бүтэн биеийн зураг (заавал биш: нүүрний ойрын зураг) сонгоно → `preparePhoto()` хөтөч дотор ≤1024 px JPEG болгоно (EXIF, байршил арилна).
2. `generateAvatar()` → `POST /api/avatar` → FASHN **Model Create** (`face_reference` + `image_reference` + тогтмол prompt) → бодит AI дүр (base64).
3. Дүрийг утсан дээр санах ойд, хэрэглэгч "Энэ утсан дээр хадгалах"-ыг асаавал localStorage-д.
4. `tryOn(figure, itemId)` → `POST /api/tryon` → FASHN **Try-On v1.6** (`category` каталогоос) → base64 зураг.
5. Размерын санал `suggestSize()` бүрэн утсан дээр.

## Утаснаас юу гардаг вэ (зөвшөөрлийн текст үүнтэй таарах ёстой)
| Хүсэлт | Гардаг | Хэзээ ч гардаггүй |
|---|---|---|
| `/api/avatar` | бүтэн биеийн зураг; нүүрний зураг (сонгосон бол); хүйс (`female`/`male`, сонгосон бол); биеийн хэлбэр (`slim`/`medium`/`broad`, хэрэглэгч өөрөө сонгосон); өндрийн бүлэг (`short`/`average`/`tall`, утсан дээр см-ээс тооцсон) | жин, см-ийн тоо, нэр, имэйл, mood, тест |
| `/api/tryon` | AI дүр (эсвэл зураг), барааны id | дээрхтэй адил |

- Зам: утас → манай Vercel function (АНУ) → FASHN.ai (АНУ). Хил дамжина.
- Vercel: зураг санах ойд л, хадгалахгүй, лог руу бичихгүй. FASHN: `return_base64=true` тул CDN дээр байршуулахгүй, үр дүнг 60 минутаас илүү хадгалахгүй (FASHN-ий бодлого).
- Supabase-д: зөвхөн `tryon_usage (user_id, day, kind, count)`. Зураг, хэмжээ, бараа хадгалахгүй. Бүртгэл устгахад хамт устна.
- Жин хадгалагддаг ч (хэрэглэгч оруулсан бол) зөвхөн утсан дээр, ямар ч тооцоонд ороогүй, BMI тооцохгүй.

## API (сервер)
- `POST /api/avatar` `{ bodyPhoto, facePhoto?, info? }`, `POST /api/tryon` `{ modelImage, itemId }`.
- Толгой: `Authorization: Bearer <Supabase access token>`. Ижил origin л (CORS толгой өгөхгүй).
- Хариу: `{ ok: true, image, overlayUrl, mock, remaining }` эсвэл `{ ok: false, error }`. Алдаа: `notSignedIn` 401, `limit` 429, `badRequest`/`badImage` 400, `tooLarge` 413, `pose` 422, `itemUnavailable` 409, `forbidden` 403, `notConfigured` 503, `timeout` 504, `failed` 502.
- Хязгаар: зураг JPEG/PNG ≤ 3 MB (Vercel-ийн биеийн 4.5 MB хязгаараас болж), өдөрт try-on 15, дүр 3 (`amar_private.app_config`-оос өөрчилнө).
- **Хязгаар vendor-оос өмнө хорогдоно** (`consume` → vendor). Vendor амжилтгүй болсон ч эрх буцаагдахгүй (refund функц зориуд байхгүй). Тиймээс клиентийн "амжилтгүй оролдлого эрхэд тооцогдохгүй" гэсэн текстийг (pro.json `error.text`) энэ үнэнтэй тулгаж засах эсвэл refund нэмэх шаардлагатай.
- Vendor солих: `api/_lib/vendor.ts` (`fashn` | `mock`). `FASHN_API_KEY` байхгүй бол мок: зургийг буцааж, хувцасны зургийг `overlayUrl`-аар өгнө.

## Орчны хувьсагч (Vercel → Settings → Environment Variables)
| Нэр | Утга | Тайлбар |
|---|---|---|
| `FASHN_API_KEY` | FASHN-ий түлхүүр | Нууц. `EXPO_PUBLIC_` угтвар **хэзээ ч** бүү тавь |
| `SUPABASE_URL` | Project URL | Байхгүй бол `EXPO_PUBLIC_SUPABASE_URL` ашиглана |
| `SUPABASE_PUBLISHABLE_KEY` | publishable/anon key | Байхгүй бол `EXPO_PUBLIC_SUPABASE_KEY` |
| `FASHN_TRYON_MODEL` | `tryon-max` (заавал биш) | Өгөгдмөл `tryon-v1.6` (1 кредит) |
| `TRYON_VENDOR` | `mock` (заавал биш) | Түлхүүртэй байсан ч мок болгох |
| `PRO_ENABLED` | `true` | **Өгөгдмөлөөр унтраалттай**: тохируулаагүй бол `/api/avatar`, `/api/tryon` хоёулаа 404 (токен, хязгаарт хүрэхгүй). Зөвхөн сервер талд. Клиентийн нүүр: `EXPO_PUBLIC_PRO_ENABLED=true` (`src/pro/flag.ts`), унтраалттай үед Pro-гийн оролт нуугдаж, `/pro/*` → `/today` |

Service role түлхүүр хэрэггүй.

## Файлууд
`api/tryon.ts`, `api/avatar.ts`, `api/_lib/*`, `supabase/migrations/0002_tryon.sql`, `src/pro/*`, `src/state/pro.ts`, `content/draft/pro-catalog.json`, `docs/pro-catalog-howto.md`, тест `tests/pro.test.ts`, `tests/proApi.test.ts`.
