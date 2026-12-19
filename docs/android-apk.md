# Android APK

`twa/` бол `aiasia.vercel.app`-ыг бүтэн дэлгэцээр нээдэг жижиг Android апп (Trusted Web Activity). Дэлгэц, код бүгд сайтаас ирнэ: сайт шинэчлэгдэхэд апп дагаад шинэчлэгдэнэ. Icon, нэр, хаяг өөрчлөгдвөл л шинэ APK хэрэгтэй.

- **Апп ID:** `mn.amar.app`. Гарын үсгийн түлхүүр: `private/amar-release.jks`, нууц үг `private/amar-signing.properties` (git-д ордоггүй). **Алдвал энэ аппыг шинэчилж болохгүй.** Нөөцөлж хадгална.
- **Сайт таних файл:** `public/.well-known/assetlinks.json`. Түлхүүрийн нийтийн хээ. Түлхүүр солигдвол үүнийг бас солино, эс бөгөөс апп дээр хаягийн мөр гарна (`tests/androidApp.test.ts`).
- **Утсанд:** Chrome байх хэрэгтэй, эхний удаа интернэттэй нээнэ. Өгөгдөл Chrome-ийн сайтын өгөгдөлд хадгалагдана: Chrome-ийн өгөгдлийг цэвэрлэвэл тэмдэглэл устна.

## Дахин бүтээх
JDK 17, Gradle 8.13, Android platform 36, build-tools 36.0.0 хэрэгтэй. Шинэ APK бүрд `twa/app/build.gradle`-ийн `versionCode`-ийг нэгээр нэмнэ.

```bash
cd twa
gradle --project-cache-dir <төслөөс гадуур> -PbuildRoot=<төслөөс гадуур> :app:assembleRelease
```
