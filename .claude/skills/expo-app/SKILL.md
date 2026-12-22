---
name: expo-app
description: Expo (React Native) аппын кодын бүтэц, командууд, тест, гүйцэтгэлийн дүрэм. Код бичих, сан нэмэх, build, тест хийхээс өмнө ачаална.
---

# expo-app

## 1. Бүтэц
```
app/                  # Expo Router дэлгэцүүд (index=гадаа, inside, gal, moon, tests, admin)
src/screens/          # Дэлгэцийн логик
src/components/       # Дахин ашиглах UI
src/safety/           # ТҮГЖЭЭТЭЙ: crisis илрүүлэлт, дэлгэц
src/psych/scoring/    # ТҮГЖЭЭТЭЙ: тестийн оноо
src/psych/            # Тест, mood, дасгалын логик (контентыг content/-оос уншина)
src/state/            # Төлөв (эрдэнэ, банхар, mood түүх)
content/approved/     # ТҮГЖЭЭТЭЙ: сэтгэл зүйчийн баталсан контент
content/draft/        # Ноорог контент
```

## 2. Командууд
```bash
npx expo start                 # хөгжүүлэлт, Expo Go-оор турших
npx expo install <сан>         # сан нэмэх (хувилбар тааруулдаг)
npm test
npm run lint
npm run typecheck
```
Native код агуулдаг сан нэмэхээсээ өмнө PM-д мэдэгдэнэ (Expo Go-д ажиллахгүй байж болно).

## 3. Дүрэм
- TypeScript strict, `any` хэрэглэхгүй.
- Хэрэглэгчид харагдах текст `content/`-оос.
- Төлөвийг нэг газар (`src/state/`) хадгална.
- Өдөр шөнийг төхөөрөмжийн бодит цагаар (`ger-design`, 4-р хэсэг).
- Crisis дэлгэц интернэтгүй ажиллана.
- Нэвтрэлт шийдэгдэх хүртэл өгөгдөл утсан дээр (AsyncStorage эсвэл SQLite).

## 4. Тест
- Шинэ функц бүрт jest тест.
- Заавал: crisis урсгал, mood → дасгал, тестийн оноо, эрдэнэ.
- Дэлгэцийн өөрчлөлтөд 390 × 844 дэлгэцийн зураг.
