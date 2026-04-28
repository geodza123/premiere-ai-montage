# Автозапуск Proxy Server на macOS (launchd)

Чтобы прокси-сервер автоматически запускался при логине и сам перезапускался, если упадёт.

## 1. Узнать абсолютные пути

```bash
which node
echo "$HOME/Workspace/auto-montage/adb-mcp/adb-proxy-socket/proxy.js"
```

## 2. Создать .plist

```bash
mkdir -p ~/Library/LaunchAgents
nano ~/Library/LaunchAgents/com.adb-mcp.proxy.plist
```

Содержимое (подставь свои пути):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.adb-mcp.proxy</string>
    <key>ProgramArguments</key>
    <array>
        <string>/opt/homebrew/bin/node</string>
        <string>/Users/ВАШ_ПОЛЬЗОВАТЕЛЬ/Workspace/auto-montage/adb-mcp/adb-proxy-socket/proxy.js</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/tmp/adb-mcp-proxy.log</string>
    <key>StandardErrorPath</key>
    <string>/tmp/adb-mcp-proxy.error.log</string>
</dict>
</plist>
```

## 3. Загрузить

```bash
launchctl load ~/Library/LaunchAgents/com.adb-mcp.proxy.plist
lsof -i :3001 | grep LISTEN     # должен показать процесс node
```

## 4. Управление

```bash
# Остановить
launchctl unload ~/Library/LaunchAgents/com.adb-mcp.proxy.plist

# Логи
tail -f /tmp/adb-mcp-proxy.log
tail -f /tmp/adb-mcp-proxy.error.log
```
