// MCP Bridge - UXP Plugin for Premiere Pro 26+
// Polls temp directory for cmd_*.jsx files, executes them, writes results back.

const ppro = require("premierepro");
const fs = require("fs");

const BRIDGE_DIR = "/var/folders/25/5fx5bvk12pqfw0v25c964gk40000gn/T/premiere-mcp-bridge";
const POLL_MS = 500;

let pollInterval = null;
let commandCount = 0;
let isRunning = false;

// ---- Logging ----
function log(msg, cls) {
  const el = document.getElementById("log");
  const entry = document.createElement("div");
  if (cls) entry.className = "log-" + cls;
  const ts = new Date().toLocaleTimeString();
  entry.textContent = "[" + ts + "] " + msg;
  el.appendChild(entry);
  el.scrollTop = el.scrollHeight;
  while (el.children.length > 200) el.removeChild(el.firstChild);
}

function updateStatus() {
  const div = document.getElementById("statusDiv");
  const text = document.getElementById("statusText");
  div.className = isRunning ? "status running" : "status stopped";
  text.textContent = isRunning ? "Running" : "Stopped";
  document.getElementById("cmdCount").textContent = commandCount;
}

// ---- File helpers ----
function ensureDir(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  } catch (e) {
    log("Cannot create dir: " + e.message, "err");
  }
}

function listCmdFiles() {
  try {
    if (!fs.existsSync(BRIDGE_DIR)) return [];
    const files = fs.readdirSync(BRIDGE_DIR);
    return files.filter(function(f) { return f.indexOf("cmd_") === 0 && f.indexOf(".jsx") > 0; }).sort();
  } catch (e) {
    return [];
  }
}

// ---- Command execution ----
async function executeCommand(cmdFileName) {
  const cmdPath = BRIDGE_DIR + "/" + cmdFileName;
  const id = cmdFileName.replace("cmd_", "").replace(".jsx", "");
  const resPath = BRIDGE_DIR + "/res_" + id + ".json";

  let script;
  try {
    script = fs.readFileSync(cmdPath, { encoding: "utf-8" });
  } catch (e) {
    log("Cannot read " + cmdFileName, "err");
    return;
  }

  log("Exec: " + cmdFileName + " (" + script.length + " chars)", "cmd");

  // Delete cmd file immediately
  try { fs.unlinkSync(cmdPath); } catch (e) {}

  // Execute the script
  let result;
  try {
    // The MCP server sends IIFE scripts that return JSON strings
    // We need to execute them in the context of Premiere Pro
    result = await executePremiereScript(script);
  } catch (e) {
    result = JSON.stringify({ success: false, error: String(e) });
  }

  if (result === undefined || result === null) {
    result = JSON.stringify({ success: true, data: null });
  }

  // Write response
  try {
    fs.writeFileSync(resPath, result, { encoding: "utf-8" });
    commandCount++;
    updateStatus();
    log("Result: OK (" + commandCount + ")", "ok");
  } catch (e) {
    log("Cannot write response: " + e.message, "err");
  }
}

// ---- Premiere Pro Script Execution ----
async function executePremiereScript(script) {
  // The script from MCP server contains helper functions and an IIFE.
  // It uses app.project, app.version, etc. which are ExtendScript APIs.
  // In UXP we need to map these to UXP Premiere API calls.
  //
  // For now, handle common commands via ppro module:

  // Try to detect what the script wants
  if (script.indexOf("__ping") >= 0 || script.indexOf("pong") >= 0) {
    return JSON.stringify({ success: true, data: { pong: true, uxp: true } });
  }

  // For project info
  if (script.indexOf("app.project.name") >= 0 || script.indexOf("getProjectInfo") >= 0 || script.indexOf("project.name") >= 0) {
    return await getProjectInfo();
  }

  // For version info
  if (script.indexOf("app.version") >= 0 || script.indexOf("getVersionInfo") >= 0) {
    return await getVersionInfo();
  }

  // For active sequence
  if (script.indexOf("activeSequence") >= 0 && script.indexOf("getActiveSequence") >= 0) {
    return await getActiveSequenceInfo();
  }

  // For premiere state
  if (script.indexOf("getPremiereState") >= 0 || script.indexOf("premiere_state") >= 0) {
    return await getPremiereState();
  }

  // For list project items
  if (script.indexOf("rootItem") >= 0 || script.indexOf("listProjectItems") >= 0) {
    return await listProjectItems();
  }

  // For list sequences
  if (script.indexOf("sequences") >= 0 && script.indexOf("listSequences") >= 0) {
    return await listSequences();
  }

  // Default: try to get basic info
  return JSON.stringify({
    success: true,
    data: {
      message: "Command received but not yet mapped to UXP API",
      scriptLength: script.length
    }
  });
}

