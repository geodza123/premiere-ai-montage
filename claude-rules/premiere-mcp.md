# Premiere Pro MCP — Инструкция для агентов

## Архитектура
```
Claude/Agent <-> MCP Server (mcp__adobe-premiere__*) <-> Proxy Server (ws://localhost:3001) <-> UXP Plugin <-> Premiere Pro
```

Три компонента должны работать одновременно:
1. **Proxy Server** — Node.js WebSocket-прокси на порту 3001
2. **UXP Plugin** — плагин внутри Premiere Pro ("Premiere MCP Agent")
3. **MCP Server** — уже настроен в claude_desktop_config / claude settings

## Автозапуск (что уже настроено)

### Proxy Server
- Запускается автоматически через launchd при логине
- Конфиг: `~/Library/LaunchAgents/com.adb-mcp.proxy.plist`
- Логи: `/tmp/adb-mcp-proxy.log`, `/tmp/adb-mcp-proxy.error.log`
- Бинарь: `/opt/homebrew/bin/node`
- Скрипт: `~/Workspace/Dev/active/Отдел дизайна и продакшена/Автоматизация монтажа/adb-mcp/adb-proxy-socket/proxy.js`
- Настройка: `KeepAlive: true` — перезапускается если упадёт

### UXP Plugin
- Установлен через UXP Developer Tools
- Путь: `~/Workspace/Dev/active/Отдел дизайна и продакшена/Автоматизация монтажа/adb-mcp/uxp/pr/`
- Галочка "Connect on Launch" включена — подключается автоматически при старте Premiere
- Панель: Window > Extensions > Premiere MCP Agent

## Проверка работоспособности

### Быстрая проверка (для агента)
```
mcp__adobe-premiere__get_project_info
```
Если вернулся `"status": "SUCCESS"` — всё работает.

### Если не работает — диагностика по шагам

**Шаг 1: Проверить прокси**
```bash
lsof -i :3001 | grep LISTEN
```
- Если пусто — прокси не запущен.
- Починить: `launchctl load ~/Library/LaunchAgents/com.adb-mcp.proxy.plist`
- Или вручную: `node ~/Workspace/Dev/active/Отдел\ дизайна\ и\ продакшена/Автоматизация\ монтажа/adb-mcp/adb-proxy-socket/proxy.js &`

**Шаг 2: Проверить Premiere Pro**
```bash
ps aux | grep -i "[p]remiere"
```
- Если пусто — Premiere не запущен. Попросить пользователя открыть.

**Шаг 3: Проверить плагин**
- Если прокси работает, но MCP не подключается — плагин не загружен или не нажата кнопка Connect
- Попросить пользователя: Window > Extensions > Premiere MCP Agent > Connect

## Доступные MCP-инструменты (mcp__adobe-premiere__*)

### Проект
| Инструмент | Действие |
|-----------|----------|
| `get_project_info` | Информация о проекте, секвенциях, клипах |
| `create_project` | Создать новый проект |
| `open_project` | Открыть проект |
| `save_project` | Сохранить проект |
| `save_project_as` | Сохранить как |
| `import_media` | Импортировать медиафайлы |
| `create_bin_in_active_project` | Создать папку (bin) |
| `move_project_items_to_bin` | Переместить в папку |

### Секвенция и монтаж
| Инструмент | Действие |
|-----------|----------|
| `create_sequence_from_media` | Создать секвенцию из медиа |
| `set_active_sequence` | Переключить активную секвенцию |
| `add_media_to_sequence` | Добавить медиа на таймлайн |
| `set_clip_start_end_times` | Обрезать клип (start/end в ticks) |
| `remove_item_from_sequence` | Удалить клип (с ripple delete) |
| `close_gaps_on_sequence` | Закрыть пустые промежутки |

### Эффекты
| Инструмент | Действие |
|-----------|----------|
| `add_gaussian_blur_effect` | Размытие по Гауссу |
| `add_black_and_white_effect` | Чёрно-белый |
| `add_tint_effect` | Тонирование |
| `add_motion_blur_effect` | Motion blur |
| `remove_effect` | Удалить эффект |
| `append_video_transition` | Добавить переход |

### Просмотр и экспорт
| Инструмент | Действие |
|-----------|----------|
| `get_sequence_frame_image` | Получить кадр как изображение (для просмотра) |
| `export_frame` | Экспортировать кадр в PNG/JPG |
| `export_sequence` | Экспортировать секвенцию (render) |

### Аудио и свойства
| Инструмент | Действие |
|-----------|----------|
| `set_audio_track_mute` | Замьютить аудио-трек |
| `set_clip_disabled` | Отключить клип |
| `set_video_clip_properties` | Свойства видеоклипа (позиция, масштаб) |
| `add_marker_to_sequence` | Добавить маркер |

## Важные константы

- `ticksPerSecond = 254016000000` — для конвертации секунд в ticks
- Формула: `ticks = seconds * 254016000000`
- Пример: 5 секунд = `5 * 254016000000 = 1270080000000` ticks

## Типовой workflow монтажа

1. `get_project_info` — узнать что в проекте
2. `get_sequence_frame_image` — посмотреть кадры (выбрать лучшие моменты)
3. `create_sequence_from_media` — создать секвенцию из нужных клипов
4. `set_clip_start_end_times` — обрезать каждый клип (VIDEO + AUDIO отдельно!)
5. `close_gaps_on_sequence` — убрать пустоты (VIDEO + AUDIO отдельно!)
6. `append_video_transition` — добавить переходы
7. `save_project` — сохранить
8. `export_sequence` — экспортировать

## Частые ошибки

- **"Connection Timed Out"** — прокси не запущен или плагин не подключён
- **Аудио/видео рассинхрон** — при обрезке ВСЕГДА обрезать и VIDEO и AUDIO трек с одинаковыми значениями
- **Гэпы между клипами** — после обрезки ОБЯЗАТЕЛЬНО вызвать `close_gaps_on_sequence` для обоих треков
- **track_type** — строго `"VIDEO"` или `"AUDIO"` (uppercase)

## Расположение файлов проекта

- Проекты Premiere: `~/Workspace/Content/raw-footage/` или `~/Workspace/Content/videos/`
- Экспорт: `~/Workspace/Content/exports/`
- Reels/Shorts: `~/Workspace/Content/reels/`
