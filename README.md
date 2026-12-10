# Банхар апп · Claude-ийн баг

AI Academy Asia, 1-р баг. Монгол хэв маягтай сэтгэлзүйн апп.

## Баг
| Агент | Загвар | Үүрэг |
|---|---|---|
| PM (үндсэн сешн) | Opus | Ажил хуваарилах, төлөвлөх, буруу санааг хэлэх |
| `frontend` | Sonnet | Дэлгэц, UI, 3D |
| `backend` | Opus | Өгөгдөл, API, эрдэнэ |
| `tester` | Sonnet | Тест |
| `reviewer` | Opus | Код шалгах |
| `setgel-hamgaalagch` | Opus | Сэтгэлзүйн текст, crisis шалгах |
| `uran-zurag` | Sonnet | 3D загвар |

Skill-үүд `.claude/skills/` дотор: safety-crisis, ger-design, mongol-ug, psych-tests, release-flow, expo-app, 3d-assets.

## Анх удаа эхлүүлэх (Windows)

**1. Хэрэгслүүд суулгах** (нэг удаа)
- Node.js 22+: https://nodejs.org (LTS)
- Git for Windows: https://git-scm.com/downloads/win
- Python 3: https://www.python.org (3D скриптэд)
- Claude Code. **CMD** дээр:
  ```bat
  curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd
  ```
  Шинэ cmd цонх нээгээд `claude --version` гэж шалга.

**2. Хавтсаа git болгох** (нэг удаа)
```bat
cd "C:\Users\Lenovo\Desktop\AI-academy-asia app"
git init -b main
git add -A
git commit -m "chore: Claude team setup"
```

**3. `.env` үүсгэх**
`.env.example`-ийг `.env` нэрээр хуулаад түлхүүрээ бөглө. `.env`-ийг хэзээ ч бусдад бүү явуул.

**4. Claude-ийг дуудах**
```bat
cd "C:\Users\Lenovo\Desktop\AI-academy-asia app"
claude
```
Анх удаа Claude-ийн бүртгэлээрээ нэвтэрнэ. Хавтсанд итгэх эсэхийг асуухад "Yes" гэнэ.

**5. Шалгах**
Claude дотор:
- `/agents` — 6 агент харагдана.
- `/status` — "Project settings" ачаалагдсан байна.
- "Чи хэн бэ, багт хэн хэн байна?" гэж асуу. PM гэж хариулаад багаа жагсаана.

**6. Эхний ажил**
`docs/ehnii-daalgavar.md` доторх текстийг хуулж Claude-д өг.

## Аппыг вэб дээр ажиллуулах (test-v1)
```bat
npm install
npx expo start --web
```
Тест: `npm test` · `npm run typecheck` · `npm run lint`. Контентыг xlsx-ээс дахин хөрвүүлэх: `npm run content`.

## Өдөр тутам
```bat
cd "C:\Users\Lenovo\Desktop\AI-academy-asia app"
claude
```
- Ажлаа энгийнээр хэл. PM хувааж, агентуудад өгнө.
- "Хувилбар гарга" гэвэл тест давсны дараа хувилбар хадгална.
- Загварыг тухайн сешнд солих: `/model`.

## Хавтас
| Зам | Юу |
|---|---|
| `CLAUDE.md` | Багийн дүрэм (автоматаар уншигдана) |
| `.claude/settings.json` | Загвар (Opus), түгжээтэй хавтас, `.env` уншихыг хориглосон |
| `.claude/agents/` | 6 агент |
| `.claude/skills/` | 7 skill |
| `content/` | Сэтгэл зүйчийн контент (тест, mood, дасгал) |
| `docs/` | Дизайн, админы агентын төлөвлөгөө, эхний даалгавар |
| `scripts/generate_3d.py` | 2D → 3D (Meshy) |
| `src/safety/` | ТҮГЖЭЭТЭЙ crisis хэсэг |
