/**
 * Voice Browser - AI Intent Parser
 * Mengurai teks perintah pengguna menjadi objek Structured Action tanpa arbitrary code.
 * Memeriksa Custom Commands (Macros) sebagai prioritas utama.
 */

import { store } from '../storage/store.js';

export class CommandParser {
  /**
   * Mengurai kalimat perintah secara asinkron dengan memuat Custom Commands dari storage
   * @param {string} rawText 
   * @returns {Promise<Object>} { actions: [...] }
   */
  async parseAsync(rawText) {
    let customCommands = [];
    try {
      customCommands = await store.getCustomCommands();
    } catch (e) {
      console.warn('Gagal membaca custom commands dari storage:', e);
    }
    return this.parse(rawText, customCommands);
  }

  /**
   * Mengurai kalimat perintah suara menjadi objek Intent terstruktur
   * @param {string} rawText 
   * @param {Array} customCommands Daftar custom commands kustom dari storage
   * @returns {Object} { actions: [...] }
   */
  parse(rawText, customCommands = []) {
    if (!rawText || typeof rawText !== 'string') {
      return { actions: [] };
    }

    let text = rawText.trim().toLowerCase();
    // Normalisasi kata 'tik tok' dengan spasi menjadi 'tiktok'
    text = text.replace(/\btik\s+tok\b/g, 'tiktok');

    // 0. PRIORITAS UTAMA: Cek pencocokan Custom Commands (Macros)
    if (Array.isArray(customCommands) && customCommands.length > 0) {
      for (const cmd of customCommands) {
        const trig = (cmd.trigger || '').toLowerCase().trim();
        const name = (cmd.name || '').toLowerCase().trim();

        if (trig && (text === trig || text === `buka ${trig}` || text === `mode ${trig}` || text === `jalankan ${trig}`)) {
          return {
            actions: [
              {
                action: 'execute_custom_command',
                commandName: cmd.name
              }
            ]
          };
        }

        if (name && (text === name || text === `buka ${name}` || text === `mode ${name}` || text === `jalankan ${name}`)) {
          return {
            actions: [
              {
                action: 'execute_custom_command',
                commandName: cmd.name
              }
            ]
          };
        }
      }
    }

    // 1. Cek jika terdapat multiple actions yang dipisahkan oleh kata "dan", "lalu", "kemudian", "and"
    // Contoh: "buka gemini dan cari kalkulus"
    const splitRegex = /\s+(?:dan|lalu|kemudian|and)\s+/i;
    if (splitRegex.test(text)) {
      const parts = text.split(splitRegex);
      const subActions = [];
      for (const part of parts) {
        const parsedPart = this.parseSingle(part.trim(), customCommands);
        if (parsedPart) {
          subActions.push(parsedPart);
        }
      }
      if (subActions.length > 0) {
        return { actions: subActions };
      }
    }

    // Single action
    const singleAction = this.parseSingle(text, customCommands);
    if (singleAction?.isMulti && Array.isArray(singleAction.actions)) {
      return { actions: singleAction.actions };
    }
    return { actions: singleAction ? [singleAction] : [] };
  }