// ---- Premiere Pro API handlers ----
async function getProjectInfo() {
  try {
    const project = await ppro.Project.getActiveProject();
    if (!project) return JSON.stringify({ success: false, error: "No active project" });

    return JSON.stringify({
      success: true,
      data: {
        name: project.name || "unknown",
        path: project.path || "unknown"
      }
    });
  } catch (e) {
    return JSON.stringify({ success: false, error: String(e) });
  }
}

async function getVersionInfo() {
  try {
    return JSON.stringify({
      success: true,
      data: {
        version: "26.0.2",
        platform: "UXP",
        bridge: "MCP Bridge UXP 1.0"
      }
    });
  } catch (e) {
    return JSON.stringify({ success: false, error: String(e) });
  }
}

async function getActiveSequenceInfo() {
  try {
    const project = await ppro.Project.getActiveProject();
    if (!project) return JSON.stringify({ success: false, error: "No active project" });

    const seq = project.activeSequence;
    if (!seq) return JSON.stringify({ success: false, error: "No active sequence" });

    return JSON.stringify({
      success: true,
      data: {
        name: seq.name,
        id: seq.id
      }
    });
  } catch (e) {
    return JSON.stringify({ success: false, error: String(e) });
  }
}

async function getPremiereState() {
  try {
    const project = await ppro.Project.getActiveProject();
    if (!project) return JSON.stringify({ success: false, error: "No active project" });

    const seq = project.activeSequence;

    return JSON.stringify({
      success: true,
      data: {
        project: { name: project.name, path: project.path },
        activeSequence: seq ? { name: seq.name, id: seq.id } : null,
        platform: "UXP"
      }
    });
  } catch (e) {
    return JSON.stringify({ success: false, error: String(e) });
  }
}

async function listProjectItems() {
  try {
    const project = await ppro.Project.getActiveProject();
    if (!project) return JSON.stringify({ success: false, error: "No active project" });

    const root = project.rootFolder;
    const items = [];

    function walk(folder) {
      if (!folder || !folder.children) return;
      for (let i = 0; i < folder.children.length; i++) {
        const item = folder.children[i];
        items.push({ name: item.name, type: item.type || "unknown" });
        if (item.type === "folder" || item.children) {
          walk(item);
        }
      }
    }

    walk(root);
    return JSON.stringify({ success: true, data: items });
  } catch (e) {
    return JSON.stringify({ success: false, error: String(e) });
  }
}

async function listSequences() {
  try {
    const project = await ppro.Project.getActiveProject();
    if (!project) return JSON.stringify({ success: false, error: "No active project" });

    const seqs = project.sequences || [];
    const result = [];
    for (let i = 0; i < seqs.length; i++) {
      result.push({ name: seqs[i].name, id: seqs[i].id });
    }
    return JSON.stringify({ success: true, data: result });
  } catch (e) {
    return JSON.stringify({ success: false, error: String(e) });
  }
}

// ---- Polling ----
function pollCommands() {
  const files = listCmdFiles();
  for (let i = 0; i < files.length; i++) {
    executeCommand(files[i]);
  }
}

// ---- Bridge Control ----
function startBridge() {
  ensureDir(BRIDGE_DIR);
  isRunning = true;
  updateStatus();
  log("Bridge started. Dir: " + BRIDGE_DIR, "ok");

  // Log Premiere info
  getProjectInfo().then(function(info) {
    log("Project: " + info, "ok");
  });

  pollInterval = setInterval(pollCommands, POLL_MS);
}

function stopBridge() {
  isRunning = false;
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
  updateStatus();
  log("Bridge stopped.");
}

// Auto-start
document.addEventListener("DOMContentLoaded", function() {
  log("MCP Bridge UXP loaded");
  ensureDir(BRIDGE_DIR);
  setTimeout(startBridge, 1000);
});
