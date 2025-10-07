// Voice Browser Controller - Background Service Worker (Manifest V3)

class VoiceBrowserBackground {
  constructor() {
    this.setupEventListeners();
    this.apiKey = null;
    this.loadApiKey();
  }

  setupEventListeners() {
    // Extension installation/startup
    chrome.runtime.onInstalled.addListener((details) => {
      this.handleInstallation(details);
    });

    // Message handling from popup and content scripts
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      this.handleMessage(request, sender, sendResponse);
      return true; // Keep channel open for async responses
    });

    // Tab events for voice control
    chrome.tabs.onActivated.addListener((activeInfo) => {
      this.handleTabActivated(activeInfo);
    });

    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      this.handleTabUpdated(tabId, changeInfo, tab);
    });
  }

  async handleInstallation(details) {
    try {
      if (details.reason === 'install') {
        // Set default settings
        await chrome.storage.sync.set({
          voiceSettings: {
            rate: 1.0,
            pitch: 1.0,
            volume: 1.0,
            voice: 'default',
            language: 'en-US'
          },
          alwaysListening: false,
          apiKey: null,
          commandHistory: []
        });

        // Open options page on first install
        chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
      }
    } catch (error) {
      console.error('Installation error:', error);
    }
  }

  async handleMessage(request, sender, sendResponse) {
    try {
      switch (request.action) {
        case 'processVoiceCommand':
          const result = await this.processVoiceCommand(request.command, request.context);
          sendResponse({ success: true, result });
          break;

        case 'executeAction':
          const actionResult = await this.executeAction(request.actionType, request.params, sender.tab);
          sendResponse({ success: true, result: actionResult });
          break;

        case 'getTabInfo':
          const tabInfo = await this.getTabInfo(sender.tab?.id);
          sendResponse({ success: true, tabInfo });
          break;

        case 'saveSettings':
          await chrome.storage.sync.set({ [request.key]: request.value });
          sendResponse({ success: true });
          break;

        case 'getSettings':
          const settings = await chrome.storage.sync.get(request.keys);
          sendResponse({ success: true, settings });
          break;

        case 'saveToHistory':
          await this.saveToHistory(request.command, request.result);
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Message handling error:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async loadApiKey() {
    try {
      const result = await chrome.storage.sync.get(['apiKey']);
      this.apiKey = result.apiKey;
    } catch (error) {
      console.error('Failed to load API key:', error);
    }
  }

  async processVoiceCommand(command, context = {}) {
    try {
      // First try AI processing if API key is available
      if (this.apiKey) {
        const aiResult = await this.processWithAI(command, context);
        if (aiResult.success) {
          return aiResult;
        }
      }

      // Fallback to keyword-based processing
      return await this.processWithKeywords(command, context);
    } catch (error) {
      console.error('Voice command processing error:', error);
      return { success: false, error: error.message };
    }
  }

  async processWithAI(command, context) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [
            {
              role: 'system',
              content: `You are a voice command parser for a browser extension. Parse voice commands into structured actions.

Available actions:
- navigate: {url: string}
- search: {query: string, engine?: string}
- tab_action: {action: "new"|"close"|"reload"|"back"|"forward"|"switch", params?: any}
- scroll: {direction: "up"|"down"|"top"|"bottom", amount?: number}
- zoom: {action: "in"|"out"|"reset", level?: number}
- bookmark: {action: "add"|"show"|"search", params?: any}

Current context: ${JSON.stringify(context)}

Respond with JSON only: {"action": "action_type", "params": {...}, "feedback": "confirmation message"}`
            },
            {
              role: 'user',
              content: command
            }
          ],
          max_tokens: 200,
          temperature: 0.3
        })
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices[0].message.content;

      try {
        const parsed = JSON.parse(content);
        return { success: true, ...parsed };
      } catch (parseError) {
        console.error('Failed to parse AI response:', content);
        return { success: false, error: 'Invalid AI response format' };
      }
    } catch (error) {
      console.error('AI processing error:', error);
      return { success: false, error: error.message };
    }
  }

  async processWithKeywords(command, context) {
    const lowerCommand = command.toLowerCase();

    // Navigation commands
    if (lowerCommand.includes('go to') || lowerCommand.includes('open') || lowerCommand.includes('visit')) {
      const urlPattern = /(?:go to|open|visit)\s+(.+)/i;
      const match = command.match(urlPattern);
      if (match) {
        const site = match[1].trim();
        return {
          success: true,
          action: 'navigate',
          params: { url: this.parseUrl(site) },
          feedback: `Opening ${site}`
        };
      }
    }

    // Search commands
    if (lowerCommand.includes('search for') || lowerCommand.includes('find') || lowerCommand.includes('look up')) {
      const searchPattern = /(?:search for|find|look up)\s+(.+)/i;
      const match = command.match(searchPattern);
      if (match) {
        const query = match[1].trim();
        return {
          success: true,
          action: 'search',
          params: { query },
          feedback: `Searching for ${query}`
        };
      }
    }

    // Tab commands
    if (lowerCommand.includes('new tab')) {
      return { success: true, action: 'tab_action', params: { action: 'new' }, feedback: 'Opening new tab' };
    }
    if (lowerCommand.includes('close tab')) {
      return { success: true, action: 'tab_action', params: { action: 'close' }, feedback: 'Closing current tab' };
    }
    if (lowerCommand.includes('reload') || lowerCommand.includes('refresh')) {
      return { success: true, action: 'tab_action', params: { action: 'reload' }, feedback: 'Reloading page' };
    }
    if (lowerCommand.includes('go back') || lowerCommand.includes('back')) {
      return { success: true, action: 'tab_action', params: { action: 'back' }, feedback: 'Going back' };
    }
    if (lowerCommand.includes('go forward') || lowerCommand.includes('forward')) {
      return { success: true, action: 'tab_action', params: { action: 'forward' }, feedback: 'Going forward' };
    }

    // Scroll commands
    if (lowerCommand.includes('scroll down')) {
      return { success: true, action: 'scroll', params: { direction: 'down' }, feedback: 'Scrolling down' };
    }
    if (lowerCommand.includes('scroll up')) {
      return { success: true, action: 'scroll', params: { direction: 'up' }, feedback: 'Scrolling up' };
    }
    if (lowerCommand.includes('scroll to top')) {
      return { success: true, action: 'scroll', params: { direction: 'top' }, feedback: 'Scrolling to top' };
    }
    if (lowerCommand.includes('scroll to bottom')) {
      return { success: true, action: 'scroll', params: { direction: 'bottom' }, feedback: 'Scrolling to bottom' };
    }

    // Zoom commands
    if (lowerCommand.includes('zoom in')) {
      return { success: true, action: 'zoom', params: { action: 'in' }, feedback: 'Zooming in' };
    }
    if (lowerCommand.includes('zoom out')) {
      return { success: true, action: 'zoom', params: { action: 'out' }, feedback: 'Zooming out' };
    }

    // Bookmark commands
    if (lowerCommand.includes('bookmark') || lowerCommand.includes('save page')) {
      return { success: true, action: 'bookmark', params: { action: 'add' }, feedback: 'Bookmarking page' };
    }
    if (lowerCommand.includes('show bookmarks')) {
      return { success: true, action: 'bookmark', params: { action: 'show' }, feedback: 'Opening bookmarks' };
    }

    return { success: false, error: 'Command not recognized', feedback: 'Sorry, I didn\'t understand that command' };
  }

  parseUrl(input) {
    // Handle common site names
    const siteMap = {
      'youtube': 'https://youtube.com',
      'google': 'https://google.com',
      'gmail': 'https://gmail.com',
      'facebook': 'https://facebook.com',
      'twitter': 'https://twitter.com',
      'github': 'https://github.com',
      'stackoverflow': 'https://stackoverflow.com',
      'reddit': 'https://reddit.com'
    };

    const lower = input.toLowerCase();
    if (siteMap[lower]) {
      return siteMap[lower];
    }

    // Add protocol if missing
    if (!input.startsWith('http://') && !input.startsWith('https://')) {
      return `https://${input}`;
    }

    return input;
  }

  async executeAction(actionType, params, currentTab) {
    try {
      switch (actionType) {
        case 'navigate':
          return await this.executeNavigation(params, currentTab);
        case 'search':
          return await this.executeSearch(params, currentTab);
        case 'tab_action':
          return await this.executeTabAction(params, currentTab);
        case 'scroll':
          return await this.executeScroll(params, currentTab);
        case 'zoom':
          return await this.executeZoom(params, currentTab);
        case 'bookmark':
          return await this.executeBookmark(params, currentTab);
        default:
          throw new Error(`Unknown action type: ${actionType}`);
      }
    } catch (error) {
      console.error('Action execution error:', error);
      throw error;
    }
  }

  async executeNavigation(params, currentTab) {
    if (currentTab?.id) {
      await chrome.tabs.update(currentTab.id, { url: params.url });
    } else {
      await chrome.tabs.create({ url: params.url });
    }
    return `Navigated to ${params.url}`;
  }

  async executeSearch(params, currentTab) {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(params.query)}`;
    if (currentTab?.id) {
      await chrome.tabs.update(currentTab.id, { url: searchUrl });
    } else {
      await chrome.tabs.create({ url: searchUrl });
    }
    return `Searched for "${params.query}"`;
  }

  async executeTabAction(params, currentTab) {
    switch (params.action) {
      case 'new':
        await chrome.tabs.create({});
        return 'New tab opened';

      case 'close':
        if (currentTab?.id) {
          await chrome.tabs.remove(currentTab.id);
          return 'Tab closed';
        }
        break;

      case 'reload':
        if (currentTab?.id) {
          await chrome.tabs.reload(currentTab.id);
          return 'Page reloaded';
        }
        break;

      case 'back':
        if (currentTab?.id) {
          await chrome.scripting.executeScript({
            target: { tabId: currentTab.id },
            func: () => window.history.back()
          });
          return 'Went back';
        }
        break;

      case 'forward':
        if (currentTab?.id) {
          await chrome.scripting.executeScript({
            target: { tabId: currentTab.id },
            func: () => window.history.forward()
          });
          return 'Went forward';
        }
        break;

      default:
        throw new Error(`Unknown tab action: ${params.action}`);
    }
    return 'Tab action completed';
  }

  async executeScroll(params, currentTab) {
    if (!currentTab?.id) return 'No active tab';

    const scrollFunc = (direction, amount = 300) => {
      switch (direction) {
        case 'down':
          window.scrollBy(0, amount);
          break;
        case 'up':
          window.scrollBy(0, -amount);
          break;
        case 'top':
          window.scrollTo(0, 0);
          break;
        case 'bottom':
          window.scrollTo(0, document.body.scrollHeight);
          break;
      }
    };

    await chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: scrollFunc,
      args: [params.direction, params.amount]
    });

    return `Scrolled ${params.direction}`;
  }

  async executeZoom(params, currentTab) {
    if (!currentTab?.id) return 'No active tab';

    const currentZoom = await chrome.tabs.getZoom(currentTab.id);
    let newZoom = currentZoom;

    switch (params.action) {
      case 'in':
        newZoom = Math.min(currentZoom + 0.1, 3.0);
        break;
      case 'out':
        newZoom = Math.max(currentZoom - 0.1, 0.25);
        break;
      case 'reset':
        newZoom = 1.0;
        break;
    }

    await chrome.tabs.setZoom(currentTab.id, newZoom);
    return `Zoom ${params.action === 'reset' ? 'reset' : params.action}`;
  }

  async executeBookmark(params, currentTab) {
    switch (params.action) {
      case 'add':
        if (currentTab) {
          await chrome.bookmarks.create({
            title: currentTab.title,
            url: currentTab.url
          });
          return `Bookmarked "${currentTab.title}"`;
        }
        break;

      case 'show':
        await chrome.tabs.create({ url: 'chrome://bookmarks/' });
        return 'Opened bookmarks';

      default:
        throw new Error(`Unknown bookmark action: ${params.action}`);
    }
    return 'Bookmark action completed';
  }

  async getTabInfo(tabId) {
    if (!tabId) return null;

    try {
      const tab = await chrome.tabs.get(tabId);
      return {
        title: tab.title,
        url: tab.url,
        id: tab.id
      };
    } catch (error) {
      console.error('Failed to get tab info:', error);
      return null;
    }
  }

  async saveToHistory(command, result) {
    try {
      const { commandHistory = [] } = await chrome.storage.sync.get(['commandHistory']);
      const newEntry = {
        command,
        result,
        timestamp: Date.now()
      };

      // Keep last 50 commands
      const updatedHistory = [newEntry, ...commandHistory].slice(0, 50);
      await chrome.storage.sync.set({ commandHistory: updatedHistory });
    } catch (error) {
      console.error('Failed to save to history:', error);
    }
  }

  handleTabActivated(activeInfo) {
    // Could be used for context-aware commands
  }

  handleTabUpdated(tabId, changeInfo, tab) {
    // Could be used for context-aware commands
  }
}

// Initialize the background service worker
new VoiceBrowserBackground();