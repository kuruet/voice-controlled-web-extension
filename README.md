# 🗣️ Voice Controlled Web Browser Extension for Visually Impaired Users

A **Chrome Extension** that allows users — especially those who are **visually impaired** — to **browse the web using their voice** 🎤🌐.  
This project aims to make the internet more **accessible**, **inclusive**, and **hands-free** by integrating voice commands directly into the browser.

---

## ✨ Features

✅ **Voice Commands Support** — Perform common browser actions using your voice (e.g., “Open YouTube”, “Search Google for cats”, “Scroll down”, etc.)  
✅ **Speech Recognition (STT)** — Converts your spoken words into browser actions using the Web Speech API.  
✅ **Speech Feedback (TTS)** — Reads out responses, page titles, and navigation results using text-to-speech.  
✅ **Accessible UI** — Simple, large, and clear design made with accessibility in mind.  
✅ **Lightweight & Privacy-Focused** — Works entirely in the browser, with no external data collection.  
✅ **Custom Commands** — Easily extend voice commands for different websites or actions.

---

## 🎯 Objective

The main goal of this project is to **empower visually impaired users** to browse the internet comfortably — **without relying on keyboard or mouse navigation**.  
It combines **AI-powered speech recognition**, **browser APIs**, and **accessibility-first design** to make the web more inclusive and hands-free.

---

## 🧠 How It Works

1. 🗣️ **User speaks a command** — like “Open YouTube” or “Search for latest news”.
2. 🎧 The extension uses the **Web Speech API** to recognize the command.
3. 🤖 It interprets the command and triggers corresponding **browser actions** (e.g., open tab, perform search, read content).
4. 🔊 The extension gives **voice feedback** confirming the action.

---

## ⚙️ Installation Guide

### Option 1: 🧩 Load unpacked extension (for testing)
1. Clone this repository or download it as a ZIP.
   ```bash
   git clone https://github.com/kuruet/voice-controlled-web-extension.git
Open Chrome and go to:


chrome://extensions/
Turn on Developer mode (top right corner).

Click Load unpacked.

Select your project folder (where manifest.json is located).

Done 🎉 — the extension will now appear in your toolbar.

Option 2: 🌐 From Chrome Web Store (coming soon)
Once published, you’ll be able to install it directly from the Chrome Web Store.

🗂️ Project Structure

voice-controlled-web-extension/
│
├── manifest.json              # Extension configuration
├── background.js              # Handles background logic and voice processing
├── content.js                 # Injected into web pages for interaction
├── popup.html                 # Frontend popup UI
├── popup.js                   # Popup logic and event handling
├── icons/                     # Extension icons (16×16, 32×32, 48×48, 128×128)
├── styles.css                 # Styling for popup or options page
└── README.md                  # Project documentation
🎙️ Example Voice Commands
Command	Action
“Open YouTube”	Opens YouTube in a new tab
“Search Google for cats”	Performs a Google search for “cats”
“Scroll down”	Scrolls the current page
“Read this page”	Reads the visible text using text-to-speech
“Go back”	Navigates back one page
“Close tab”	Closes the current tab

🧩 Required Permissions (from manifest.json)
Permission	Purpose
tabs	To open, close, or switch browser tabs
activeTab	To interact with the current tab
storage	To save user preferences
scripting	To inject scripts into web pages
microphone	For capturing voice input

💻 Tech Stack
Language: JavaScript (ES6+)

APIs: Web Speech API (STT + TTS)

Browser: Chrome Extensions (Manifest V3)

UI: HTML5, CSS3

Voice Recognition: SpeechRecognition (native browser API)

🧩 Future Enhancements
🚀 Add multilingual voice recognition (e.g., Hindi, Spanish, etc.)
🔊 Contextual voice feedback and smart suggestions
🌍 Full integration with screen readers
⚙️ Custom voice profiles and shortcuts
📱 Support for Edge and Firefox


📷 popup interface  
🎤 voice activation indicator  
🌐 example of page reading command  
🤝 Contributing
Contributions are welcome!
If you’d like to add new commands, improve accessibility, or enhance UI, follow these steps:

Fork this repo 🍴

Create your feature branch:


git checkout -b feature/new-command
Commit your changes:


git commit -m "Add: new voice command for YouTube"
Push to the branch:


git push origin feature/new-command
Open a Pull Request 🔥

🧾 License
This project is licensed under the MIT License — feel free to use and modify it.

👨‍💻 Author
Kuruet
💡 Developer | 🚀 Accessibility Enthusiast | 🎤 Voice Tech Innovator
🔗 GitHub: @kuruet
