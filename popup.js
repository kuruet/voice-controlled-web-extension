// Voice Browser Controller - Popup Script

class VoiceBrowserPopup {
  constructor() {
    this.recognition = null;
    this.synthesis = window.speechSynthesis;
    this.isListening = false;
    this.settings = {};
    this.commandHistory = [];

    this.init();
  }

  async init() {
    await this.loadSettings();
    this.checkBrowserSupport();
    this.setupEventListeners();
    this.setupSpeechRecognition();
    this.updateUI();
    this.loadCommandHistory();
  }

  async loadSettings() {
    try {
      const result = await chrome.runtime.sendMessage({
        action: 'getSettings',
        keys: ['voiceSettings', 'apiKey', 'alwaysListening']
      });

      if (result.success) {
        this.settings = result.settings;
        this.updateApiStatus();
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  checkBrowserSupport() {
    const hasWebSpeech = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
    const hasSynthesis = 'speechSynthesis' in window;

    if (!hasWebSpeech || !hasSynthesis) {
      document.getElementById('browserWarning').style.display = 'block';
      document.getElementById('micButton').disabled = true;
    }
  }

  setupEventListeners() {
    // Microphone button
    document.getElementById('micButton').addEventListener('click', () => {
      this.toggleListening();
    });

    // Settings button
    document.getElementById('settingsBtn').addEventListener('click', () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
    });

    // Quick command buttons
    document.querySelectorAll('.quick-command-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const command = btn.getAttribute('data-command');
        this.processVoiceCommand(command);
      });
    });

    // History button
    document.getElementById('historyBtn').addEventListener('click', () => {
      this.showHistoryModal();
    });

    // Help button
    document.getElementById('helpBtn').addEventListener('click', () => {
      this.showHelpModal();
    });

    // Modal close buttons
    document.getElementById('modalClose').addEventListener('click', () => {
      this.hideModal('historyModal');
    });

    document.getElementById('helpModalClose').addEventListener('click', () => {
      this.hideModal('helpModal');
    });

    document.getElementById('warningClose').addEventListener('click', () => {
      document.getElementById('browserWarning').style.display = 'none';
    });

