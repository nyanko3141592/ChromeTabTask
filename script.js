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

let dashboards = [];
let activeDashboardId = 'default';
let currentConfig = {
    panels: [],
    bgUrl: DEFAULT_BG,
    name: 'Main'
};

// Bookmarks State
let currentBookmarkFolderId = '1'; // Default: Bookmarks Bar
let bookmarkFolderHistory = ['1'];

async function loadSettings() {
    const data = await chrome.storage.local.get(['dashboards', 'activeDashboardId', 'dashboard_panels', 'dashboard_bg']);

    // Migration from old single dashboard format
    if (!data.dashboards) {
        dashboards = [
            {
                id: 'default',
                name: 'Main',
                panels: data.dashboard_panels || DEFAULT_PANELS,
                bgUrl: data.dashboard_bg || DEFAULT_BG,
                showSearch: true,
                showBookmarks: true
            }
        ];
        activeDashboardId = 'default';
        await saveAllDashboards();
    } else {
        dashboards = data.dashboards.map(db => ({
            ...db,
            showSearch: db.showSearch !== undefined ? db.showSearch : true,
            showBookmarks: db.showBookmarks !== undefined ? db.showBookmarks : true
        }));
        activeDashboardId = data.activeDashboardId || 'default';
    }

    const urlParams = new URLSearchParams(window.location.search);
    const overrideId = urlParams.get('id');

    // Current ID for THIS tab
    let currentTabId = overrideId || activeDashboardId;
    const active = dashboards.find(d => d.id === currentTabId) || dashboards[0];
    currentConfig = JSON.parse(JSON.stringify(active));

    // Global activeDashboardId in memory stays as the "default" for new tabs
    // currentConfig.id is what we are currently viewing

    applySettings();
    renderNavBar();
}

function renderNavBar() {
    const navList = document.getElementById('nav-dashboards-list');
    if (!navList) return;

    navList.innerHTML = '';
    dashboards.forEach(db => {
        const a = document.createElement('a');
        a.href = `index.html?id=${db.id}`;
        a.className = `nav-link ${db.id === currentConfig.id ? 'active' : ''}`;
        a.textContent = db.name;

        // Handle click to prevent full reload if possible, or just let it reload
        // Standard links are better for middle-click (new tab)
        navList.appendChild(a);
    });
}

async function saveAllDashboards() {
    await chrome.storage.local.set({
        dashboards: dashboards,
        activeDashboardId: activeDashboardId // This is the "Global Default"
    });
}

function applySettings() {
    renderPanels();
    updateBackground();
    renderNavBar();

    // Toggle Visibility
    const header = document.querySelector('.header');
    if (header) {
        header.style.display = currentConfig.showSearch ? 'flex' : 'none';
        // Adjust grid gap if header hidden
        document.querySelector('.dashboard').style.gap = currentConfig.showSearch || currentConfig.showBookmarks ? 'var(--panel-gap)' : '0';
    }

    const bookmarksBar = document.querySelector('.bookmarks-bar');
    if (bookmarksBar) {
        bookmarksBar.style.display = currentConfig.showBookmarks ? 'flex' : 'none';
    }
}

function updateBackground() {
    const bg = document.getElementById('dynamic-bg');
    if (bg) {
        bg.style.backgroundImage = `url('${currentConfig.bgUrl}')`;
    }
}

