/**
 * Voice Browser - Browser Action Executor
 * Mengeksekusi aksi tervalidasi menggunakan Chrome Extension APIs (tabs, windows).
 */

import { validator } from './validator.js';
import { resolver } from '../resolver/resolver.js';
import { store } from '../storage/store.js';

export class ActionExecutor {
  constructor() {
    this.isChromeAvailable = typeof chrome !== 'undefined' && chrome.tabs;
  }

  /**
   * Mengeksekusi serangkaian aksi tervalidasi
   * @param {Array|Object} actionPayload Objek { actions: [...] } atau array aksi
   * @returns {Promise<Object>} Status hasil eksekusi { success, executedCount, lastMessage }
   */
  async execute(actionPayload) {
    const rawActions = Array.isArray(actionPayload) ? actionPayload : (actionPayload?.actions || []);
    const validActions = validator.validateAll(rawActions);

    if (validActions.length === 0) {
      return { success: false, message: 'Tidak ada aksi valid yang dapat mengeksekusi.' };
    }

    let lastResult = { success: true, message: '' };
    let count = 0;
    const openedSites = [];

    for (const act of validActions) {
      lastResult = await this.executeSingle(act);
      if (lastResult.success) {
        count++;
        if (lastResult.message) {
          openedSites.push(lastResult.message.replace(/^Membuka\s+|^\\[Dev Mode\\]\s+Membuka\s+/i, ''));
        }
      }
    }

    let summaryMessage = lastResult.message;
    if (count > 1 && openedSites.length > 1) {
      summaryMessage = `Membuka ${openedSites.join(', ')} (${count} website)`;
    }

    return {
      success: lastResult.success,
      executedCount: count,
      message: summaryMessage
    };
  }

  /**
   * Eksekusi satu aksi spesifik
   * @param {Object} action 
   */
  async executeSingle(action) {
    const { action: actType } = action;

    switch (actType) {
      case 'open_website': {
        const resolved = await resolver.resolveDestination(action.target);
        return this.openUrl(resolved.url, action.mode === 'window', resolved.resolvedName);
      }

      case 'search': {
        const resolved = resolver.getSearchFallback(action.query);
        return this.openUrl(resolved.url, false, resolved.resolvedName);
      }

      case 'open_new_tab': {
        if (this.isChromeAvailable) {
          await chrome.tabs.create({});
          return { success: true, message: 'Tab baru dibuka' };
        } else {
          window.open('about:blank', '_blank');
          return { success: true, message: '[Dev Mode] Tab baru dibuka' };
        }
      }

      case 'open_new_window': {
        if (this.isChromeAvailable && chrome.windows) {
          await chrome.windows.create({});
          return { success: true, message: 'Window baru dibuka' };
        } else {
          window.open('about:blank', '_blank', 'width=800,height=600');
          return { success: true, message: '[Dev Mode] Window baru dibuka' };
        }
      }

      case 'close_tab': {
        if (this.isChromeAvailable) {
          const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (activeTab) {
            await chrome.tabs.remove(activeTab.id);
            return { success: true, message: 'Tab aktif ditutup' };
          }
          return { success: false, message: 'Tidak ada tab aktif' };
        } else {
          return { success: false, message: 'Fungsi tutup tab membutuhkan Chrome Extension API' };
        }
      }

      case 'reload_page': {
        if (this.isChromeAvailable) {
          const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (activeTab) {
            await chrome.tabs.reload(activeTab.id);
            return { success: true, message: 'Halaman direload' };
          }
        } else {
          window.location.reload();
          return { success: true, message: '[Dev Mode] Halaman direload' };
        }
        return { success: false, message: 'Gagal reload tab' };
      }

      case 'switch_tab': {
        if (this.isChromeAvailable) {
          const tabs = await chrome.tabs.query({ currentWindow: true });
          if (!tabs || tabs.length <= 1) return { success: true, message: 'Hanya ada 1 tab' };

          const activeIdx = tabs.findIndex(t => t.active);
          let targetIdx = 0;

          if (action.direction === 'previous') {
            targetIdx = activeIdx > 0 ? activeIdx - 1 : tabs.length - 1;
          } else {
            targetIdx = activeIdx < tabs.length - 1 ? activeIdx + 1 : 0;
          }

          await chrome.tabs.update(tabs[targetIdx].id, { active: true });
          return { success: true, message: `Pindah ke tab ${targetIdx + 1}` };
        }
        return { success: false, message: 'Pindah tab memerlukan Chrome API' };
      }

      case 'navigate': {
        if (this.isChromeAvailable) {
          const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (activeTab) {
            if (action.direction === 'back' && chrome.tabs.goBack) {
              await chrome.tabs.goBack(activeTab.id);
              return { success: true, message: 'Navigasi kembali (Back)' };
            } else if (action.direction === 'forward' && chrome.tabs.goForward) {
              await chrome.tabs.goForward(activeTab.id);
              return { success: true, message: 'Navigasi maju (Forward)' };
            }
          }
        }
        return { success: false, message: `Navigasi ${action.direction} tidak didukung` };
      }

      case 'execute_custom_command': {
        const customCmds = await store.getCustomCommands();
        const normName = action.commandName.toLowerCase().trim();
        const found = customCmds.find(c => c.name.toLowerCase() === normName || c.trigger.toLowerCase() === normName);

        if (!found) {
          return { success: false, message: `Custom command "${action.commandName}" tidak ditemukan.` };
        }

        let isNewWin = found.mode === 'new_window';
        let winId = null;

        if (isNewWin && this.isChromeAvailable && chrome.windows) {
          const win = await chrome.windows.create({});
          winId = win.id;
        }

        // Eksekusi setiap aksi dalam macro
        for (const subAct of found.actions) {
          if (subAct.action === 'open_website') {
            const resolved = await resolver.resolveDestination(subAct.target);
            if (winId && this.isChromeAvailable) {
              await chrome.tabs.create({ windowId: winId, url: resolved.url });
            } else {
              await this.openUrl(resolved.url, false, resolved.resolvedName);
            }
          }
        }
        return { success: true, message: `Custom command "${found.name}" berhasil dijalankan.` };
      }

      default:
        return { success: false, message: 'Tipe aksi tidak dikenal' };
    }
  }

  /**
   * Helper pembuka URL ke tab atau window
   */
  async openUrl(url, asWindow = false, titleName = '') {
    if (this.isChromeAvailable) {
      if (asWindow && chrome.windows) {
        await chrome.windows.create({ url });
        return { success: true, message: `Membuka ${titleName || url} di window baru` };
      } else {
        await chrome.tabs.create({ url, active: true });
        return { success: true, message: `Membuka ${titleName || url}` };
      }
    } else {
      if (asWindow) {
        window.open(url, '_blank', 'width=1024,height=768');
      } else {
        window.open(url, '_blank');
      }
      return { success: true, message: `[Dev Mode] Membuka ${url}` };
    }
  }
}

export const executor = new ActionExecutor();
