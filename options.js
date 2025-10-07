// Voice Browser Controller - Options Script

class VoiceBrowserOptions {
  constructor() {
    this.synthesis = window.speechSynthesis;
    this.settings = {};

    this.init();
  }

  async init() {
    await this.loadSettings();
    this.setupEventListeners();
    this.updateUI();
  }

  async loadSettings() {
    try {
      const result = await chrome.storage.sync.get([
        'voiceSettings',
        'apiKey',
        'alwaysListening',
        'voiceFeedback'
      ]);

      this.settings = {
        voiceSettings: {
          rate: 1.0,
          pitch: 1.0,
          volume: 1.0,
          voice: '',
          language: 'en-US'
        },
        apiKey: '',
        alwaysListening: false,
        voiceFeedback: true,
        ...result
      };
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  setupEventListeners() {
    // Save settings button
    document.getElementById('saveSettings').addEventListener('click', () => {
      this.saveSettings();
    });

    // Test voice button
    document.getElementById('testVoice').addEventListener('click', () => {
      this.testVoice();
    });

    // Range input updates
    document.getElementById('speechRate').addEventListener('input', (e) => {
      document.getElementById('speechRateValue').textContent = e.target.value;
    });

    document.getElementById('speechVolume').addEventListener('input', (e) => {
      document.getElementById('speechVolumeValue').textContent = e.target.value;
    });
  }

  updateUI() {
    // API key
    document.getElementById('apiKey').value = this.settings.apiKey || '';

    // Voice settings
    document.getElementById('speechRate').value = this.settings.voiceSettings.rate;
    document.getElementById('speechRateValue').textContent = this.settings.voiceSettings.rate;

    document.getElementById('speechVolume').value = this.settings.voiceSettings.volume;
    document.getElementById('speechVolumeValue').textContent = this.settings.voiceSettings.volume;

    // Behavior settings
    document.getElementById('alwaysListening').checked = this.settings.alwaysListening;
    document.getElementById('voiceFeedback').checked = this.settings.voiceFeedback;
  }

  async saveSettings() {
    try {
      const formSettings = {
        voiceSettings: {
          rate: parseFloat(document.getElementById('speechRate').value),
          pitch: 1.0,
          volume: parseFloat(document.getElementById('speechVolume').value),
          voice: '',
          language: 'en-US'
        },
        apiKey: document.getElementById('apiKey').value.trim(),
        alwaysListening: document.getElementById('alwaysListening').checked,
        voiceFeedback: document.getElementById('voiceFeedback').checked
      };

      await chrome.storage.sync.set(formSettings);
      this.settings = { ...this.settings, ...formSettings };

      alert('Settings saved successfully!');

      if (formSettings.voiceFeedback) {
        this.speak('Settings saved successfully!');
      }
    } catch (error) {
      console.error('Failed to save settings:', error);
      alert('Failed to save settings');
    }
  }

  testVoice() {
    const testText = 'This is a test of your voice settings. If you can hear this, your voice configuration is working correctly.';
    this.speak(testText);
  }

  speak(text) {
    if (!this.synthesis) return;

    this.synthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = parseFloat(document.getElementById('speechRate').value);
    utterance.volume = parseFloat(document.getElementById('speechVolume').value);

    this.synthesis.speak(utterance);
  }
}

// Initialize options page when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new VoiceBrowserOptions();
});