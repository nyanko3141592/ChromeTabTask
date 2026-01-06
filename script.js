document.addEventListener('DOMContentLoaded', async () => {
    setupSearch();
    setupBookmarkControls();
    loadBookmarks();
    await initPanels();
    setupSettingsUI();
});

/**
 * PANEL MANAGEMENT
 */
const DEFAULT_PANELS = [
    { url: 'https://tasks.google.com/embed/list', weight: 1 },
    { url: 'https://calendar.google.com/calendar/u/0/r/day', weight: 1 },
    { url: 'https://www.google.com', weight: 1 }
];

let currentPanels = [];

async function initPanels() {
    const data = await chrome.storage.local.get('dashboard_panels');
    currentPanels = data.dashboard_panels || DEFAULT_PANELS;
    renderPanels();
}

function renderPanels() {
    const container = document.getElementById('dynamic-grid');
    if (!container) return;

    container.innerHTML = '';

    // Set grid template columns based on weights
    const totalWeight = currentPanels.reduce((sum, p) => sum + parseFloat(p.weight || 1), 0);
    const gridColumns = currentPanels.map(p => {
        const w = parseFloat(p.weight) || 1;
        return `${(w / totalWeight) * 100}%`;
    }).join(' ');

    container.style.gridTemplateColumns = gridColumns;

    currentPanels.forEach(panel => {
        const column = document.createElement('div');
        column.className = 'column';

        column.innerHTML = `
            <div class="card glass">
                <div class="card-content no-padding">
                    <iframe src="${panel.url}" frameborder="0" class="embed-iframe"></iframe>
                </div>
            </div>
        `;
        container.appendChild(column);
    });
}

/**
 * SETTINGS UI
 */
function setupSettingsUI() {
    const modal = document.getElementById('settings-modal');
    const openBtn = document.getElementById('open-settings-btn');
    const closeBtn = document.getElementById('close-settings-btn');
    const saveBtn = document.getElementById('save-settings-btn');
    const addPanelBtn = document.getElementById('add-panel-btn');
    const configList = document.getElementById('panels-config-list');

    openBtn.addEventListener('click', () => {
        renderSettingsList();
        modal.classList.remove('hidden');
    });

    closeBtn.addEventListener('click', () => modal.classList.add('hidden'));

    addPanelBtn.addEventListener('click', () => {
        currentPanels.push({ url: 'https://', weight: 1 });
        renderSettingsList();
    });

    saveBtn.addEventListener('click', async () => {
        const items = configList.querySelectorAll('.config-item');
        const newConfigs = [];
        items.forEach(item => {
            const url = item.querySelector('.url-input').value;
            const weight = parseFloat(item.querySelector('.weight-input').value) || 1;
            if (url) newConfigs.push({ url, weight });
        });

        await chrome.storage.local.set({ 'dashboard_panels': newConfigs });
        currentPanels = newConfigs;
        renderPanels();
        modal.classList.add('hidden');
    });

    function renderSettingsList() {
        configList.innerHTML = '';
        currentPanels.forEach((panel, index) => {
            const div = document.createElement('div');
            div.className = 'config-item';
            div.innerHTML = `
                <input type="text" class="url-input" value="${panel.url}" placeholder="URL">
                <input type="number" class="weight-input" value="${panel.weight}" step="0.1" min="0.1" title="Ratio">
                <button class="remove-btn" data-index="${index}">&times;</button>
            `;

            div.querySelector('.remove-btn').addEventListener('click', () => {
                currentPanels.splice(index, 1);
                renderSettingsList();
            });

            configList.appendChild(div);
        });
    }
}

/**
 * SEARCH & BOOKMARKS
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

async function loadBookmarks() {
    const row = document.getElementById('bookmarks-row');
    if (!row || !chrome.bookmarks) return;

    try {
        const nodes = await chrome.bookmarks.getChildren('1');
        row.innerHTML = '';
        nodes.forEach(node => {
            if (node.url) row.appendChild(createBookmarkElement(node));
        });
    } catch (e) { console.error(e); }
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
        img.onerror = () => iconDiv.textContent = node.title.charAt(0).toUpperCase();
        iconDiv.appendChild(img);
    } catch (e) { iconDiv.textContent = node.title.charAt(0).toUpperCase(); }

    const titleDiv = document.createElement('div');
    titleDiv.className = 'bookmark-title';
    titleDiv.textContent = node.title;

    a.appendChild(iconDiv);
    a.appendChild(titleDiv);
    return a;
}

function setupBookmarkControls() {
    const addBtn = document.getElementById('add-bookmark-btn');
    if (!addBtn) return;
    addBtn.addEventListener('click', async () => {
        const title = prompt('Title:');
        const url = prompt('URL:');
        if (title && url) {
            const formattedUrl = url.includes('://') ? url : `https://${url}`;
            await chrome.bookmarks.create({ title, url: formattedUrl });
            loadBookmarks();
        }
    });
}
