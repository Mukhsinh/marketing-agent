import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { CONFIG_PATHS } from '../config/markdownConfig.js';
import { DB_PATH } from '../db/database.js';

export function getMcpConfig() {
  if (!fs.existsSync(CONFIG_PATHS.mcpConfig)) {
    return { mcpServers: {} };
  }
  try {
    const raw = fs.readFileSync(CONFIG_PATHS.mcpConfig, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { mcpServers: {} };
  }
}

export function saveMcpConfig(config) {
  const normalized = {
    mcpServers: config.mcpServers || {},
  };
  fs.writeFileSync(CONFIG_PATHS.mcpConfig, JSON.stringify(normalized, null, 2), 'utf8');
  return normalized;
}

function commandExists(cmd) {
  try {
    const checker = process.platform === 'win32' ? `where ${cmd}` : `which ${cmd}`;
    execSync(checker, { stdio: 'ignore', timeout: 2500 });
    return true;
  } catch {
    return false;
  }
}

export function getMcpServersWithStatus() {
  const config = getMcpConfig();
  const servers = config.mcpServers || {};
  const npxAvailable = commandExists('npx');
  const dbExists = fs.existsSync(DB_PATH);

  return Object.entries(servers).map(([name, cfg]) => {
    const enabled = cfg.enabled !== false;
    let status = 'disabled';
    let healthMessage = 'Dinonaktifkan oleh admin';

    if (enabled) {
      if (cfg.serverUrl || cfg.endpoint || cfg.url) {
        status = 'connected';
        healthMessage = `MCP Remote aktif: ${(cfg.serverUrl || cfg.endpoint || cfg.url).slice(0, 64)}`;
      } else if (cfg.command === 'npx') {
        if (name.includes('sqlite') && !dbExists) {
          status = 'warning';
          healthMessage = 'Database SQLite belum ditemukan';
        } else if (npxAvailable) {
          status = 'connected';
          healthMessage = 'Runtime npx tersedia & siap dijalankan oleh Antigravity MCP Host';
        } else {
          status = 'error';
          healthMessage = 'Perintah npx tidak ditemukan di PATH';
        }
      } else if (cfg.command) {
        const exists = commandExists(cfg.command);
        status = exists ? 'connected' : 'warning';
        healthMessage = exists ? `Binary "${cfg.command}" siap` : `Binary "${cfg.command}" belum terdeteksi di PATH`;
      }
    }

    return {
      name,
      enabled,
      description: cfg.description || 'Custom MCP Server',
      command: cfg.command || '',
      args: Array.isArray(cfg.args) ? cfg.args : [],
      endpoint: cfg.endpoint || cfg.url || '',
      status,
      healthMessage,
    };
  });
}

