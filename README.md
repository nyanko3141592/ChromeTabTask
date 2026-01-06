# Chrome Home Tab Custom (Personal Dashboard)

A beautiful, hyper-productive Chrome New Tab extension that allows you to build your own personal command center. Bypass iframe restrictions to embed any web service, manage multiple dashboards, and keep persistent notes—all in a sleek glassmorphic interface.

![Dashboard Preview](https://via.placeholder.com/800x450.png?text=Modern+Personal+Dashboard+Preview)

## ✨ Features

- **Multi-Dashboard Support**: Create independent dashboards for different contexts (e.g., "Work", "Private", "Projects").
  - Open different dashboards in separate tabs simultaneously.
  - Set your preferred dashboard as the "Global Default" for new tabs.
- **Dynamic Panel Types**:
  - **Embedded Web**: Embed Google Calendar, Tasks, Slack, Notion, etc. (Bypasses `X-Frame-Options`).
  - **Bookmark Tiles**: A beautiful grid of bookmark icons with auto-favicon fetching and folder navigation.
  - **Bookmark Tree**: A hierarchical list view for managing deep bookmark structures.
  - **Persistent Notepad**: An auto-saving text area for quick notes and tasks unique to each panel.
- **Hyper-Customizable Layout**:
  - Unlimited horizontal panels with flexible width ratios (e.g., `2:1:1`).
  - **UI Toggles**: Hide Search Bar, Bookmarks Bar, or the Dashboard Selector for a minimalist look.
- **Premium Aesthetics**: 
  - Glassmorphic UI with customizable high-resolution backgrounds.
  - Interactive animations and professional iconography.
  - Automatic Dark Mode optimization for embedded content.

## 🛠 Installation (Developer Mode)

1.  **Clone this repository** to your local machine.
2.  Open Chrome and navigate to `chrome://extensions/`.
3.  Enable **"Developer mode"** (top right toggle).
4.  Click **"Load unpacked"** and select the project directory.
5.  Open a new tab to see your dashboard!

## ⚙️ How to Customize

Access settings by clicking the **⚙️ (Gear Icon)** located at the right end of the top navigation bar.

### 1. Multi-Dashboard Management
- **Switching**: Use the top navigation bar to switch between dashboards.
- **Tabs**: Middle-click (or Cmd/Ctrl+Click) a dashboard name in the navbar to open it in a new tab.
- **Global Default**: Open settings and click `Set as Global Default` to make the current dashboard the landing page for all future "New Tab" actions.

### 2. Appearance & UI
- **Background**: Paste any direct image URL to update your workspace background.
- **Toggles**: Enable/Disable the Search Bar, top Bookmarks Bar, or Dashboard Selector individually per dashboard.

### 3. Layout & Panel Types
- **Embed**: Enter a URL to display a website.
- **Bookmarks (Tiles)**: Enter a **Folder ID** (Default is `1` for Bookmarks Bar) to show a grid of site icons.
- **Bookmarks (Tree)**: Enter a **Folder ID** to show a hierarchical folder list.
- **Notepad**: Creates a blank text area. Each notepad has a unique ID (e.g., `note_xxx`) allowing you to sync the same note across different dashboards by reusing the ID.

## 🔒 Security & Bypassing Restrictions

This extension uses the `chrome.declarativeNetRequest` API to strip restrictive headers (`x-frame-options`, `content-security-policy`) from various domains. This allows you to embed secure pages that normally refuse to connect.

**Note**: You must be logged into your accounts in the main browser for embedded iframes to recognize your session.

## 🎨 Tech Stack

- **HTML5 / Vanilla CSS**: High-performance, zero-dependency styling.
- **Javascript (ES6+)**: Custom dynamic grid and storage synchronization engine.
- **Chrome Extensions Manifest V3**: Secure, modern browser extension standards.

---

Designed for those who want their entire life in one tab.