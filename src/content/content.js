/**
 * Voice Browser - Content Script Voice Bridge & In-Page Push-to-Talk HUD
 * 
 * 1. Menjalankan SpeechRecognition di konteks halaman web (https://...).
 * 2. Menangani pembatasan 'network' error pada Chromium Linux dengan otomatis mengaktifkan In-Page Quick Command HUD Palette.
 * 3. Mendukung shortcut keyboard (Hold 'Shift+A' atau 'Alt+Shift+V') di halaman web mana saja.
 */

let recognition = null;
let isListening = false;
let isKeyHold = false;
let hudElement = null;

// Safe wrapper untuk chrome.runtime.sendMessage guna mencegah 'Extension context invalidated'
function safeSendMessage(message, callback) {
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) {
      chrome.runtime.sendMessage(message, (response) => {
        const err = chrome.runtime.lastError;
        if (!err && callback) {
          callback(response);
        }
      });
    }
  } catch (e) {
    // Abaikan error saat konteks ekstensi di-reload
  }
}

// Ensure body exists before appending HUD UI
function ensureBodyReady(callback) {
  if (document.body) {
    callback();
  } else {
    document.addEventListener('DOMContentLoaded', callback, { once: true });
  }
}

// Create On-Screen HUD Overlay UI (Apple Liquid Glass Capsule - Bottom Position)
function createHUD() {
  if (hudElement) return hudElement;

  hudElement = document.createElement('div');
  hudElement.id = 'vb-hud-overlay';
  hudElement.style.cssText = `
    position: fixed;
    bottom: 28px;
    left: 50%;
    transform: translateX(-50%) translateY(20px);
    z-index: 2147483647;
    background: rgba(18, 18, 22, 0.84);
    backdrop-filter: blur(28px) saturate(200%);
    -webkit-backdrop-filter: blur(28px) saturate(200%);
    color: #f4f4f5;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 20px;
    padding: 8px 14px;
    font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', system-ui, sans-serif;
    font-size: 12px;
    line-height: 1.4;
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.15);
    display: flex;
    align-items: center;
    gap: 10px;
    opacity: 0;
    pointer-events: auto;
    transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease;
  `;

  const logoUrl = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) 
    ? chrome.runtime.getURL('assets/icons/icon48.png') 
    : '';

  hudElement.innerHTML = `
    ${logoUrl ? `<img src="${logoUrl}" style="width: 18px; height: 18px; border-radius: 4px; object-fit: contain; flex-shrink: 0; box-shadow: 0 0 8px rgba(59, 130, 246, 0.5);" alt="RV Logo" />` : `<div id="vb-hud-dot" style="width: 11px; height: 11px; border-radius: 50%; background-color: #3b82f6; box-shadow: 0 0 14px rgba(59, 130, 246, 0.9); flex-shrink: 0; transition: all 0.2s ease;"></div>`}
    <div style="flex: 1; display: flex; flex-direction: column; overflow: hidden;">
      <div id="vb-hud-status" style="font-size: 9px; font-weight: 700; text-transform: uppercase; color: #a1a1aa; letter-spacing: 0.8px;">LISTENING...</div>
      <div id="vb-hud-text" style="font-size: 12px; font-weight: 500; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 300px;">Mendengarkan suara Anda...</div>
      <input id="vb-hud-input" type="text" placeholder="Ketik perintah (e.g. buka gemini)..." style="display: none; background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.1); color: #fff; font-size: 11px; padding: 4px 8px; border-radius: 8px; outline: none; margin-top: 4px; width: 220px;" />
    </div>
    <span id="vb-hud-close" style="font-size: 11px; color: #71717a; cursor: pointer; padding: 2px 4px; transition: color 0.2s ease;">✕</span>
  `;

  ensureBodyReady(() => {
    if (!document.getElementById('vb-hud-overlay')) {
      document.body.appendChild(hudElement);
    }
  });

  const closeBtn = document.getElementById('vb-hud-close');
  closeBtn.addEventListener('mouseenter', () => { closeBtn.style.color = '#ef4444'; });
  closeBtn.addEventListener('mouseleave', () => { closeBtn.style.color = '#71717a'; });
  closeBtn.addEventListener('click', () => hideHUD(0));

  const inputEl = document.getElementById('vb-hud-input');
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const val = inputEl.value.trim();
      if (val) {
        executeCommandText(val);
      }
    }
  });

  return hudElement;
}

function showHUD(statusText = 'LISTENING...', mainText = 'Bicara sekarang...', isError = false) {
  const hud = createHUD();
  const dot = document.getElementById('vb-hud-dot');
  const statusEl = document.getElementById('vb-hud-status');
  const textEl = document.getElementById('vb-hud-text');

  statusEl.textContent = statusText;
  textEl.textContent = mainText;

  if (dot) {
    if (isError) {
      dot.style.backgroundColor = '#ef4444';
      dot.style.boxShadow = '0 0 14px rgba(239, 68, 68, 0.9)';
    } else if (statusText.includes('BERHASIL') || statusText.includes('✓')) {
      dot.style.backgroundColor = '#10b981';
      dot.style.boxShadow = '0 0 14px rgba(16, 185, 129, 0.9)';
    } else {
      dot.style.backgroundColor = '#3b82f6';
      dot.style.boxShadow = '0 0 14px rgba(59, 130, 246, 0.9)';
    }
  }

  hud.style.opacity = '1';
  hud.style.transform = 'translateX(-50%) translateY(0)';
}