function renderPanels() {
    const container = document.getElementById('dynamic-grid');
    if (!container) return;

    container.innerHTML = '';

    const totalWeight = currentConfig.panels.reduce((sum, p) => sum + parseFloat(p.weight || 1), 0);
    const gridColumns = currentConfig.panels.map(p => {
        const w = parseFloat(p.weight) || 1;
        return `${(w / totalWeight) * 100}%`;
    }).join(' ');

    container.style.gridTemplateColumns = gridColumns;

    currentConfig.panels.forEach(panel => {
        const column = document.createElement('div');
        column.className = 'column';
        column.style.height = '100%';

        const card = document.createElement('div');
        card.className = 'card';

        if (panel.type === 'bookmarks') {
            const folderId = panel.url || '1';
            card.innerHTML = `<div class="card-title-bar">Bookmarks (Tiles)</div><div class="card-content bookmarks-tile-grid"></div>`;
            column.appendChild(card);
            container.appendChild(column);
            const grid = card.querySelector('.bookmarks-tile-grid');
            renderTilesInCard(grid, folderId);
        } else if (panel.type === 'bookmarks-tree') {
            const folderId = panel.url || '1';
            card.innerHTML = `<div class="card-title-bar">Bookmarks (Tree)</div><div class="card-content bookmark-tree-list"></div>`;
            column.appendChild(card);
            container.appendChild(column);
            const list = card.querySelector('.bookmark-tree-list');
            renderTreeInCard(list, folderId);
        } else if (panel.type === 'notepad') {
            // Use panel.url as a unique note ID. generate if missing.
            if (!panel.url || !panel.url.startsWith('note_')) {
                panel.url = 'note_' + Math.random().toString(36).substr(2, 9);
                // Sync currentConfig back to dashboards array to ensure ID persists
                const idx = dashboards.findIndex(d => d.id === currentConfig.id);
                if (idx !== -1) {
                    dashboards[idx] = JSON.parse(JSON.stringify(currentConfig));
                    saveAllDashboards();
                }
            }
            const noteId = panel.url;
            card.innerHTML = `<div class="card-title-bar">Notepad</div><div class="card-content notepad-container"><textarea class="notepad-textarea" placeholder="Start typing..."></textarea></div>`;
            column.appendChild(card);
            container.appendChild(column);

            const textarea = card.querySelector('.notepad-textarea');
            loadNotepadContent(textarea, noteId);

            textarea.addEventListener('input', () => {
                saveNotepadContent(noteId, textarea.value);
            });
        } else {
            card.innerHTML = `
                <div class="card-content">
                    <iframe src="${panel.url}" frameborder="0" class="embed-iframe"></iframe>
                </div>
            `;
            column.appendChild(card);
            container.appendChild(column);
        }
    });
}

async function loadNotepadContent(textarea, noteId) {
    const data = await chrome.storage.local.get(noteId);
    if (data[noteId]) {
        textarea.value = data[noteId];
    }
}

function saveNotepadContent(noteId, content) {
    chrome.storage.local.set({ [noteId]: content });
}

