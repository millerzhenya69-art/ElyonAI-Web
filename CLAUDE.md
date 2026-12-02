# ⚠️ PENDING CHANGES — НЕ ПРОПУСТИ ПРИ КОММИТЕ / PUSH

Эти правки сделаны в рабочей папке (18.10.2026), **ещё не закоммичены**, и нужны в следующем коммите. Не делай `git checkout`/`git restore`/`git stash` по этим файлам, не откатывай их.

| Файл | Что изменено | Почему |
|---|---|---|
| `index.html` | блок «Deep reasoning» и карточка «Four tiers» → «Free & Pro» (Sol/Rune — Pro, Nova/Sage — Free) | сайт показывал устаревшую линейку Core / PRO / Absolution |
| `app.html` | placeholder подписки `Elyon Core` → `Free` | та же причина (JS всё равно подставляет «Free» после загрузки) |

Реальная линейка (источник правды — `elyon-ai-server/config.py → MODEL_REGISTRY`, `elyon-app/lib/models/user_model.dart`):
Free: Nova, Sage · Pro (150 ₽/мес, 50 ⭐): + Sol, Rune · лимит 15 / 30 сообщений в день.

## Что сделать
1. `git status` — убедись, что `index.html` и `app.html` в списке изменённых (`M`).
2. Добавь их в коммит (`git add index.html app.html`), сообщение вроде: `fix(site): align landing copy with real model lineup (Sol/Nova/Rune/Sage, Free & Pro)`.
3. После push — **удали этот файл** (`CLAUDE.md`) и закоммить удаление, либо оставь только если владелец хочет держать его в репозитории.
