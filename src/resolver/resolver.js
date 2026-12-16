/**
 * Voice Browser - Layered Website & Destination Resolver
 * 
 * Sistem Resolver Berlapis:
 * 1. User-defined Alias (Prioritas tertinggi, dari chrome.storage)
 * 2. Built-in Website Registry (data/websites.json: Gemini -> gemini.google.com, YT, GitHub, ChatGPT)
 * 3. Exact URL (http://... atau https://...)
 * 4. Verified Known Domain (mengandung TLD valid tanpa spasi, misal example.org, localhost:5173)
 * 5. Search Engine Fallback (JANGAN PERNAH MENAGABAK DOMAIN untuk kata tidak dikenal. Gunakan Search Engine)
 */

import { store } from '../storage/store.js';

export class DestinationResolver {
  constructor() {
    this.builtinRegistry = null;
  }

  /**
   * Memuat registry bawaan dari data/websites.json
   */
  async loadBuiltinRegistry() {
    if (this.builtinRegistry) return this.builtinRegistry;
    try {
      let response;
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
        response = await fetch(chrome.runtime.getURL('data/websites.json'));
      } else {
        response = await fetch('../../data/websites.json');
      }
      this.builtinRegistry = await response.json();
    } catch (e) {
      console.warn('Gagal membaca data/websites.json registry:', e);
      this.builtinRegistry = {
        "gemini": { "name": "Gemini AI", "url": "https://gemini.google.com", "aliases": ["gemini", "google gemini", "gemini ai"] },
        "youtube": { "name": "YouTube", "url": "https://youtube.com", "aliases": ["youtube", "yt"] },
        "github": { "name": "GitHub", "url": "https://github.com", "aliases": ["github", "git hub"] },
        "chatgpt": { "name": "ChatGPT", "url": "https://chatgpt.com", "aliases": ["chatgpt", "chat gpt"] }
      };
    }
    return this.builtinRegistry;
  }

  /**
   * Resolusi kata kunci target menjadi URL tujuan akhir menggunakan sistem 5 lapis
   * @param {string} targetTarget Kata kunci situs web
   * @returns {Promise<Object>} { url, isFallback, resolvedName }
   */
  async resolveDestination(targetTarget) {
    if (!targetTarget || typeof targetTarget !== 'string') {
      return this.getSearchFallback('');
    }

    const norm = targetTarget.trim().toLowerCase();

    // LAPIS 1: User-Defined Alias (Prioritas Utama)
    const userAliases = await store.getAliases();
    for (const item of userAliases) {
      if (item.name.toLowerCase() === norm || (item.aliases && item.aliases.includes(norm))) {
        return {
          url: item.url,
          isFallback: false,
          resolvedName: item.name,
          layer: 'USER_ALIAS'
        };
      }
    }

    // LAPIS 2: Built-in Website Registry (data/websites.json)
    const builtin = await this.loadBuiltinRegistry();
    for (const key in builtin) {
      const site = builtin[key];
      if (key.toLowerCase() === norm || site.name.toLowerCase() === norm || (site.aliases && site.aliases.includes(norm))) {
        return {
          url: site.url,
          isFallback: false,
          resolvedName: site.name,
          layer: 'BUILTIN_REGISTRY'
        };
      }
    }

    // LAPIS 3: Exact URL (dimulai dengan http:// atau https://)
    if (norm.startsWith('http://') || norm.startsWith('https://')) {
      return {
        url: norm,
        isFallback: false,
        resolvedName: norm,
        layer: 'EXACT_URL'
      };
    }

    // LAPIS 4: Verified Known Domain (misal: "example.org", "localhost:5173", "my-app.dev")
    // Memastikan mengandung TLD tanpa spasi
    const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{0,61}[a-z0-9](?::\d+)?(?:\/.*)?$/i;
    const localhostRegex = /^localhost(?::\d+)?(?:\/.*)?$/i;

    if (!norm.includes(' ') && (domainRegex.test(norm) || localhostRegex.test(norm))) {
      return {
        url: norm.startsWith('http') ? norm : `https://${norm}`,
        isFallback: false,
        resolvedName: norm,
        layer: 'VERIFIED_DOMAIN'
      };
    }

    // LAPIS 5: Search Engine Fallback (JANGAN menebak domain seperti gemini.com!)
    return this.getSearchFallback(targetTarget);
  }

  /**
   * Helper untuk membuat URL pencarian fallback
   * @param {string} query 
   */
  getSearchFallback(query) {
    const searchEngine = 'https://www.google.com/search?q={query}';
    const finalUrl = searchEngine.replace('{query}', encodeURIComponent(query));
    return {
      url: finalUrl,
      isFallback: true,
      resolvedName: `Google Search: "${query}"`,
      layer: 'SEARCH_FALLBACK'
    };
  }
}

export const resolver = new DestinationResolver();
