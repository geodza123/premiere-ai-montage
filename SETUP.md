# SETUP — пошаговая инструкция для человека

Если ты хочешь, чтобы инструкцию выполнила нейросеть — открой [AGENTS.md](AGENTS.md) и просто отдай его Claude Code или Claude Desktop. Здесь — для тех, кто будет ставить руками или хочет понимать, что происходит.

Цель: запустить связку **Claude → MCP-сервер → UXP-плагин → Premiere Pro**, чтобы нейросеть могла управлять монтажом.

---

## Часть 1. Подписки и платное ПО

### 1.1 Adobe Creative Cloud
- Нужна подписка с доступом к **Premiere Pro** — план «Premiere Pro» (~₽1500/мес) или «All Apps».
- Завести аккаунт и оплатить: https://www.adobe.com/creativecloud.html
- Установить **Adobe Creative Cloud** (десктоп-приложение), залогиниться.

### 1.2 Premiere Pro
- В Creative Cloud → вкладка «Apps» → установить **Premiere Pro** (версия **25.0** или выше — это «Premiere Pro 2025», требование UXP-плагина).
- Запустить хотя бы один раз, согласиться с EULA.

### 1.3 UXP Developer Tools (бесплатно, через CC)
- В Creative Cloud найти **Adobe UXP Developer Tools** (или Adobe UXP Developer Tool) и установить.
- Запустить, если попросит залогиниться — войти тем же Adobe ID.

### 1.4 Нейросеть (на выбор)
- **Claude Desktop** — https://claude.ai/download (бесплатно, есть платные планы) — самый простой путь, MCP «из коробки».
- **Claude Code** (CLI) — `npm install -g @anthropic-ai/claude-code`, либо https://claude.com/code.

Любой из вариантов умеет работать с MCP-серверами.

---

## Часть 2. Базовое окружение

### 2.1 Node.js 20+
```bash
# macOS (через Homebrew)
brew install node

# Проверка
node -v   # должно быть >= 20
npm -v
```

Если нет Homebrew: https://brew.sh — поставить одной командой.

### 2.2 Git
```bash
# macOS
xcode-select --install   # ставит git вместе с CLT
git --version
```

---

## Часть 3. Развёртывание проекта

### 3.1 Клонировать этот репозиторий

```bash
mkdir -p ~/Workspace/auto-montage
cd ~/Workspace/auto-montage
git clone https://github.com/geodza123/premiere-ai-montage.git
cd premiere-ai-montage
```

### 3.2 Запустить автоустановщик

```bash
bash scripts/install.sh
```

Что он делает:
1. Клонирует upstream-репозитории `mikechambers/adb-mcp` и `leancoderkavy/premiere-pro-mcp` рядом с этим репо.
2. Применяет патч из `patches/` к `adb-mcp` (добавляет `removeVideoFilter`).
3. Ставит зависимости (`npm install`) внутри `adb-mcp/mcp` и `adb-mcp/adb-proxy-socket`.
4. Печатает следующие шаги.

После выполнения у тебя должна получиться структура:

```
~/Workspace/auto-montage/
├── premiere-ai-montage/   ← этот репо
├── adb-mcp/               ← upstream от mikechambers
└── premiere-pro-mcp/      ← upstream от leancoderkavy (резервный)
```

---

## Часть 4. Запуск компонентов

Связка состоит из трёх частей, которые должны работать одновременно:

```
Claude (нейросеть)  ⇄  MCP Server  ⇄  Proxy (ws://localhost:3001)  ⇄  UXP Plugin  ⇄  Premiere Pro
```

### 4.1 Запустить Proxy Server (WebSocket на порту 3001)

```bash
cd ~/Workspace/auto-montage/adb-mcp/adb-proxy-socket
node proxy.js
```

Должно вывести что-то вроде `WebSocket server running on port 3001`. Окно терминала оставить открытым.

> На macOS можно сделать автозапуск через launchd (см. [docs/autostart-macos.md](docs/autostart-macos.md)).

### 4.2 Установить UXP-плагин в Premiere