    // Clear history button
    document.getElementById('clearHistoryBtn').addEventListener('click', () => {
      this.clearHistory();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Space' && e.ctrlKey) {
        e.preventDefault();
        this.toggleListening();
      }
    });
  }

  setupSpeechRecognition() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognition = new SpeechRecognition();

    this.recognition.continuous = false;
    this.recognition.interimResults = true;
    this.recognition.lang = this.settings.voiceSettings?.language || 'en-US';

    this.recognition.onstart = () => {
      this.updateListeningState(true);
      this.updateStatusIndicator('listening');
      this.setInputContent('Listening...', 'listening');
    };

    this.recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      const displayText = finalTranscript || interimTranscript;
      this.setInputContent(displayText, finalTranscript ? 'final' : 'interim');

      if (finalTranscript) {
        this.processVoiceCommand(finalTranscript.trim());
      }
    };

    this.recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      this.updateListeningState(false);
      this.updateStatusIndicator('error');
      this.setInputContent(`Error: ${event.error}`, 'error');
      this.speak(`Sorry, there was an error: ${event.error}`);
    };

    this.recognition.onend = () => {
      this.updateListeningState(false);
      this.updateStatusIndicator('ready');
    };
  }

  toggleListening() {
    if (this.isListening) {
      this.stopListening();
    } else {
      this.startListening();
    }
  }

  startListening() {
    if (!this.recognition) {
      this.speak('Speech recognition is not available');
      return;
    }

    try {
      this.recognition.start();
    } catch (error) {
      console.error('Failed to start recognition:', error);
      this.speak('Failed to start listening');
    }
  }

  stopListening() {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
    }
  }

  async processVoiceCommand(command) {
    if (!command || command.trim().length === 0) return;

    this.setInputContent(command, 'processing');
    this.showCommandResult('Processing...', 'processing');

    try {
      // Get current tab context
      const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });

      const response = await chrome.runtime.sendMessage({
        action: 'processVoiceCommand',
        command: command,
        context: {
          currentUrl: currentTab?.url,
          currentTitle: currentTab?.title
        }
      });

      if (response.success) {
        // Execute the action
        const actionResponse = await chrome.runtime.sendMessage({
          action: 'executeAction',
          actionType: response.result.action,
          params: response.result.params
        });

        if (actionResponse.success) {
          const feedback = response.result.feedback || actionResponse.result;
          this.showCommandResult(feedback, 'success');
          this.speak(feedback);

          // Save to history
          await this.saveToHistory(command, feedback);
        } else {
          this.showCommandResult(actionResponse.error, 'error');
          this.speak(`Error: ${actionResponse.error}`);
        }
      } else {
        const errorMsg = response.error || 'Command not recognized';
        this.showCommandResult(errorMsg, 'error');
        this.speak(errorMsg);
      }
    } catch (error) {
      console.error('Command processing error:', error);
      const errorMsg = 'Failed to process command';
      this.showCommandResult(errorMsg, 'error');
      this.speak(errorMsg);
    }
  }

  speak(text) {
    if (!this.synthesis) return;

    // Cancel any ongoing speech
    this.synthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    // Apply voice settings
    if (this.settings.voiceSettings) {
      utterance.rate = this.settings.voiceSettings.rate || 1.0;
      utterance.pitch = this.settings.voiceSettings.pitch || 1.0;
      utterance.volume = this.settings.voiceSettings.volume || 1.0;
    }

    // Set voice if specified
    const voices = this.synthesis.getVoices();
    if (voices.length > 0 && this.settings.voiceSettings?.voice) {
      const selectedVoice = voices.find(voice => 
        voice.name === this.settings.voiceSettings.voice
      );
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
    }

    this.synthesis.speak(utterance);
  }

  updateListeningState(isListening) {
    this.isListening = isListening;
    const micButton = document.getElementById('micButton');
    const micText = document.getElementById('micText');
    const voiceStatus = document.getElementById('voiceStatus');

    if (isListening) {
      micButton.classList.add('listening');
      micText.textContent = 'Listening...';
      voiceStatus.textContent = 'Listening for commands';
      voiceStatus.className = 'voice-status listening';
    } else {
      micButton.classList.remove('listening');
      micText.textContent = 'Start Listening';
      voiceStatus.textContent = 'Ready';
      voiceStatus.className = 'voice-status ready';
    }
  }

  updateStatusIndicator(status) {
    const indicator = document.getElementById('statusIndicator');
    indicator.className = `status-indicator ${status}`;
  }

  setInputContent(text, type = 'normal') {
    const inputContent = document.getElementById('inputContent');
    inputContent.innerHTML = `<p class="input-text ${type}">${text}</p>`;
  }

  showCommandResult(text, type = 'normal') {
    const resultElement = document.getElementById('commandResult');
    const resultContent = document.getElementById('resultContent');

    resultContent.innerHTML = `<p class="result-text ${type}">${text}</p>`;
    resultElement.style.display = 'block';

    // Auto-hide after 5 seconds for success messages
    if (type === 'success') {
      setTimeout(() => {
        resultElement.style.display = 'none';
      }, 5000);
    }
  }

  async saveToHistory(command, result) {
    try {
      await chrome.runtime.sendMessage({
        action: 'saveToHistory',
        command: command,
        result: result
      });
      this.loadCommandHistory();
    } catch (error) {
      console.error('Failed to save to history:', error);
    }
  }

  async loadCommandHistory() {
    try {
      const result = await chrome.runtime.sendMessage({
        action: 'getSettings',
        keys: ['commandHistory']
      });

      if (result.success && result.settings.commandHistory) {
        this.commandHistory = result.settings.commandHistory;
      }
    } catch (error) {
      console.error('Failed to load command history:', error);
    }
  }

  showHistoryModal() {
    const modal = document.getElementById('historyModal');
    const historyList = document.getElementById('historyList');

    if (this.commandHistory.length === 0) {
      historyList.innerHTML = '<p class="empty-message">No commands yet. Start speaking to see your history!</p>';
    } else {
      historyList.innerHTML = this.commandHistory.map(entry => `
        <div class="history-item">
          <div class="history-command">${entry.command}</div>
          <div class="history-result">${entry.result}</div>
          <div class="history-time">${new Date(entry.timestamp).toLocaleString()}</div>
        </div>
      `).join('');
    }

    modal.style.display = 'flex';
  }

  showHelpModal() {
    document.getElementById('helpModal').style.display = 'flex';
  }

  hideModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
  }

  async clearHistory() {
    try {
      await chrome.runtime.sendMessage({
        action: 'saveSettings',
        key: 'commandHistory',
        value: []
      });
      this.commandHistory = [];
      this.hideModal('historyModal');
      this.speak('Command history cleared');
    } catch (error) {
      console.error('Failed to clear history:', error);
    }
  }

  updateApiStatus() {
    const apiStatus = document.getElementById('apiStatus');
    if (this.settings.apiKey) {
      apiStatus.textContent = '🟢 AI Ready';
      apiStatus.className = 'api-status connected';
    } else {
      apiStatus.textContent = '🔴 API Not Set';
      apiStatus.className = 'api-status disconnected';
    }
  }

  updateUI() {
    this.updateApiStatus();

    // Update language if needed
    if (this.recognition && this.settings.voiceSettings?.language) {
      this.recognition.lang = this.settings.voiceSettings.language;
    }
  }
}

// Initialize popup when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new VoiceBrowserPopup();
});

// Handle click outside modals to close them
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal')) {
    e.target.style.display = 'none';
  }
});