  /**
   * Parse satu klausa perintah
   * @param {string} text 
   * @param {Array} customCommands
   * @returns {Object|null}
   */
  parseSingle(text, customCommands = []) {
    if (!text) return null;

    // --- A. BROWSING CONTROLS ---

    // Tutup tab
    if (/^(?:tutup|close)\s+(?:tab|halaman|window)/i.test(text) || text === 'tutup tab') {
      return { action: 'close_tab' };
    }

    // Reload halaman
    if (/^(?:reload|muat ulang|refresh)\s*(?:halaman|tab)?$/i.test(text)) {
      return { action: 'reload_page' };
    }

    // Buka tab baru
    if (/^(?:buka|buat|open)\s+tab\s+baru$/i.test(text) || text === 'tab baru') {
      return { action: 'open_new_tab' };
    }

    // Buka window baru
    if (/^(?:buka|buat|open)\s+window\s+baru$/i.test(text) || text === 'window baru') {
      return { action: 'open_new_window' };
    }

    // Pindah tab sebelumnya / berikutnya
    if (/(?:pindah|switch|go to)\s+(?:ke\s+)?tab\s+(?:sebelumnya|prev|previous|kiri)/i.test(text)) {
      return { action: 'switch_tab', direction: 'previous' };
    }
    if (/(?:pindah|switch|go to)\s+(?:ke\s+)?tab\s+(?:berikutnya|setelahnya|next|kanan)/i.test(text)) {
      return { action: 'switch_tab', direction: 'next' };
    }

    // Navigasi Back / Forward
    if (/^(?:kembali|back|mundur)$/i.test(text)) {
      return { action: 'navigate', direction: 'back' };
    }
    if (/^(?:maju|forward|depan)$/i.test(text)) {
      return { action: 'navigate', direction: 'forward' };
    }

    // --- B. PENCARIAN (SEARCH) ---

    // Contoh: "cari kalkulus", "search javascript tutorial"
    if (/^(?:cari|search|find|google)\s+(.+)$/i.test(text)) {
      const match = text.match(/^(?:cari|search|find|google)\s+(.+)$/i);
      return { action: 'search', query: match[1].trim() };
    }

    // --- C. MEMBUKA WEBSITE ATAU CUSTOM COMMAND ---

    // Mode window (misal: "buka gemini sebagai window" atau "buka youtube di window baru")
    const windowMatch = text.match(/^(?:buka|open|akses|go to)\s+(.+?)\s+(?:sebagai|di|in)\s+(?:window|jendela)(?:\s+baru)?$/i);
    if (windowMatch) {
      return {
        action: 'open_website',
        target: windowMatch[1].trim(),
        mode: 'window'
      };
    }

    // Standard mode tab (misal: "buka gemini", "open youtube tiktok instagram telegram")
    const openMatch = text.match(/^(?:buka|open|akses|go to|kunjungi|launch)\s+(.+)$/i);
    if (openMatch) {
      const target = openMatch[1].trim();
      
      // Cek apakah target pencarian di 'buka ...' adalah nama Custom Command
      if (Array.isArray(customCommands)) {
        const foundCmd = customCommands.find(c => c.trigger.toLowerCase().trim() === target || c.name.toLowerCase().trim() === target);
        if (foundCmd) {
          return { action: 'execute_custom_command', commandName: foundCmd.name };
        }
      }

      // Cek multi-target website (misal: "youtube tiktok instagram telegram" atau "gemini, github, chatgpt")
      const multiActions = this.parseMultiTargets(target);
      if (multiActions.length > 1) {
        return { isMulti: true, actions: multiActions };
      }

      return {
        action: 'open_website',
        target: target,
        mode: 'tab'
      };
    }

    // Jika pengguna menyebutkan frasa pendek (misal: "gemini", "youtube", "mode coding")
    return {
      action: 'open_website',
      target: text,
      mode: 'tab'
    };
  }

  /**
   * Helper untuk memeriksa dan memecah daftar target website untuk kata/nama website APAPUN
   * (Dinamis: tidak terbatas pada list yang di-hardcode saja)
   * @param {string} targetStr 
   * @returns {Array} List of open_website actions
   */
  parseMultiTargets(targetStr) {
    if (!targetStr) return [];

    // Jika dipisahkan oleh koma atau kata "dan"/"and", pecah secara pasti
    const hasExplicitDelimiter = /,|\s+(?:dan|and)\s+/i.test(targetStr);
    
    // Split berdasarkan koma, spasi, atau 'dan'/'and'
    const rawTokens = targetStr.split(/[\s,]+|\s+(?:dan|and)\s+/i).map(t => t.trim()).filter(Boolean);
    if (rawTokens.length < 2) return [];

    // Daftar stop words umum bahasa Indonesia / Inggris yang bukan nama website
    const stopWords = new Set(['di', 'ke', 'cara', 'bagaimana', 'apa', 'mengapa', 'siapa', 'yang', 'dengan', 'untuk', 'ini', 'itu', 'pada', 'how', 'to', 'what', 'why', 'is', 'for']);

    // Cek apakah ada kata stopWords (jika ada frasa "cara membuat roti", ini adalah pencarian normal, bukan multi-website)
    const containsStopWords = rawTokens.some(t => stopWords.has(t.toLowerCase()));

    if (!hasExplicitDelimiter && containsStopWords) {
      return [];
    }

    // Buat action open_website untuk SETIAP token nama website (misal: detik, kompas, tokopedia, shopee, pinterest, dll)
    const actions = rawTokens.map(token => ({
      action: 'open_website',
      target: token,
      mode: 'tab'
    }));

    return actions;
  }
}

export const parser = new CommandParser();