Вариант **A — кастомный плагин «MCP Bridge»** из этого репо (минимальный, наш):
1. Открыть **Adobe UXP Developer Tools**.
2. Add Plugin… → выбрать файл `premiere-ai-montage/uxp-plugin/manifest.json`.
3. Нажать **Load** напротив плагина — он появится в Premiere в **Window > Extensions > MCP Bridge**.

Вариант **B — полноценный плагин из upstream** (рекомендуется, больше команд):
1. В **UXP Developer Tools**: Add Plugin… → выбрать `adb-mcp/uxp/pr/manifest.json`.
2. В настройках плагина включить **Connect on Launch** (чтобы автоматически коннектился к прокси).
3. Запустить Premiere Pro — плагин появится в **Window > Extensions > Premiere MCP Agent**.

Если плагин не подключился автоматически — открой панель и нажми **Connect**.

### 4.3 Подключить MCP-сервер к Claude

#### Для Claude Desktop
Открыть конфиг (на macOS):
```bash
mkdir -p ~/Library/Application\ Support/Claude
nano ~/Library/Application\ Support/Claude/claude_desktop_config.json
```

Добавить (или дополнить существующий) блок:
```json
{
  "mcpServers": {
    "adobe-premiere": {
      "command": "node",
      "args": ["/АБСОЛЮТНЫЙ/ПУТЬ/К/adb-mcp/mcp/index.js"]
    }
  }
}
```

Перезапустить Claude Desktop. В чате внизу должен появиться значок «🔌» — значит MCP подключился.

#### Для Claude Code
```bash
claude mcp add adobe-premiere -- node /АБСОЛЮТНЫЙ/ПУТЬ/К/adb-mcp/mcp/index.js
claude mcp list   # проверить
```

### 4.4 Скопировать правила Claude Code (опционально, но полезно)

Файл `claude-rules/premiere-mcp.md` — это инструкция для Claude, как правильно пользоваться этими MCP-инструментами (типовой workflow монтажа, частые ошибки, формула пересчёта секунд в ticks).

```bash
mkdir -p ~/.claude/rules
cp claude-rules/premiere-mcp.md ~/.claude/rules/
```

---

## Часть 5. Проверка работоспособности

1. Premiere Pro **запущен**.
2. UXP-плагин **подключён** к прокси (зелёный индикатор в панели).
3. Прокси-сервер **слушает** порт 3001 (`lsof -i :3001 | grep LISTEN` — должно показать процесс node).
4. В Claude (Desktop / Code) написать:
   > Какие MCP-инструменты для Premiere Pro у тебя сейчас есть? Сделай вызов `get_project_info` и покажи результат.

Если в ответе виден `"status": "SUCCESS"` и информация о текущем проекте Premiere — всё работает.

---

## Частые проблемы

| Симптом | Что делать |
|---|---|
| `Connection Timed Out` | Прокси не запущен или плагин не нажал Connect |
| Аудио и видео разъезжаются после обрезки | Резать **обе** дорожки (VIDEO и AUDIO) с одинаковыми start/end |
| Гэпы между клипами после удаления | Вызвать `close_gaps_on_sequence` и для VIDEO, и для AUDIO |
| MCP-инструменты не видны в Claude | Проверить путь в конфиге (абсолютный!), перезапустить Claude |
| UXP-плагин не загружается | Версия Premiere Pro < 25.0 — обновить через Creative Cloud |
| `EADDRINUSE :3001` | Прокси уже запущен в другом окне — `lsof -i :3001`, убить старый |

---

## Что дальше

- Прочитать [claude-rules/premiere-mcp.md](claude-rules/premiere-mcp.md) — там полный список MCP-инструментов и типовой workflow монтажа.
- Попробовать сценарий: «Импортируй видео из такой-то папки, создай секвенцию, обрежь паузы дольше 1 сек, добавь cross dissolve между клипами, экспортируй в `~/Desktop/output.mp4`».
- Если хочется автозапуска прокси на macOS — см. [docs/autostart-macos.md](docs/autostart-macos.md).