function switchToInputHUD(msg = 'Ketik perintah:') {
  const hud = createHUD();
  const statusEl = document.getElementById('vb-hud-status');
  const textEl = document.getElementById('vb-hud-text');
  const inputEl = document.getElementById('vb-hud-input');

  statusEl.textContent = 'COMMAND PALETTE';
  textEl.textContent = msg;
  inputEl.style.display = 'block';
  inputEl.focus();

  hud.style.opacity = '1';
  hud.style.transform = 'translateX(-50%) translateY(0)';
}

function hideHUD(delay = 0) {
  if (!hudElement) return;
  setTimeout(() => {
    if (hudElement) {
      hudElement.style.opacity = '0';
      hudElement.style.transform = 'translateX(-50%) translateY(20px)';
      const inputEl = document.getElementById('vb-hud-input');
      if (inputEl) inputEl.style.display = 'none';
    }
  }, delay);
}

function executeCommandText(text) {
  // Normalisasi phonetic STT jika ada spasi pada "tik tok"
  const normalizedText = text.replace(/\btik\s+tok\b/gi, 'tiktok');
  showHUD('MEMPROSES...', `"${normalizedText}"`, false);
  safeSendMessage({
    type: 'EXECUTE_RAW_COMMAND',
    text: normalizedText
  }, (response) => {
    if (response && response.success) {
      showHUD('✓ BERHASIL', response.message || 'Perintah dieksekusi', false);
      hideHUD(1800);
    } else {
      showHUD('⚠️ GAGAL', response?.message || 'Perintah tidak dikenali', true);
      hideHUD(2200);
    }
  });
}

// Cek apakah elemen aktif adalah kolom input teks
function isEditingText() {
  const activeEl = document.activeElement;
  if (!activeEl) return false;
  const tag = activeEl.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || activeEl.isContentEditable;
}

// Keyboard In-Page Push-to-Talk & Quick Palette Shortcut Listener
// - Shift + A / Alt + Shift + V: Hold Voice Recognition
// - Shift + Q: Langsung buka Quick Command Palette HUD Input
window.addEventListener('keydown', (e) => {
  if (isEditingText()) return;

  // Shortcut Shift + Q untuk langsung membuka Command Palette HUD Input
  if (e.shiftKey && (e.key === 'Q' || e.key === 'q')) {
    e.preventDefault();
    switchToInputHUD('Ketik perintah (contoh: buka youtube tiktok instagram telegram):');
    return;
  }

  if ((e.shiftKey && (e.key === 'A' || e.key === 'a')) || (e.altKey && e.shiftKey && (e.key === 'V' || e.key === 'v'))) {
    if (!isKeyHold) {
      isKeyHold = true;
      e.preventDefault();
      startVoiceRecognition('id-ID', true);
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (isKeyHold && (e.key === 'A' || e.key === 'a' || e.key === 'V' || e.key === 'v' || e.key === 'Shift')) {
    isKeyHold = false;
    stopVoiceRecognition();
  }
});

// Runtime Message Listener dari Extension Popup
if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    try {
      if (message.type === 'START_VOICE_RECOGNITION') {
        startVoiceRecognition(message.lang || 'id-ID', false);
        sendResponse({ status: 'started' });
      } else if (message.type === 'STOP_VOICE_RECOGNITION') {
        stopVoiceRecognition();
        sendResponse({ status: 'stopped' });
      }
    } catch (e) {}
    return true;
  });
}

function startVoiceRecognition(lang = 'id-ID', showOverlay = false) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    switchToInputHUD('Web Speech API tidak tersedia.');
    safeSendMessage({ type: 'VOICE_ERROR', error: 'not_supported' });
    return;
  }

  if (isListening && recognition) {
    try { recognition.stop(); } catch (e) {}
  }

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = lang;

  recognition.onstart = () => {
    isListening = true;
    showHUD('LISTENING...', 'Mendengarkan suara Anda...', false);
    safeSendMessage({ type: 'VOICE_STATE', state: 'listening' });
  };

  recognition.onresult = (event) => {
    let interimTranscript = '';
    let finalTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; ++i) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += transcript;
      } else {
        interimTranscript += transcript;
      }
    }

    const currentText = finalTranscript || interimTranscript;
    showHUD('MENDENGARKAN...', `"${currentText}"`, false);

    // Kirim pesan live transcript ke popup
    safeSendMessage({
      type: 'VOICE_TRANSCRIPT',
      final: finalTranscript.trim(),
      interim: interimTranscript.trim(),
      isFinal: finalTranscript.length > 0
    });

    if (finalTranscript.trim().length > 0) {
      executeCommandText(finalTranscript.trim());
    }
  };

  recognition.onerror = (event) => {
    isListening = false;
    if (event.error === 'network') {
      // Chromium Linux tanpa Google Speech API Key: alihkan ke Command Palette HUD
      switchToInputHUD('Speech API Cloud dilarang oleh Chromium Linux. Ketik perintah:');
    } else if (event.error !== 'no-speech') {
      showHUD('⚠️ ERROR', `Gagal: ${event.error}`, true);
      hideHUD(2200);
    } else {
      hideHUD(500);
    }
    safeSendMessage({ type: 'VOICE_ERROR', error: event.error });
  };

  recognition.onend = () => {
    isListening = false;
    safeSendMessage({ type: 'VOICE_STATE', state: 'idle' });
  };

  try {
    recognition.start();
  } catch (err) {
    console.warn('[Content STT] Start failed:', err);
    switchToInputHUD('Gagal memulai voice API. Ketik perintah:');
    safeSendMessage({ type: 'VOICE_ERROR', error: 'start_failed' });
  }
}

function stopVoiceRecognition() {
  if (recognition && isListening) {
    try {
      recognition.stop();
    } catch (e) {}
    isListening = false;
  }
}
