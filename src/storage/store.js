/**
 * Voice Browser - Storage Manager
 * Mengelola chrome.storage.local untuk User Aliases, Custom Commands, Histori, dan Preferensi.
 */

export class StorageManager {
  constructor() {
    this.isChromeStorageAvailable = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  }

  async get(key, defaultValue = null) {
    if (this.isChromeStorageAvailable) {
      return new Promise((resolve) => {
        chrome.storage.local.get([key], (result) => {
          resolve(result[key] !== undefined ? result[key] : defaultValue);
        });
      });
    } else {
      const raw = localStorage.getItem(key);
      if (raw === null) return defaultValue;
      try {
        return JSON.parse(raw);
      } catch (e) {
        return raw;
      }
    }
  }

  async set(key, value) {
    if (this.isChromeStorageAvailable) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ [key]: value }, () => {
          resolve();
        });
      });
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  }

  // --- USER DEFINED ALIASES ---
  async getAliases() {
    return (await this.get('user_aliases')) || [];
  }

  async addOrUpdateAlias(aliasObj, oldName = null) {
    const list = await this.getAliases();
    const cleanName = aliasObj.name.toLowerCase().trim();
    const cleanOld = oldName ? oldName.toLowerCase().trim() : cleanName;

    const filtered = list.filter(item => item.name.toLowerCase().trim() !== cleanName && item.name.toLowerCase().trim() !== cleanOld);
    filtered.push({
      name: aliasObj.name,
      url: aliasObj.url.startsWith('http') ? aliasObj.url : `https://${aliasObj.url}`,
      aliases: (aliasObj.aliases || [aliasObj.name]).map(a => a.toLowerCase().trim())
    });
    await this.set('user_aliases', filtered);
    return filtered;
  }

  async addAlias(aliasObj) {
    return this.addOrUpdateAlias(aliasObj);
  }

  async removeAlias(aliasName) {
    const list = await this.getAliases();
    const cleanName = aliasName.toLowerCase().trim();
    const updated = list.filter(item => item.name.toLowerCase().trim() !== cleanName);
    await this.set('user_aliases', updated);
    return updated;
  }

  // --- CUSTOM COMMANDS (MACROS) ---
  async getCustomCommands() {
    const list = await this.get('custom_commands');
    if (!list) {
      const initial = [
        {
          name: "Mode Coding",
          trigger: "mode coding",
          mode: "new_window",
          actions: [
            { action: "open_website", target: "github" },
            { action: "open_website", target: "stackoverflow" },
            { action: "open_website", target: "http://localhost:5173" }
          ]
        }
      ];
      await this.set('custom_commands', initial);
      return initial;
    }
    return list;
  }

  async addOrUpdateCustomCommand(cmdObj, oldTrigger = null) {
    const list = await this.getCustomCommands();
    const cleanTrigger = cmdObj.trigger.toLowerCase().trim();
    const cleanOld = oldTrigger ? oldTrigger.toLowerCase().trim() : cleanTrigger;

    const filtered = list.filter(item => item.trigger.toLowerCase().trim() !== cleanTrigger && item.trigger.toLowerCase().trim() !== cleanOld);
    filtered.push({
      name: cmdObj.name,
      trigger: cleanTrigger,
      mode: cmdObj.mode || 'new_tab',
      actions: cmdObj.actions || []
    });
    await this.set('custom_commands', filtered);
    return filtered;
  }

  async addCustomCommand(cmdObj) {
    return this.addOrUpdateCustomCommand(cmdObj);
  }

  async removeCustomCommand(trigger) {
    const list = await this.getCustomCommands();
    const cleanTrigger = trigger.toLowerCase().trim();
    const updated = list.filter(item => item.trigger.toLowerCase().trim() !== cleanTrigger);
    await this.set('custom_commands', updated);
    return updated;
  }

  // --- COMMAND HISTORY ---
  async getHistory() {
    return (await this.get('command_history')) || [];
  }

  async addHistory(entry) {
    const history = await this.getHistory();
    const item = {
      id: Date.now().toString(),
      transcript: entry.transcript || '',
      actions: entry.actions || [],
      status: entry.status || 'success',
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    };
    history.unshift(item);
    if (history.length > 30) history.pop();
    await this.set('command_history', history);
    return history;
  }

  async clearHistory() {
    await this.set('command_history', []);
    return [];
  }

  // --- SETTINGS ---
  async getSettings() {
    const defaultSettings = {
      lang: 'id-ID',
      searchEngine: 'https://www.google.com/search?q={query}'
    };
    const saved = await this.get('settings');
    return { ...defaultSettings, ...saved };
  }

  async saveSettings(newSettings) {
    const current = await this.getSettings();
    const updated = { ...current, ...newSettings };
    await this.set('settings', updated);
    return updated;
  }
}

export const store = new StorageManager();
