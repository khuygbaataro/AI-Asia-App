# Дүрийн анимейшн, 2D/3D pipeline — судалгаа (2026-12-11)

Судлаач агент, WebSearch. `animation-studio` skill-ийн эх сурвалж.

## 1. Шилдэг аппууд
- **Duolingo:** Rive state machine. Аудионы цаг хугацаагаар viseme (амны хэлбэр) солигдоно. Нүүр, ам, камер нэг state machine-аар. Урт клип байхгүй.
  https://blog.duolingo.com/world-character-visemes · https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life
- **Headspace:** Illustrator → After Effects → Lottie. https://lottiefiles.com/case-studies/headspace
- **Finch:** 2.5D rig, хэрэгсэл баталгаажаагүй. https://contra.com/p/seOAX3PZ-expressive-character-animation-for-finch-app

## 2. Rive (санал болгосон)
- Web `@rive-app/react-canvas`, WASM ~261KB (brotli), lazy + preload; Rive Text хэрэггүй бол `-lite`.
  https://rive.app/docs/runtimes/react/preloading-wasm
- Native `@rive-app/react-native` (Nitro) — Expo Go-д биш, dev build. https://rive.app/docs/runtimes/react-native/adding-rive-to-expo
- Үнэ: Free (3 файл), Cadet ~$9/сар. https://rive.app/docs/account-admin/pricing
- Rive CLI нь RML (текст)-ээс `.riv` build хийнэ, `--verify`. Экспортод нэвтрэлт. Шинэ — spike хэрэгтэй.
  https://rive.app/docs/cli/overview · https://rive.app/docs/runtimes/advanced-topic/rml

## 3. Lottie
- `lottie-web` / dotLottie. State сул. LottieFiles prompt-to-Lottie (credit), лиценз marketplace-ийг дагана.
  https://lottiefiles.com/tools/text-to-lottie · https://lottiefiles.com/page/lottie-ai-terms

## 4. 3D
- Meshy auto-rig 5cr, анимейшн 3cr (`Big_Wave_Hello` 28, `Formal_Bow` 41). API Pro. Free гаралт CC BY 4.0.
  https://docs.meshy.ai/api/animation-library · https://docs.meshy.ai/api/pricing
- Draco/meshopt 70–90% жижигрүүлнэ, three.js жин нэмнэ. 15 хоногт uncanny/удаан эрсдэл → санал болгоогүй.

## 5. AI 2D
- Character sheet → давхарга → vectorize SVG. Recraft зөвхөн төлбөртэй багц арилжааны эрхтэй.
  https://www.recraft.ai/docs/plans-and-billing/commercial-rights-ownership-and-copyright

## 6. Тренд
- Хөдөлгөөн брэндийн гол хэсэг (BUCK 2026), энгийн уншигдахуйц маскот.
  https://pencilsdown.buck.co/p/looking-ahead-bucks-2026-predictions · https://www.creativebloq.com/design/branding/mascots-are-back-but-not-as-you-know-them

## 15 хоногийн санал
Зураг → давхаргатай SVG → Rive bone rig → state machine (`idle`, `blink`, `greet`, `paper`) → web lazy load, reduce motion үед хөдөлгөөнгүй SVG.
Хэрэгтэй: Rive бүртгэл, rig хийх хүн, хэв маяг/соёл батлах хүн, (AI зураг бол) төлбөртэй багц. Meshy хэрэггүй.