async function renderTilesInCard(grid, folderId) {
    if (!chrome.bookmarks) return;
    try {
        const nodes = await chrome.bookmarks.getChildren(folderId);
        grid.innerHTML = '';

        // Add "Back" button if not in the target root folder
        if (folderId !== '1') {
            const backTile = document.createElement('a');
            backTile.className = 'tile-item';
            backTile.href = '#';
            backTile.innerHTML = `
                <div class="tile-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="15 18 9 12 15 6"></polyline>
                    </svg>
                </div>
                <div class="tile-title">Back</div>
            `;
            backTile.addEventListener('click', (e) => {
                e.preventDefault();
                chrome.bookmarks.get(folderId, (results) => {
                    if (results[0].parentId) renderTilesInCard(grid, results[0].parentId);
                });
            });
            grid.appendChild(backTile);
        }

        nodes.forEach(node => {
            const tile = document.createElement('a');
            tile.className = 'tile-item';
            tile.href = node.url || '#';
            if (!node.url) {
                tile.addEventListener('click', (e) => {
                    e.preventDefault();
                    renderTilesInCard(grid, node.id);
                });
            }

            const iconDiv = document.createElement('div');
            iconDiv.className = 'tile-icon';

            if (node.url) {
                try {
                    const hostname = new URL(node.url).hostname;
                    const img = document.createElement('img');
                    img.src = `https://www.google.com/s2/favicons?domain=${hostname}&sz=64`;
                    img.onerror = () => {
                        iconDiv.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;
                    };
                    iconDiv.appendChild(img);
                } catch (e) {
                    iconDiv.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;
                }
            } else {
                iconDiv.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`;
            }

            const titleDiv = document.createElement('div');
            titleDiv.className = 'tile-title';
            titleDiv.textContent = node.title || (node.url ? 'Untitled' : 'Folder');

            tile.appendChild(iconDiv);
            tile.appendChild(titleDiv);
            grid.appendChild(tile);
        });
    } catch (e) {
        grid.textContent = "Error: " + folderId;
    }
}

async function renderTreeInCard(container, folderId) {
    if (!chrome.bookmarks) return;
    try {
        const tree = await chrome.bookmarks.getSubTree(folderId);
        container.innerHTML = '';
        tree[0].children.forEach(node => {
            container.appendChild(renderTreeNode(node));
        });
    } catch (e) {
        container.textContent = "Error loading tree: " + folderId;
    }
}

function renderTreeNode(node) {
    const wrapper = document.createElement('div');
    wrapper.className = 'tree-node';

    const item = document.createElement(node.url ? 'a' : 'div');
    item.className = 'tree-item';
    if (node.url) {
        item.href = node.url;
    }

    const iconDiv = document.createElement('div');
    iconDiv.className = 'tree-icon';

    if (!node.url) {
        iconDiv.innerHTML = `
            <div class="tree-chevron">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
            </div>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-left: 4px;">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            </svg>
        `;
        item.addEventListener('click', () => {
            const children = wrapper.querySelector('.tree-node-children');
            wrapper.classList.toggle('expanded');
            children.classList.toggle('expanded');
        });
    } else {
        try {
            const hostname = new URL(node.url).hostname;
            iconDiv.innerHTML = `<img src="https://www.google.com/s2/favicons?domain=${hostname}&sz=32">`;
        } catch (e) {
            iconDiv.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;
        }
    }

    const titleSpan = document.createElement('span');
    titleSpan.textContent = node.title || (node.url ? 'Untitled' : 'New Folder');

    item.appendChild(iconDiv);
    item.appendChild(titleSpan);
    wrapper.appendChild(item);

    if (!node.url && node.children) {
        const childrenDiv = document.createElement('div');
        childrenDiv.className = 'tree-node-children';
        node.children.forEach(child => {
            childrenDiv.appendChild(renderTreeNode(child));
        });
        wrapper.appendChild(childrenDiv);
    }

    return wrapper;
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

    const dashboardNameInput = document.getElementById('dashboard-name-input');
    const dashboardSelect = document.getElementById('dashboard-select');
    const addDashboardBtn = document.getElementById('add-dashboard-btn');
    const deleteDashboardBtn = document.getElementById('delete-dashboard-btn');
    const openDashboardBtn = document.getElementById('open-dashboard-btn');
    const setDefaultBtn = document.getElementById('set-default-btn');

    const showSearchCheckbox = document.getElementById('show-search-checkbox');
    const showBookmarksCheckbox = document.getElementById('show-bookmarks-checkbox');
    const showNavbarCheckbox = document.getElementById('show-navbar-checkbox');

    openBtn.addEventListener('click', () => {

        bgInput.value = currentConfig.bgUrl === 'background.png' ? '' : currentConfig.bgUrl;
        dashboardNameInput.value = currentConfig.name;
        showSearchCheckbox.checked = currentConfig.showSearch;
        showBookmarksCheckbox.checked = currentConfig.showBookmarks;
        showNavbarCheckbox.checked = currentConfig.showNavbar;
        renderDashboardSelect();
        renderSettingsList();
        modal.classList.remove('hidden');
    });

    closeBtn.addEventListener('click', () => modal.classList.add('hidden'));

    addPanelBtn.addEventListener('click', () => {
        currentConfig.panels.push({ url: 'https://', weight: 1, type: 'embed' });
        renderSettingsList();
    });

    // Open Dashboard in new tab
    openDashboardBtn.addEventListener('click', () => {
        const id = dashboardSelect.value;
        const url = chrome.runtime.getURL(`index.html?id=${id}`);
        window.open(url, '_blank');
    });

    // Dashboard Select change
    dashboardSelect.addEventListener('change', async (e) => {
        const selectedId = e.target.value;
        if (selectedId !== currentConfig.id) {
            // Save current changes to the local array before switching
            updateCurrentConfigFromUI();
            const index = dashboards.findIndex(d => d.id === currentConfig.id);
            dashboards[index] = JSON.parse(JSON.stringify(currentConfig));

            // Switch view
            const next = dashboards.find(d => d.id === selectedId);
            currentConfig = JSON.parse(JSON.stringify(next));

            // Update UI
            bgInput.value = currentConfig.bgUrl === 'background.png' ? '' : currentConfig.bgUrl;
            dashboardNameInput.value = currentConfig.name;
            showSearchCheckbox.checked = currentConfig.showSearch;
            showBookmarksCheckbox.checked = currentConfig.showBookmarks;
            showNavbarCheckbox.checked = currentConfig.showNavbar;
            renderSettingsList();
        }
    });

    // Set as Global Default
    setDefaultBtn.addEventListener('click', async () => {
        activeDashboardId = dashboardSelect.value;
        await saveAllDashboards();
        alert(`"${currentConfig.name}" is now the default dashboard for new tabs.`);
    });

    // Add New Dashboard
    addDashboardBtn.addEventListener('click', () => {
        const id = 'db_' + Date.now();
        const newDb = {
            id: id,
            name: 'New Dashboard',
            panels: JSON.parse(JSON.stringify(DEFAULT_PANELS)).map(p => ({ ...p, type: 'embed' })),
            bgUrl: DEFAULT_BG,
            showSearch: true,
            showBookmarks: true,
            showNavbar: true
        };
        dashboards.push(newDb);
        renderDashboardSelect();
        dashboardSelect.value = id;
        dashboardSelect.dispatchEvent(new Event('change'));
    });

    // Delete Dashboard
    deleteDashboardBtn.addEventListener('click', () => {
        if (dashboards.length <= 1) {
            alert("At least one dashboard is required.");
            return;
        }
        if (confirm(`Delete dashboard "${currentConfig.name}"?`)) {
            const index = dashboards.findIndex(d => d.id === currentConfig.id);
            const deletedId = dashboards[index].id;
            dashboards.splice(index, 1);

            // If we deleted the global default, reset it
            if (deletedId === activeDashboardId) {
                activeDashboardId = dashboards[0].id;
            }

            const next = dashboards[0];
            currentConfig = JSON.parse(JSON.stringify(next));

            renderDashboardSelect();
            dashboardSelect.value = next.id;
            // Refresh UI
            bgInput.value = currentConfig.bgUrl === 'background.png' ? '' : currentConfig.bgUrl;
            dashboardNameInput.value = currentConfig.name;
            showSearchCheckbox.checked = currentConfig.showSearch;
            showBookmarksCheckbox.checked = currentConfig.showBookmarks;
            showNavbarCheckbox.checked = currentConfig.showNavbar;
            renderSettingsList();
        }
    });

    function updateCurrentConfigFromUI() {
        const items = configList.querySelectorAll('.config-item');
        const newPanels = [];
        items.forEach(item => {
            const url = item.querySelector('.url-input').value;
            const weight = parseFloat(item.querySelector('.weight-input').value) || 1;
            const type = item.querySelector('.type-select').value;
            if (url || type === 'bookmarks') newPanels.push({ url, weight, type });
        });
        currentConfig.panels = newPanels;
        currentConfig.bgUrl = bgInput.value.trim() || DEFAULT_BG;
        currentConfig.name = dashboardNameInput.value.trim() || 'Untitled';
        currentConfig.showSearch = showSearchCheckbox.checked;
        currentConfig.showBookmarks = showBookmarksCheckbox.checked;
        currentConfig.showNavbar = showNavbarCheckbox.checked;
    }

    saveBtn.addEventListener('click', async () => {
        updateCurrentConfigFromUI();

        // Update the dashboards array
        const index = dashboards.findIndex(d => d.id === currentConfig.id);
        dashboards[index] = JSON.parse(JSON.stringify(currentConfig));

        await saveAllDashboards();
        applySettings();

        // If we updated the current tab's ID, update URL without reload
        const url = new URL(window.location);
        url.searchParams.set('id', currentConfig.id);
        window.history.replaceState({}, '', url);

        modal.classList.add('hidden');
    });

    function renderDashboardSelect() {
        dashboardSelect.innerHTML = '';
        dashboards.forEach(db => {
            const opt = document.createElement('option');
            opt.value = db.id;
            opt.textContent = db.name;
            if (db.id === currentConfig.id) opt.selected = true;
            dashboardSelect.appendChild(opt);
        });
    }

    function renderSettingsList() {
        configList.innerHTML = '';
        currentConfig.panels.forEach((panel, index) => {
            const div = document.createElement('div');
            div.className = 'config-item';
            div.innerHTML = `
                <input type="text" class="standard-input url-input" value="${panel.url || ''}" placeholder="URL / Folder ID / Note ID">
                <select class="standard-input type-select">
                    <option value="embed" ${panel.type === 'embed' ? 'selected' : ''}>Embed</option>
                    <option value="bookmarks" ${panel.type === 'bookmarks' ? 'selected' : ''}>Bookmarks (Tiles)</option>
                    <option value="bookmarks-tree" ${panel.type === 'bookmarks-tree' ? 'selected' : ''}>Bookmarks (Tree)</option>
                    <option value="notepad" ${panel.type === 'notepad' ? 'selected' : ''}>Notepad</option>
                </select>

                <input type="number" class="standard-input weight-input" value="${panel.weight}" step="0.1" min="0.1">
                <button class="remove-btn" title="Remove">&times;</button>
            `;

            div.querySelector('.remove-btn').addEventListener('click', () => {
                currentConfig.panels.splice(index, 1);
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
 * BOOKMARKS ENGINE (Improved with Folder Support)
 */
async function loadBookmarks() {
    const row = document.getElementById('bookmarks-row');
    if (!row || !chrome.bookmarks) return;

    try {
        const nodes = await chrome.bookmarks.getChildren(currentBookmarkFolderId);
        row.innerHTML = '';

        // Add "Back" button if not in root
        if (currentBookmarkFolderId !== '1') {
            const backBtn = document.createElement('button');
            backBtn.className = 'bookmark-item folder-back';
            backBtn.innerHTML = `
                <div class="bookmark-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;">
                        <polyline points="15 18 9 12 15 6"></polyline>
                    </svg>
                </div>
                <div class="bookmark-title">Back</div>
            `;
            backBtn.addEventListener('click', () => {
                bookmarkFolderHistory.pop();
                currentBookmarkFolderId = bookmarkFolderHistory[bookmarkFolderHistory.length - 1] || '1';
                loadBookmarks();
            });
            row.appendChild(backBtn);
        }

        nodes.forEach(node => {
            row.appendChild(createBookmarkElement(node));
        });
    } catch (e) {
        console.error('Bookmarks Error:', e);
    }
}

function createBookmarkElement(node) {
    const item = document.createElement(node.url ? 'a' : 'button');
    item.className = 'bookmark-item';
    if (node.url) {
        item.href = node.url;
        item.title = node.title;
    } else {
        item.className += ' folder-item';
        item.addEventListener('click', () => {
            currentBookmarkFolderId = node.id;
            bookmarkFolderHistory.push(node.id);
            loadBookmarks();
        });
    }

    const iconDiv = document.createElement('div');
    iconDiv.className = 'bookmark-icon';

    if (node.url) {
        try {
            const hostname = new URL(node.url).hostname;
            const img = document.createElement('img');
            img.src = `https://www.google.com/s2/favicons?domain=${hostname}&sz=64`;
            img.onerror = () => {
                iconDiv.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;
            };
            iconDiv.appendChild(img);
        } catch (e) {
            iconDiv.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;
        }
    } else {
        iconDiv.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:18px;height:18px;color:var(--accent-color);"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`;
    }

    const titleDiv = document.createElement('div');
    titleDiv.className = 'bookmark-title';
    titleDiv.textContent = node.title || (node.url ? 'Untitled' : 'New Folder');

    item.appendChild(iconDiv);
    item.appendChild(titleDiv);

    // Right click deletion/management
    item.addEventListener('contextmenu', async (e) => {
        e.preventDefault();
        const type = node.url ? 'bookmark' : 'folder';
        if (confirm(`Delete ${type}: ${node.title}?`)) {
            if (node.url) {
                await chrome.bookmarks.remove(node.id);
            } else {
                await chrome.bookmarks.removeTree(node.id);
            }
            loadBookmarks();
        }
    });

    return item;
}

function setupBookmarkControls() {
    const addBtn = document.getElementById('add-bookmark-btn');
    if (!addBtn) return;
    addBtn.addEventListener('click', async () => {
        const choice = prompt('Add (B)ookmark or (F)older?', 'B');
        if (choice?.toUpperCase() === 'B') {
            const title = prompt('Bookmark Title:');
            const url = prompt('URL:');
            if (title && url) {
                const formattedUrl = url.includes('://') ? url : `https://${url}`;
                try {
                    await chrome.bookmarks.create({ parentId: currentBookmarkFolderId, title, url: formattedUrl });
                    loadBookmarks();
                } catch (e) { alert('Invalid URL'); }
            }
        } else if (choice?.toUpperCase() === 'F') {
            const title = prompt('Folder Title:');
            if (title) {
                await chrome.bookmarks.create({ parentId: currentBookmarkFolderId, title });
                loadBookmarks();
            }
        }
    });
}
