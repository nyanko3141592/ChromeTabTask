document.addEventListener('DOMContentLoaded', () => {
    setupSearch();
    setupBookmarkControls();
    loadBookmarks();
});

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
    if (!row) return;

    if (!chrome.bookmarks) {
        row.innerHTML = '<span style="font-size: 0.7rem; opacity: 0.5;">Bookmarks API not available</span>';
        return;
    }

    try {
        // ID '1' is the standard ID for the 'Bookmarks Bar' in Chrome
        const nodes = await chrome.bookmarks.getChildren('1');
        row.innerHTML = '';

        nodes.forEach(node => {
            // Only show individual bookmarks, or could handle folders if desired
            if (node.url) {
                const item = createBookmarkElement(node);
                row.appendChild(item);
            }
        });

        if (nodes.length === 0) {
            row.innerHTML = '<span style="font-size: 0.7rem; opacity: 0.5;">Bookmark Bar is empty</span>';
        }
    } catch (error) {
        console.error('Error loading bookmarks:', error);
        row.innerHTML = '<span style="font-size: 0.7rem; opacity: 0.5;">Error loading Bookmark Bar</span>';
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
        const faviconUrl = `https://www.google.com/s2/favicons?domain=${hostname}&sz=64`;
        const img = document.createElement('img');
        img.src = faviconUrl;
        img.onerror = () => {
            iconDiv.textContent = node.title.charAt(0).toUpperCase();
            iconDiv.style.fontSize = '0.7rem';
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

    a.addEventListener('contextmenu', async (e) => {
        e.preventDefault();
        if (confirm(`Delete: ${node.title}?`)) {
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
        const title = prompt('Title:');
        const url = prompt('URL:');
        if (title && url) {
            try {
                const formattedUrl = url.includes('://') ? url : `https://${url}`;
                await chrome.bookmarks.create({ title, url: formattedUrl });
                loadBookmarks();
            } catch (error) {
                alert('Invalid URL');
            }
        }
    });
}
