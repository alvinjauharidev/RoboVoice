/**
 * Voice Browser - Background Service Worker
 * Menangani background command execution, shortcuts, dan sync pesan dari content script.
 */

import { parser } from '../ai/parser.js';
import { resolver } from '../resolver/resolver.js';
import { validator } from '../actions/validator.js';
import { executor } from '../actions/executor.js';
import { store } from '../storage/store.js';

chrome.runtime.onInstalled.addListener(() => {
  console.log('[Voice Browser] Service Worker (Module Mode) aktif.');
});

// Message Listener dari Content Script / Popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'EXECUTE_RAW_COMMAND') {
    handleRawCommand(message.text)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ success: false, message: err.message || 'Gagal mengeksekusi.' }));
    return true; // Async response
  }
});

async function handleRawCommand(rawText) {
  if (!rawText || !rawText.trim()) {
    return { success: false, message: 'Teks perintah kosong.' };
  }

  try {
    // 1. Parsing Intent & Action (Mendukung Custom Commands Macros)
    const parsedPayload = await parser.parseAsync(rawText);

    if (!parsedPayload.actions || parsedPayload.actions.length === 0) {
      await store.addHistory({ transcript: rawText, actions: [], status: 'error' });
      return { success: false, message: 'Perintah tidak dikenali.' };
    }

    // 2. Validate & Execute
    const result = await executor.execute(parsedPayload);

    // 3. Save History
    await store.addHistory({
      transcript: rawText,
      actions: parsedPayload.actions,
      status: result.success ? 'success' : 'error'
    });

    return {
      success: result.success,
      message: result.message
    };
  } catch (err) {
    console.error('[Background] Error executing raw command:', err);
    return { success: false, message: 'Terjadi kesalahan sistem.' };
  }
}

// Shortcut keyboard listener (Alt+Shift+V)
chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-voice-browser') {
    if (chrome.action && chrome.action.openPopup) {
      chrome.action.openPopup().catch(() => {});
    }
  }
});
