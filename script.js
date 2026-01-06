document.addEventListener('DOMContentLoaded', async () => {
    setupSearch();
    setupBookmarkControls();
    loadBookmarks();
    await loadSettings();
    setupSettingsUI();
});

/**
 * SETTINGS & PERSISTENCE
 */
const DEFAULT_PANELS = [
    { url: 'https://tasks.google.com/embed/list', weight: 1 },
    { url: 'https://calendar.google.com/calendar/u/0/r/day', weight: 1.5 },
    { url: 'https://www.google.com', weight: 1 }
];
const DEFAULT_BG = 'background.png';

let config = {
    panels: [],
    bgUrl: DEFAULT_BG
};

async function loadSettings() {
    const data = await chrome.storage.local.get(['dashboard_panels', 'dashboard_bg']);
    config.panels = data.dashboard_panels || DEFAULT_PANELS;
    config.bgUrl = data.dashboard_bg || DEFAULT_BG;

    applySettings();
}

function applySettings() {
    renderPanels();
    updateBackground();
}

function updateBackground() {
    const bg = document.getElementById('dynamic-bg');
    if (bg) {
        bg.style.backgroundImage = `url('${config.bgUrl}')`;
    }
}

function renderPanels() {
    const container = document.getElementById('dynamic-grid');
    if (!container) return;

    container.innerHTML = '';

    const totalWeight = config.panels.reduce((sum, p) => sum + parseFloat(p.weight || 1), 0);
    const gridColumns = config.panels.map(p => {
        const w = parseFloat(p.weight) || 1;
        return `${(w / totalWeight) * 100}%`;
    }).join(' ');

    container.style.gridTemplateColumns = gridColumns;

    config.panels.forEach(panel => {
        const column = document.createElement('div');
        column.className = 'column';
        column.innerHTML = `
            <div class="card">
                <div class="card-content">
                    <iframe src="${panel.url}" frameborder="0" class="embed-iframe"></iframe>
                </div>
            </div>
        `;
        container.appendChild(column);
    });
}

/**
 * SETTINGS MODAL UI
 */
function setupSettingsUI() {
    const modal = document.getElementById('settings-modal');
    const openBtn = document.getElementById('open-settings-btn');
    const closeBtn = document.getElementById('close-settings-btn');
    const saveBtn = document.getElementById('save-settings-btn');
    const addPanelBtn = document.getElementById('add-panel-btn');
    const configList = document.getElementById('panels-config-list');
    const bgInput = document.getElementById('bg-url-input');

    openBtn.addEventListener('click', () => {
        bgInput.value = config.bgUrl === 'background.png' ? '' : config.bgUrl;
        renderSettingsList();
        modal.classList.remove('hidden');
    });

    closeBtn.addEventListener('click', () => modal.classList.add('hidden'));

    addPanelBtn.addEventListener('click', () => {
        config.panels.push({ url: 'https://', weight: 1 });
        renderSettingsList();
    });

    saveBtn.addEventListener('click', async () => {
        const items = configList.querySelectorAll('.config-item');
        const newPanels = [];
        items.forEach(item => {
            const url = item.querySelector('.url-input').value;
            const weight = parseFloat(item.querySelector('.weight-input').value) || 1;
            if (url) newPanels.push({ url, weight });
        });

        const newBg = bgInput.value.trim() || DEFAULT_BG;

        await chrome.storage.local.set({
            'dashboard_panels': newPanels,
            'dashboard_bg': newBg
        });

        config.panels = newPanels;
        config.bgUrl = newBg;

        applySettings();
        modal.classList.add('hidden');
    });

    function renderSettingsList() {
        configList.innerHTML = '';
        config.panels.forEach((panel, index) => {
            const div = document.createElement('div');
            div.className = 'config-item';
            div.innerHTML = `
                <input type="text" class="standard-input url-input" value="${panel.url}" placeholder="https://...">
                <input type="number" class="standard-input weight-input" value="${panel.weight}" step="0.1" min="0.1">
                <button class="remove-btn" title="Remove">&times;</button>
            `;

            div.querySelector('.remove-btn').addEventListener('click', () => {
                config.panels.splice(index, 1);
                renderSettingsList();
            });

            configList.appendChild(div);
        });
    }

    // Close on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.add('hidden');
    });
}

/**
 * SEARCH ENGINE
 */
function setupSearch() {
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.focus();
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && searchInput.value.trim() !== '') {
                const query = encodeURIComponent(searchInput.value.trim());
                window.location.href = `https://www.google.com/search?q=${query}`;
            }
        });
    }
}

/**
 * BOOKMARKS ENGINE
 */
async function loadBookmarks() {
    const row = document.getElementById('bookmarks-row');
    if (!row || !chrome.bookmarks) return;

    try {
        const nodes = await chrome.bookmarks.getChildren('1');
        row.innerHTML = '';
        nodes.forEach(node => {
            if (node.url) row.appendChild(createBookmarkElement(node));
        });
    } catch (e) {
        console.error('Bookmarks Error:', e);
    }
}

function createBookmarkElement(node) {
    const a = document.createElement('a');
    a.className = 'bookmark-item';
    a.href = node.url;
    a.title = node.title;

    const iconDiv = document.createElement('div');
    iconDiv.className = 'bookmark-icon';
    try {
        const hostname = new URL(node.url).hostname;
        const img = document.createElement('img');
        img.src = `https://www.google.com/s2/favicons?domain=${hostname}&sz=64`;
        img.onerror = () => {
            iconDiv.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;
        };
        iconDiv.appendChild(img);
    } catch (e) {
        iconDiv.textContent = node.title.charAt(0).toUpperCase();
    }

    const titleDiv = document.createElement('div');
    titleDiv.className = 'bookmark-title';
    titleDiv.textContent = node.title;

    a.appendChild(iconDiv);
    a.appendChild(titleDiv);

    // Right click deletion with confirmation
    a.addEventListener('contextmenu', async (e) => {
        e.preventDefault();
        if (confirm(`Delete bookmark: ${node.title}?`)) {
            await chrome.bookmarks.remove(node.id);
            loadBookmarks();
        }
    });

    return a;
}

function setupBookmarkControls() {
    const addBtn = document.getElementById('add-bookmark-btn');
    if (!addBtn) return;
    addBtn.addEventListener('click', async () => {
        const title = prompt('Bookmark Title:');
        const url = prompt('URL:');
        if (title && url) {
            const formattedUrl = url.includes('://') ? url : `https://${url}`;
            try {
                await chrome.bookmarks.create({ title, url: formattedUrl });
                loadBookmarks();
            } catch (e) { alert('Invalid URL'); }
        }
    });
}
