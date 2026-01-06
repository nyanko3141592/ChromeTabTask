# Chrome Home Tab Custom (Personal Dashboard)

A beautiful, hyper-productive Chrome New Tab extension that allows you to build your own personal command center. Bypass iframe restrictions to embed any web service like Google Calendar, Google Tasks, or Slack directly into your dashboard.

![Dashboard Preview](https://via.placeholder.com/800x450.png?text=Modern+Personal+Dashboard+Preview)

## ✨ Features

- **Hyper-Customizable Layout**: Divide your screen into any number of horizontal panels (unlimited).
- **Flexible Ratios**: Use custom weights (e.g., `2:2:1`) to prioritize your most important tools.
- **Embedded Web Services**: Successfully bypasses `X-Frame-Options` and `CSP` headers for major services like:
  - **Google Calendar** (Day/Week view)
  - **Google Tasks** (Embedded view)
  - **Notion, Slack, Trello**, and more.
- **Dynamic Bookmarks Bar**: Displays your Chrome Bookmark Bar as a sleek, horizontal scrollable row with auto-favicon fetching.
- **Integrated Search**: Minimalist Google search bar that auto-focuses on open.
- **Premium Aesthetics**: 
  - Glassmorphic UI (Frosted glass effect)
  - Customizable high-resolution backgrounds
  - Professional SVG iconography
  - Dynamic Dark Mode optimization for iframes

## 🛠 Installation (Developer Mode)

1.  **Clone this repository** to your local machine.
2.  Open Chrome and navigate to `chrome://extensions/`.
3.  Enable **"Developer mode"** (top right toggle).
4.  Click **"Load unpacked"** and select the project directory.
5.  Open a new tab to see your dashboard!

## ⚙️ How to Customize

Click the **⚙️ (Gear Icon)** at the top right to open the customization suite:

### 1. Appearance
Paste any direct image URL (from Unsplash, etc.) to change your workspace background.

### 2. Layout & Panels
- **URL**: Enter the address of the service you want to embed.
- **Ratio**: Set a number to define the panel's width relative to others.
  - *Example*: Three panels with ratios `2, 2, 1` will give you two large panels and one slim panel.
- **Add/Remove**: Click `+ Add New Panel` to expand or the red `×` to delete panels.

## 🔒 Security & Bypassing Restrictions

This extension uses the `chrome.declarativeNetRequest` API to strip restrictive headers (`x-frame-options`, `content-security-policy`) from Google domains. This is what allows embedding protected pages that normally show a "403 Forbidden" or "Refused to connect" error.

**Note**: You must be logged into your Google account in the main browser for the embedded iframes to recognize your session.

## 🎨 Tech Stack

- **HTML5 / Vanilla CSS**: Zero dependencies for maximum performance.
- **Javascript (ES6+)**: Custom dynamic grid rendering engine.
- **Chrome Extensions Manifest V3**: Secure and future-proof.

---

Designed for those who want their entire life in one tab.