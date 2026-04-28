# Premiere AI Montage

Автоматизация монтажа в Adobe Premiere Pro через нейросеть (Claude / Claude Code) по протоколу MCP.

Этот репозиторий — **сборка-инструкция**: он содержит правила, патчи и кастомный UXP-плагин, а сам MCP-сервер и плагин ставятся скриптом из открытых upstream-проектов.

## Что это даёт

Открываешь Premiere Pro, говоришь нейросети «обрежь паузы, склей лучшие дубли, добавь переходы и сохрани» — она дёргает MCP-инструменты, которые управляют Premiere через UXP-плагин: импортирует медиа, режет клипы, добавляет эффекты, экспортирует.

## Что нужно купить и установить (см. [SETUP.md](SETUP.md))

- **Adobe Creative Cloud** (подписка) — план «Premiere Pro» или «All Apps»
- **Adobe Premiere Pro 25.0** или новее
- **Adobe UXP Developer Tools** (бесплатно, через Creative Cloud)
- **Node.js** 20+
- **Claude Desktop** или **Claude Code** (нейросеть, которая будет управлять монтажом)

## Что в репозитории

```
.
├── README.md                # этот файл
├── SETUP.md                 # пошаговая инструкция для человека
├── AGENTS.md                # инструкция для нейросети — она прочитает и развернёт сама
├── scripts/install.sh       # автоустановщик
├── patches/                 # наши патчи к upstream-проектам
├── uxp-plugin/              # кастомный UXP-плагин «MCP Bridge»
├── claude-rules/            # правила для Claude Code (как пользоваться MCP)
└── docs/                    # дополнительные материалы
```

## Быстрый старт

1. Прочитай [SETUP.md](SETUP.md), купи подписку Adobe и установи Premiere Pro.
2. Запусти `bash scripts/install.sh` — клонирует upstream, применит патчи, поставит зависимости.
3. Покажи [AGENTS.md](AGENTS.md) Claude Code и скажи «разверни проект» — нейросеть пройдёт по чек-листу сама.

## Лицензия

MIT для собственного кода (см. [LICENSE](LICENSE)). Upstream-проекты остаются под своими лицензиями — см. их репозитории:

- [mikechambers/adb-mcp](https://github.com/mikechambers/adb-mcp) — MCP-сервер для Adobe Photoshop / Premiere / Illustrator
- [leancoderkavy/premiere-pro-mcp](https://github.com/leancoderkavy/premiere-pro-mcp) — альтернативный MCP-сервер для Premiere

Спасибо авторам upstream-проектов — без них этой сборки бы не существовало.
