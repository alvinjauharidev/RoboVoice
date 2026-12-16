/**
 * Voice Browser - Speech-to-Text & Voice Controller
 * Mengelola Web Speech API dengan Push-to-Talk via Content Script Bridge
 * untuk menghindari error 'network' pada chrome-extension:// scheme origin.
 */

export const VoiceState = {
  IDLE: 'idle',
  LISTENING: 'listening',
  PROCESSING: 'processing',
  EXECUTING: 'executing',
  SUCCESS: 'success',
  ERROR: 'error'
};

export class VoiceRecognizer {
  constructor(options = {}) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.isSupported = !!SpeechRecognition || typeof chrome !== 'undefined';
    this.localRecognition = SpeechRecognition ? new SpeechRecognition() : null;
    
    this.state = VoiceState.IDLE;
    this.isStarting = false;
    this.lang = options.lang || 'id-ID';

    this.onStateChangeCallback = null;
    this.onTranscriptCallback = null;
    this.onErrorCallback = null;

    this.initRuntimeListeners();
  }

  initRuntimeListeners() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((message) => {
        if (message.type === 'VOICE_STATE') {
          this.isStarting = false;
          this.setState(message.state === 'listening' ? VoiceState.LISTENING : VoiceState.IDLE);
        } else if (message.type === 'VOICE_TRANSCRIPT') {
          if (this.onTranscriptCallback) {
            this.onTranscriptCallback({
              final: message.final,
              interim: message.interim,
              isFinal: message.isFinal
            });
          }
          if (message.isFinal && message.final) {
            this.setState(VoiceState.PROCESSING);
          }
        } else if (message.type === 'VOICE_ERROR') {
          this.isStarting = false;
          if (message.error === 'network') {
            console.warn('[STT] Local SpeechRecognition network error. Falling back...');
          }
          this.setState(VoiceState.ERROR);
          if (this.onErrorCallback) {
            this.onErrorCallback(message.error);
          }
        }
      });
    }
  }

  setState(newState) {
    this.state = newState;
    if (this.onStateChangeCallback) {
      this.onStateChangeCallback(this.state);
    }
  }

  setLanguage(lang) {
    this.lang = lang;
    if (this.localRecognition) {
      this.localRecognition.lang = lang;
    }
  }

  async start() {
    if (this.isStarting || this.state === VoiceState.LISTENING) {
      return;
    }

    this.isStarting = true;

    // Cek apakah ada tab aktif yang bisa dijangkau Content Script
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      try {
        const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        const activeTab = tabs && tabs[0] ? tabs[0] : null;
        if (activeTab && activeTab.id && activeTab.url && !activeTab.url.startsWith('chrome://') && !activeTab.url.startsWith('chrome-extension://')) {
          
          // Kirim pesan ke content script tab aktif
          chrome.tabs.sendMessage(activeTab.id, {
            type: 'START_VOICE_RECOGNITION',
            lang: this.lang
          }, (response) => {
            if (chrome.runtime.lastError) {
              // Jika content script belum terinjeksi (misal tab lama), injeksi secara dinamis
              if (chrome.scripting) {
                chrome.scripting.executeScript({
                  target: { tabId: activeTab.id },
                  files: ['src/content/content.js']
                }).then(() => {
                  setTimeout(() => {
                    chrome.tabs.sendMessage(activeTab.id, {
                      type: 'START_VOICE_RECOGNITION',
                      lang: this.lang
                    });
                  }, 150);
                }).catch(() => {
                  this.startLocalFallback();
                });
              } else {
                this.startLocalFallback();
              }
            }
          });
          return;
        }
      } catch (err) {
        console.warn('Error querying active tab for Content STT:', err);
      }
    }

    // Fallback ke local STT jika di halaman chrome:// atau standalone
    this.startLocalFallback();
  }

  startLocalFallback() {
    if (!this.localRecognition) {
      this.isStarting = false;
      this.setState(VoiceState.ERROR);
      if (this.onErrorCallback) {
        this.onErrorCallback('Web Speech API tidak didukung di browser ini.');
      }
      return;
    }

    this.localRecognition.continuous = false;
    this.localRecognition.interimResults = true;
    this.localRecognition.lang = this.lang;

    this.localRecognition.onstart = () => {
      this.isStarting = false;
      this.setState(VoiceState.LISTENING);
    };

    this.localRecognition.onresult = (event) => {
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

      if (this.onTranscriptCallback) {
        this.onTranscriptCallback({
          final: finalTranscript.trim(),
          interim: interimTranscript.trim(),
          isFinal: finalTranscript.length > 0
        });
      }

      if (finalTranscript.length > 0) {
        this.setState(VoiceState.PROCESSING);
      }
    };

    this.localRecognition.onerror = (event) => {
      this.isStarting = false;
      this.setState(VoiceState.ERROR);
      if (this.onErrorCallback) {
        this.onErrorCallback(event.error);
      }
    };

    this.localRecognition.onend = () => {
      this.isStarting = false;
      if (this.state === VoiceState.LISTENING) {
        this.setState(VoiceState.IDLE);
      }
    };

    try {
      this.localRecognition.start();
    } catch (e) {
      this.isStarting = false;
      if (e.name === 'InvalidStateError') {
        // Recognition is already starting or running, ignore safely
        return;
      }
      
      const errReason = e.name === 'NotAllowedError' ? 'not-allowed' : 'network';
      this.setState(VoiceState.ERROR);
      if (this.onErrorCallback) {
        this.onErrorCallback(errReason);
      }
    }
  }

  async stop() {
    this.isStarting = false;
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      try {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab && activeTab.id) {
          chrome.tabs.sendMessage(activeTab.id, { type: 'STOP_VOICE_RECOGNITION' }, () => {
            if (chrome.runtime.lastError) {}
          });
        }
      } catch (e) {}
    }

    if (this.localRecognition && (this.state === VoiceState.LISTENING || this.isStarting)) {
      try {
        this.localRecognition.stop();
      } catch (e) {}
    }

    this.setState(VoiceState.IDLE);
  }

  onStateChange(fn) {
    this.onStateChangeCallback = fn;
  }

  onTranscript(fn) {
    this.onTranscriptCallback = fn;
  }

  onError(fn) {
    this.onErrorCallback = fn;
  }
}
