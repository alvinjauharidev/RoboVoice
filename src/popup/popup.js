/**
 * Voice Browser - Popup Controller
 * Mengintegrasikan Push-to-Talk Voice, Parser, Validator, Resolver, Executor, & Storage Managers.
 */

import { VoiceRecognizer, VoiceState } from '../voice/stt.js';
import { parser } from '../ai/parser.js';
import { executor } from '../actions/executor.js';
import { store } from '../storage/store.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Elements
  const navBtns = document.querySelectorAll('.segment-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  const indicatorDot = document.getElementById('voice-indicator');
  const detachBtn = document.getElementById('detach-btn');

  // Voice Tab Elements
  const micBtn = document.getElementById('mic-btn');
  const micOrb = document.getElementById('mic-orb');
  const statusLabel = document.getElementById('status-label');
  const statusText = document.getElementById('status-text');
  const transcriptDisplay = document.getElementById('transcript-display');
  const transcriptText = document.getElementById('transcript-text');
  const textForm = document.getElementById('text-form');
  const textInput = document.getElementById('text-input');
  const recentList = document.getElementById('recent-list');
  const clearRecentBtn = document.getElementById('clear-recent-btn');

  // Handle Detach to Standalone Window
  if (detachBtn) {
    detachBtn.addEventListener('click', () => {
      const popupUrl = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL
        ? chrome.runtime.getURL('src/popup/popup.html')
        : 'popup.html';

      if (typeof chrome !== 'undefined' && chrome.windows) {
        chrome.windows.create({
          url: popupUrl,
          type: 'popup',
          width: 370,
          height: 560
        });
      } else {
        window.open(popupUrl, '_blank', 'width=370,height=560');
      }
    });
  }

  // Aliases Elements
  const addAliasForm = document.getElementById('add-alias-form');
  const aliasName = document.getElementById('alias-name');
  const aliasUrl = document.getElementById('alias-url');
  const aliasKeywords = document.getElementById('alias-keywords');
  const aliasesList = document.getElementById('aliases-list');

  // Custom Commands Elements
  const addCmdForm = document.getElementById('add-cmd-form');
  const cmdName = document.getElementById('cmd-name');
  const cmdTrigger = document.getElementById('cmd-trigger');
  const cmdMode = document.getElementById('cmd-mode');
  const cmdTargets = document.getElementById('cmd-targets');
  const commandsList = document.getElementById('commands-list');

  // Settings Elements
  const settingLang = document.getElementById('setting-lang');
  const resetAllBtn = document.getElementById('reset-all-btn');

  // 1. Inisialisasi Settings
  const settings = await store.getSettings();
  settingLang.value = settings.lang || 'id-ID';

  // 2. Inisialisasi Voice Recognizer
  const voice = new VoiceRecognizer({ lang: settings.lang });

  // Update UI State Visual
  const updateStateUI = (state, message = '') => {
    indicatorDot.className = `indicator-orb ${state}`;
    micOrb.className = `mic-orb ${state}`;

    switch (state) {
      case VoiceState.IDLE:
        statusLabel.textContent = 'READY';
        if (!message) statusText.textContent = 'Hold or click to speak...';
        break;

      case VoiceState.LISTENING:
        statusLabel.textContent = 'LISTENING...';
        statusText.textContent = 'Mendengarkan suara Anda...';
        transcriptDisplay.classList.remove('hidden');
        transcriptText.textContent = '...';
        break;

      case VoiceState.PROCESSING:
        statusLabel.textContent = 'PROCESSING...';
        statusText.textContent = 'Memahami perintah...';
        break;

      case VoiceState.EXECUTING:
        statusLabel.textContent = 'EXECUTING...';
        statusText.textContent = message || 'Menjalankan browser action...';
        break;

      case VoiceState.SUCCESS:
        statusLabel.textContent = 'SUCCESS';
        statusText.textContent = `✓ ${message || 'Berhasil'}`;
        break;

      case VoiceState.ERROR:
        statusLabel.textContent = 'ERROR';
        statusText.textContent = `⚠️ ${message || 'Gagal'}`;
        break;
    }
  };

  voice.onStateChange((state) => {
    updateStateUI(state);
  });

  voice.onTranscript(({ interim, final, isFinal }) => {
    const text = final || interim;
    if (text) {
      transcriptDisplay.classList.remove('hidden');
      transcriptText.textContent = text;
    }

    if (isFinal && final) {
      processCommand(final);
    }
  });

  // Permission Banner Elements
  const permBanner = document.getElementById('perm-banner');
  const openPermBtn = document.getElementById('open-perm-btn');

  // Check microphone permission on start
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'microphone' }).then((perm) => {
      if (perm.state === 'granted') {
        permBanner.classList.add('hidden');
      } else {
        permBanner.classList.remove('hidden');
      }
      perm.onchange = () => {
        if (perm.state === 'granted') permBanner.classList.add('hidden');
      };
    }).catch(() => {});
  }

  openPermBtn.addEventListener('click', () => {
    const permUrl = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL
      ? chrome.runtime.getURL('src/permissions/permission.html')
      : '../permissions/permission.html';

    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.create({ url: permUrl });
    } else {
      window.open(permUrl, '_blank');
    }
  });

  voice.onError((err) => {
    if (err === 'not-allowed' || err === 'service-not-allowed') {
      permBanner.classList.remove('hidden');
      updateStateUI(VoiceState.ERROR, 'Izin mikrofon belum aktif. Klik tombol di bawah.');
    } else if (err === 'network') {
      updateStateUI(VoiceState.ERROR, 'Gunakan di tab web (misal Google/YouTube) untuk perintah suara.');
    } else if (err === 'no-speech') {
      updateStateUI(VoiceState.ERROR, 'Tidak ada suara terdeteksi.');
    } else {
      updateStateUI(VoiceState.ERROR, typeof err === 'string' ? err : 'Tidak dapat mengenali suara.');
    }
  });

  // 3. Push-to-Talk Event Handlers
  let isHoldActive = false;
  let wasHoldHandled = false;

  const startListening = () => {
    if (voice.state !== VoiceState.LISTENING && !voice.isStarting) {
      isHoldActive = true;
      voice.start();
    }
  };

  const stopListening = () => {
    if (isHoldActive) {
      isHoldActive = false;
      wasHoldHandled = true;
      setTimeout(() => { wasHoldHandled = false; }, 300);
      voice.stop();
    }
  };

  // Mouse Down / Up Push-to-Talk
  micBtn.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return; // hanya klik kiri
    startListening();
  });

  window.addEventListener('mouseup', () => {
    if (isHoldActive) {
      stopListening();
    }
  });

  // Touch support
  micBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    startListening();
  });

  window.addEventListener('touchend', () => {
    if (isHoldActive) {
      stopListening();
    }
  });

  // Click toggle fallback (untuk sekali klik biasa)
  micBtn.addEventListener('click', (e) => {
    if (wasHoldHandled) return;

    if (voice.state === VoiceState.LISTENING) {
      voice.stop();
    } else {
      startListening();
    }
  });

  // 4. Tab Navigation Switcher
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');

      navBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(tc => tc.classList.remove('active'));

      btn.classList.add('active');
      document.getElementById(targetTab).classList.add('active');

      if (targetTab === 'tab-aliases') renderAliases();
      if (targetTab === 'tab-commands') renderCustomCommands();
    });
  });

  // 5. Eksekusi Perintah Utama
  async function processCommand(rawText) {
    if (!rawText || !rawText.trim()) return;

    updateStateUI(VoiceState.PROCESSING);
    textInput.value = rawText;

    try {
      // Step A: AI Intent Parsing (Mendukung Custom Commands Macros)
      const parsedPayload = await parser.parseAsync(rawText);

      if (!parsedPayload.actions || parsedPayload.actions.length === 0) {
        updateStateUI(VoiceState.ERROR, 'Perintah tidak dikenali.');
        await store.addHistory({ transcript: rawText, actions: [], status: 'error' });
        await renderRecent();
        return;
      }

      // Step B: Whitelist Validation & Execution via Chrome APIs
      updateStateUI(VoiceState.EXECUTING, 'Jalankan browser action...');
      const result = await executor.execute(parsedPayload);

      if (result.success) {
        updateStateUI(VoiceState.SUCCESS, result.message);
        await store.addHistory({
          transcript: rawText,
          actions: parsedPayload.actions,
          status: 'success'
        });
      } else {
        updateStateUI(VoiceState.ERROR, result.message);
        await store.addHistory({
          transcript: rawText,
          actions: parsedPayload.actions,
          status: 'error'
        });
      }

      await renderRecent();

    } catch (err) {
      console.error('Error executing command:', err);
      updateStateUI(VoiceState.ERROR, 'Terjadi kesalahan sistem.');
    }
  }

  // Text Form Submit
  textForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = textInput.value.trim();
    if (val) processCommand(val);
  });

  // 6. Render & Manage Recent Commands
  async function renderRecent() {
    const history = await store.getHistory();
    if (!history || history.length === 0) {
      recentList.innerHTML = '<li class="empty-msg">Belum ada perintah terakhir.</li>';
      return;
    }

    recentList.innerHTML = history.slice(0, 10).map(item => `
      <li class="recent-item" data-cmd="${item.transcript}">
        <span class="recent-cmd">"${item.transcript}"</span>
        <span class="recent-time">${item.timestamp}</span>
      </li>
    `).join('');

    recentList.querySelectorAll('.recent-item').forEach(el => {
      el.addEventListener('click', () => {
        const cmd = el.getAttribute('data-cmd');
        if (cmd) processCommand(cmd);
      });
    });
  }

  clearRecentBtn.addEventListener('click', async () => {
    await store.clearHistory();
    await renderRecent();
    statusText.textContent = 'Recent commands dibersihkan.';
  });

  // Initial Render Recent
  await renderRecent();

  // 7. Manage User Custom Aliases (Dengan Fitur Edit & Layout Rapi)
  const aliasFormTitle = document.getElementById('alias-form-title');
  const aliasSubmitBtn = document.getElementById('alias-submit-btn');
  const aliasCancelBtn = document.getElementById('alias-cancel-btn');
  let editingAliasName = null;

  function resetAliasForm() {
    editingAliasName = null;
    aliasName.value = '';
    aliasUrl.value = '';
    aliasKeywords.value = '';
    if (aliasFormTitle) aliasFormTitle.textContent = 'Tambah Alias Baru';
    if (aliasSubmitBtn) aliasSubmitBtn.textContent = '+ Tambah Alias';
    if (aliasCancelBtn) aliasCancelBtn.classList.add('hidden');
  }

  if (aliasCancelBtn) {
    aliasCancelBtn.addEventListener('click', resetAliasForm);
  }

  async function renderAliases() {
    const list = await store.getAliases();
    if (!list || list.length === 0) {
      aliasesList.innerHTML = '<li class="empty-msg">Belum ada user alias kustom.</li>';
      return;
    }

    aliasesList.innerHTML = list.map(item => `
      <li class="list-item">
        <div>
          <div class="item-title">${item.name}</div>
          <div class="item-sub">${item.url} ${item.aliases && item.aliases.length > 1 ? `• (${item.aliases.join(', ')})` : ''}</div>
        </div>
        <div class="item-actions">
          <span class="item-edit-btn" data-edit-alias="${item.name}">Edit ✎</span>
          <span class="item-delete" data-alias="${item.name}">✕</span>
        </div>
      </li>
    `).join('');

    aliasesList.querySelectorAll('.item-delete').forEach(delBtn => {
      delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const aName = delBtn.getAttribute('data-alias');
        await store.removeAlias(aName);
        if (editingAliasName === aName) resetAliasForm();
        await renderAliases();
      });
    });

    aliasesList.querySelectorAll('.item-edit-btn').forEach(editBtn => {
      editBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const aName = editBtn.getAttribute('data-edit-alias');
        const listAll = await store.getAliases();
        const target = listAll.find(item => item.name === aName);
        if (target) {
          editingAliasName = target.name;
          aliasName.value = target.name;
          aliasUrl.value = target.url;
          aliasKeywords.value = (target.aliases || []).filter(k => k !== target.name.toLowerCase()).join(', ');
          if (aliasFormTitle) aliasFormTitle.textContent = `Edit Alias: ${target.name}`;
          if (aliasSubmitBtn) aliasSubmitBtn.textContent = 'Simpan Perubahan';
          if (aliasCancelBtn) aliasCancelBtn.classList.remove('hidden');
          aliasName.focus();
        }
      });
    });
  }

  addAliasForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = aliasName.value.trim();
    const url = aliasUrl.value.trim();
    const kw = aliasKeywords.value.split(',').map(s => s.trim()).filter(Boolean);

    if (name && url) {
      await store.addOrUpdateAlias({ name, url, aliases: [name, ...kw] }, editingAliasName);
      resetAliasForm();
      await renderAliases();
    }
  });

  // 8. Manage Custom Commands (Macros dengan Fitur Edit)
  const cmdFormTitle = document.getElementById('cmd-form-title');
  const cmdSubmitBtn = document.getElementById('cmd-submit-btn');
  const cmdCancelBtn = document.getElementById('cmd-cancel-btn');
  let editingCmdTrigger = null;

  function resetCmdForm() {
    editingCmdTrigger = null;
    cmdName.value = '';
    cmdTrigger.value = '';
    cmdTargets.value = '';
    cmdMode.value = 'new_window';
    if (cmdFormTitle) cmdFormTitle.textContent = 'Tambah Custom Command';
    if (cmdSubmitBtn) cmdSubmitBtn.textContent = '+ Tambah Command';
    if (cmdCancelBtn) cmdCancelBtn.classList.add('hidden');
  }

  if (cmdCancelBtn) {
    cmdCancelBtn.addEventListener('click', resetCmdForm);
  }

  async function renderCustomCommands() {
    const list = await store.getCustomCommands();
    if (!list || list.length === 0) {
      commandsList.innerHTML = '<li class="empty-msg">Belum ada custom command.</li>';
      return;
    }

    commandsList.innerHTML = list.map(item => `
      <li class="list-item">
        <div>
          <div class="item-title">"${item.name}" (Trigger: ${item.trigger})</div>
          <div class="item-sub">${item.actions ? item.actions.length : 0} aksi • ${item.mode === 'new_window' ? 'Window Baru' : 'Tab Baru'}</div>
        </div>
        <div class="item-actions">
          <span class="item-edit-btn" data-edit-trigger="${item.trigger}">Edit ✎</span>
          <span class="item-delete" data-trigger="${item.trigger}">✕</span>
        </div>
      </li>
    `).join('');

    commandsList.querySelectorAll('.item-delete').forEach(delBtn => {
      delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const trig = delBtn.getAttribute('data-trigger');
        await store.removeCustomCommand(trig);
        if (editingCmdTrigger === trig) resetCmdForm();
        await renderCustomCommands();
      });
    });

    commandsList.querySelectorAll('.item-edit-btn').forEach(editBtn => {
      editBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const trig = editBtn.getAttribute('data-edit-trigger');
        const listAll = await store.getCustomCommands();
        const target = listAll.find(item => item.trigger === trig);
        if (target) {
          editingCmdTrigger = target.trigger;
          cmdName.value = target.name;
          cmdTrigger.value = target.trigger;
          cmdMode.value = target.mode || 'new_window';
          cmdTargets.value = (target.actions || []).map(a => a.target).join('\n');
          if (cmdFormTitle) cmdFormTitle.textContent = `Edit Macro: ${target.name}`;
          if (cmdSubmitBtn) cmdSubmitBtn.textContent = 'Simpan Perubahan';
          if (cmdCancelBtn) cmdCancelBtn.classList.remove('hidden');
          cmdName.focus();
        }
      });
    });
  }

  addCmdForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = cmdName.value.trim();
    const trigger = cmdTrigger.value.trim();
    const mode = cmdMode.value;
    const targets = cmdTargets.value.split('\n').map(s => s.trim()).filter(Boolean);

    if (name && trigger && targets.length > 0) {
      const actions = targets.map(t => ({ action: 'open_website', target: t }));
      await store.addOrUpdateCustomCommand({ name, trigger, mode, actions }, editingCmdTrigger);
      resetCmdForm();
      await renderCustomCommands();
    }
  });

  // 9. Settings Handlers
  settingLang.addEventListener('change', async (e) => {
    const lang = e.target.value;
    voice.setLanguage(lang);
    await store.saveSettings({ lang });
  });

  resetAllBtn.addEventListener('click', async () => {
    if (confirm('Apakah Anda yakin ingin menghapus semua history & reset settings?')) {
      await store.set('command_history', []);
      await store.set('user_aliases', []);
      await store.set('custom_commands', null);
      await renderRecent();
      alert('Data berhasil direset.');
    }
  });
});
