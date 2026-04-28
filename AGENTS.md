# AGENTS.md — инструкция для нейросети

> **Как пользоваться:** скопируй содержимое этого файла или дай ссылку нейросети (Claude Desktop / Claude Code / любой LLM-агент с доступом к терминалу), и попроси «развернуть проект по AGENTS.md». Дальше она пойдёт по чек-листу сама. Те шаги, которые требуют человека (купить подписку, кликнуть в UXP Developer Tools), агент попросит сделать пользователя и подождёт.

Ты — AI-ассистент, разворачивающий проект **Premiere AI Montage** на macOS. Цель: пользователь по итогу может в Claude писать «обрежь паузы и склей» и Premiere слушается.

## Архитектура (на словах для контекста)

```
Claude (ты)  ⇄  MCP Server (Node.js)  ⇄  Proxy (ws://localhost:3001)  ⇄  UXP Plugin  ⇄  Premiere Pro
```

Все четыре компонента должны работать одновременно. Без любого из них связка не поднимется.

## Алгоритм развёртывания

Иди по шагам. На каждом шаге, который требует действий человека, **спрашивай подтверждение** и жди ответ. Не предполагай, что что-то уже сделано — проверяй.

### Шаг 1 — Проверка предварительных условий

Выполни и покажи пользователю результат:

```bash
# OS
sw_vers 2>/dev/null || uname -a

# Node.js
node -v 2>/dev/null || echo "NODE_MISSING"

# Git
git --version 2>/dev/null || echo "GIT_MISSING"

# Premiere Pro установлен?
ls -d "/Applications/Adobe Premiere Pro"* 2>/dev/null || echo "PREMIERE_MISSING"

# UXP Developer Tools установлены?
ls -d "/Applications/Adobe UXP Developer Tool"* "/Applications/Adobe UXP Developer Tools"* 2>/dev/null || echo "UXP_DEV_TOOLS_MISSING"

# Claude Desktop / Claude Code?
ls -d "/Applications/Claude.app" 2>/dev/null || which claude 2>/dev/null || echo "CLAUDE_MISSING"
```

Если что-то отсутствует — попроси пользователя установить (см. SETUP.md, раздел «Часть 1» и «Часть 2»). Без подписки Adobe и Premiere Pro 25+ дальше двигаться нельзя.

### Шаг 2 — Клонирование репозиториев

Создай рабочую папку и склонируй upstream:

```bash
WORKDIR="$HOME/Workspace/auto-montage"
mkdir -p "$WORKDIR"
cd "$WORKDIR"

# Если premiere-ai-montage ещё не склонирован
[ -d premiere-ai-montage ] || git clone https://github.com/geodza123/premiere-ai-montage.git

# Запустить установщик — он клонирует upstream и применит патчи
bash premiere-ai-montage/scripts/install.sh
```

Если установщик упадёт — прочитай его вывод, скажи пользователю что не так.

### Шаг 3 — Настройка MCP в Claude

Спроси пользователя: «Ты используешь Claude Desktop или Claude Code?». Дальше:

**Claude Desktop:**
```bash
CONFIG="$HOME/Library/Application Support/Claude/claude_desktop_config.json"
mkdir -p "$(dirname "$CONFIG")"
[ -f "$CONFIG" ] || echo '{}' > "$CONFIG"

# Покажи текущий конфиг и предложи отредактировать (вручную или через jq)
cat "$CONFIG"
```

Добавь блок `mcpServers.adobe-premiere`:
```json
{
  "command": "node",
  "args": ["~/Workspace/auto-montage/adb-mcp/mcp/index.js"]
}
```

Путь должен быть **абсолютным** — раскрой `~` через `echo $HOME`. После редактирования попроси пользователя перезапустить Claude Desktop.

**Claude Code:**
```bash
claude mcp add adobe-premiere -- node "$HOME/Workspace/auto-montage/adb-mcp/mcp/index.js"
claude mcp list
```

### Шаг 4 — Запуск Proxy Server

```bash
cd "$HOME/Workspace/auto-montage/adb-mcp/adb-proxy-socket"
# Запусти в фоне или попроси пользователя открыть отдельное окно терминала
node proxy.js &
sleep 1
lsof -i :3001 | grep LISTEN
```

Если порт 3001 не слушается — диагностируй (см. [SETUP.md](SETUP.md), раздел «Частые проблемы»).

### Шаг 5 — Установка UXP-плагина (требует человека)

UXP-плагин нельзя установить из терминала — нужен графический клик. Скажи пользователю буквально:

> Открой приложение **Adobe UXP Developer Tools**. Нажми **Add Plugin…**. Выбери файл:
> `~/Workspace/auto-montage/adb-mcp/uxp/pr/manifest.json`
> Нажми **Load** напротив добавленного плагина. Проверь галочку «Connect on Launch».
> Потом запусти Premiere Pro и убедись, что в **Window > Extensions** появился пункт **Premiere MCP Agent**.

Подожди подтверждения от пользователя.

### Шаг 6 — Скопировать правила Claude Code (если используется Claude Code)

```bash
mkdir -p "$HOME/.claude/rules"
cp "$HOME/Workspace/auto-montage/premiere-ai-montage/claude-rules/premiere-mcp.md" "$HOME/.claude/rules/"
```

Эти правила объясняют Claude Code типовой workflow монтажа, формулы (например, `ticks = seconds * 254016000000`) и частые ошибки.

### Шаг 7 — Дымовой тест

Попроси пользователя в Claude (Desktop или Code) написать:
> «Вызови MCP-инструмент `get_project_info` для Premiere и покажи результат.»

Ожидаемый результат: `"status": "SUCCESS"` и данные о текущем проекте.

Если не работает — сверься с матрицей в [SETUP.md](SETUP.md), раздел «Частые проблемы». Самое частое: прокси упал, плагин не нажал Connect, путь в конфиге Claude не абсолютный.

## Когда всё работает

Сообщи пользователю: «Связка поднята. Можешь говорить мне фразы вроде „импортируй видео из ~/Desktop/footage, создай секвенцию, обрежь до 30 секунд, экспортируй в ~/Desktop/out.mp4“ — я выполню это через MCP.»

Покажи 2-3 примера команд:
1. «Открой проект и выведи список секвенций.»
2. «Создай секвенцию из всех видео в `~/Desktop/raw/`, обрежь каждый клип до 5 секунд.»
3. «Добавь Cross Dissolve между всеми клипами активной секвенции и экспортируй.»

## Чего НЕ делать

- Не пытайся ставить UXP-плагин из терминала — это не работает, нужен GUI.
- Не выдавай чужой репозиторий за свой — `adb-mcp` и `premiere-pro-mcp` принадлежат другим авторам, мы их только клонируем.
- Не редактируй `adb-mcp` вручную — все наши изменения должны быть в `patches/`, чтобы upstream можно было обновить.
- Не запускай прокси на другом порту — UXP-плагин ищет именно `ws://localhost:3001`.
