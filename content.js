// Voice Browser Controller - Content Script

class VoiceBrowserContent {
  constructor() {
    this.isInitialized = false;
    this.voiceIndicator = null;
    this.init();
  }

  init() {
    if (this.isInitialized) return;

    this.setupMessageListener();
    this.createVoiceIndicator();
    this.isInitialized = true;
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      this.handleMessage(request, sender, sendResponse);
      return true; // Keep channel open for async responses
    });
  }

  async handleMessage(request, sender, sendResponse) {
    try {
      switch (request.action) {
        case 'scroll':
          const scrollResult = this.handleScroll(request.params);
          sendResponse({ success: true, result: scrollResult });
          break;

        case 'getPageInfo':
          const pageInfo = this.getPageInfo();
          sendResponse({ success: true, pageInfo });
          break;

        case 'showVoiceIndicator':
          this.showVoiceIndicator(request.text);
          sendResponse({ success: true });
          break;

        case 'hideVoiceIndicator':
          this.hideVoiceIndicator();
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Content script error:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  handleScroll(params) {
    const { direction, amount = 300, smooth = true } = params;

    const scrollOptions = {
      behavior: smooth ? 'smooth' : 'auto'
    };

    switch (direction) {
      case 'down':
        window.scrollBy({ top: amount, ...scrollOptions });
        break;
      case 'up':
        window.scrollBy({ top: -amount, ...scrollOptions });
        break;
      case 'top':
        window.scrollTo({ top: 0, ...scrollOptions });
        break;
      case 'bottom':
        window.scrollTo({ top: document.body.scrollHeight, ...scrollOptions });
        break;
      default:
        throw new Error(`Unknown scroll direction: ${direction}`);
    }

    return `Scrolled ${direction}`;
  }

  getPageInfo() {
    return {
      title: document.title,
      url: window.location.href,
      domain: window.location.hostname,
      hasVideo: document.querySelectorAll('video').length > 0,
      hasAudio: document.querySelectorAll('audio').length > 0,
      hasInputs: document.querySelectorAll('input, textarea, select').length > 0,
      scrollPosition: {
        x: window.pageXOffset,
        y: window.pageYOffset
      },
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      },
      contentHeight: document.body.scrollHeight
    };
  }

  createVoiceIndicator() {
    if (this.voiceIndicator) return;

    this.voiceIndicator = document.createElement('div');
    this.voiceIndicator.id = 'voice-browser-indicator';
    this.voiceIndicator.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 12px 20px;
      border-radius: 25px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      font-weight: 500;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
      z-index: 1000000;
      opacity: 0;
      transform: translateY(-20px);
      transition: all 0.3s ease;
      pointer-events: none;
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.2);
    `;

    document.body.appendChild(this.voiceIndicator);
  }

  showVoiceIndicator(text, isListening = false) {
    if (!this.voiceIndicator) this.createVoiceIndicator();

    this.voiceIndicator.textContent = text;
    this.voiceIndicator.style.opacity = '1';
    this.voiceIndicator.style.transform = 'translateY(0)';

    if (isListening) {
      this.voiceIndicator.style.background = 'linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%)';
    } else {
      this.voiceIndicator.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    }
  }

  hideVoiceIndicator() {
    if (this.voiceIndicator) {
      this.voiceIndicator.style.opacity = '0';
      this.voiceIndicator.style.transform = 'translateY(-20px)';
    }
  }
}

// Initialize content script
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new VoiceBrowserContent();
  });
} else {
  new VoiceBrowserContent();
}