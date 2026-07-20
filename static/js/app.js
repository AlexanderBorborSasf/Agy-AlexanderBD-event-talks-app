/**
 * BigQuery Release Pulse - Frontend Application Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // Application State
    const state = {
        items: [],
        categories: [],
        activeCategory: 'ALL',
        searchQuery: '',
        lastFetched: null,
        selectedItem: null,
        activePreset: 'default'
    };

    // DOM Elements
    const elements = {
        refreshBtn: document.getElementById('refreshBtn'),
        refreshSpinner: document.getElementById('refreshSpinner'),
        refreshBtnText: document.getElementById('refreshBtnText'),
        statusIndicator: document.getElementById('statusIndicator'),
        statusText: document.getElementById('statusText'),
        
        statTotalCount: document.getElementById('statTotalCount'),
        statLatestDate: document.getElementById('statLatestDate'),
        statCategoryCount: document.getElementById('statCategoryCount'),
        statLastFetched: document.getElementById('statLastFetched'),

        searchInput: document.getElementById('searchInput'),
        clearSearchBtn: document.getElementById('clearSearchBtn'),
        categoryChips: document.getElementById('categoryChips'),

        feedCounter: document.getElementById('feedCounter'),
        cardsGrid: document.getElementById('cardsGrid'),
        loadingSkeleton: document.getElementById('loadingSkeleton'),
        errorBanner: document.getElementById('errorBanner'),
        errorMessage: document.getElementById('errorMessage'),
        retryBtn: document.getElementById('retryBtn'),
        emptyState: document.getElementById('emptyState'),
        resetFilterBtn: document.getElementById('resetFilterBtn'),

        // Tweet Modal
        tweetModalOverlay: document.getElementById('tweetModalOverlay'),
        closeModalBtn: document.getElementById('closeModalBtn'),
        cancelModalBtn: document.getElementById('cancelModalBtn'),
        modalBadge: document.getElementById('modalBadge'),
        modalDate: document.getElementById('modalDate'),
        modalSnippet: document.getElementById('modalSnippet'),
        tweetTextarea: document.getElementById('tweetTextarea'),
        charCountText: document.getElementById('charCountText'),
        charRingFill: document.getElementById('charRingFill'),
        copyTweetBtn: document.getElementById('copyTweetBtn'),
        postTweetBtn: document.getElementById('postTweetBtn'),
        hashtagChips: document.getElementById('hashtagChips'),
        presetButtons: document.querySelectorAll('.preset-btn'),

        exportCsvBtn: document.getElementById('exportCsvBtn'),
        themeToggleBtn: document.getElementById('themeToggleBtn'),
        themeToggleText: document.getElementById('themeToggleText'),

        // Toast
        toast: document.getElementById('toast'),
        toastMessage: document.getElementById('toastMessage')
    };

    // Category Color & Badge Mapping
    const categoryClassMap = {
        'Feature': 'badge-feature',
        'Changed': 'badge-changed',
        'Deprecated': 'badge-deprecated',
        'Security': 'badge-security',
        'Announcement': 'badge-announcement',
        'General': 'badge-general'
    };

    // --- INITIALIZATION ---
    init();

    function init() {
        initTheme();
        bindEvents();
        fetchReleaseNotes();
    }

    // --- THEME MANAGEMENT ---
    function initTheme() {
        const savedTheme = localStorage.getItem('bq_theme') || 'dark';
        applyTheme(savedTheme);
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('bq_theme', theme);
        
        const isLight = theme === 'light';
        if (elements.themeToggleBtn) {
            const sunIcon = elements.themeToggleBtn.querySelector('.sun-icon');
            const moonIcon = elements.themeToggleBtn.querySelector('.moon-icon');
            if (sunIcon) sunIcon.classList.toggle('hidden', isLight);
            if (moonIcon) moonIcon.classList.toggle('hidden', !isLight);
        }
    }

    function toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        applyTheme(newTheme);
        showToast(`Switched to ${newTheme === 'light' ? 'Light' : 'Dark'} mode`);
    }

    // --- EVENT BINDINGS ---
    function bindEvents() {
        // Theme toggle
        if (elements.themeToggleBtn) {
            elements.themeToggleBtn.addEventListener('click', toggleTheme);
        }

        // Export CSV button
        if (elements.exportCsvBtn) {
            elements.exportCsvBtn.addEventListener('click', exportToCSV);
        }

        // Refresh button click
        elements.refreshBtn.addEventListener('click', () => {
            fetchReleaseNotes(true);
        });

        elements.retryBtn.addEventListener('click', () => {
            fetchReleaseNotes(true);
        });

        // Search input
        elements.searchInput.addEventListener('input', (e) => {
            state.searchQuery = e.target.value.trim().toLowerCase();
            elements.clearSearchBtn.style.display = state.searchQuery ? 'block' : 'none';
            renderCards();
        });

        elements.clearSearchBtn.addEventListener('click', () => {
            elements.searchInput.value = '';
            state.searchQuery = '';
            elements.clearSearchBtn.style.display = 'none';
            renderCards();
        });

        elements.resetFilterBtn.addEventListener('click', () => {
            elements.searchInput.value = '';
            state.searchQuery = '';
            elements.clearSearchBtn.style.display = 'none';
            state.activeCategory = 'ALL';
            updateCategoryChipsUI();
            renderCards();
        });

        // Tweet Modal events
        elements.closeModalBtn.addEventListener('click', closeModal);
        elements.cancelModalBtn.addEventListener('click', closeModal);
        elements.tweetModalOverlay.addEventListener('click', (e) => {
            if (e.target === elements.tweetModalOverlay) closeModal();
        });

        // Tweet text typing & counter
        elements.tweetTextarea.addEventListener('input', updateCharCounter);

        // Tweet presets
        elements.presetButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                elements.presetButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.activePreset = btn.dataset.preset;
                generateTweetFromPreset();
            });
        });

        // Hashtag quick insert
        elements.hashtagChips.addEventListener('click', (e) => {
            if (e.target.classList.contains('tag-chip')) {
                const tag = e.target.dataset.tag;
                insertHashtag(tag);
            }
        });

        // Copy Tweet Text
        elements.copyTweetBtn.addEventListener('click', () => {
            navigator.clipboard.writeText(elements.tweetTextarea.value).then(() => {
                showToast('Tweet text copied to clipboard!');
            });
        });

        // Post Tweet to Twitter / X
        elements.postTweetBtn.addEventListener('click', () => {
            const tweetText = elements.tweetTextarea.value.trim();
            if (!tweetText) return;
            const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
            window.open(intentUrl, '_blank', 'width=600,height=400,resizable=yes');
            showToast('Opening Twitter / X launch window...');
            closeModal();
        });
    }

    // --- API & DATA FETCHING ---
    async function fetchReleaseNotes(force = false) {
        setLoadingState(true);
        hideError();

        try {
            const url = force ? '/api/release-notes?force=true' : '/api/release-notes';
            const response = await fetch(url);
            const resData = await response.json();

            if (resData.success && resData.data) {
                const data = resData.data;
                state.items = data.items || [];
                state.categories = data.categories || [];
                state.lastFetched = data.last_fetched;

                updateStats(data);
                renderCategoryChips();
                renderCards();

                if (resData.warning) {
                    showToast(resData.warning);
                } else if (force) {
                    showToast('Feed refreshed successfully!');
                }
            } else {
                showError(resData.error || 'Failed to parse release notes.');
            }
        } catch (err) {
            console.error('Fetch error:', err);
            showError('Network error while connecting to Flask server.');
        } finally {
            setLoadingState(false);
        }
    }

    // --- UI RENDER FUNCTIONS ---
    function setLoadingState(isLoading) {
        if (isLoading) {
            elements.refreshSpinner.classList.add('spinning');
            elements.refreshBtnText.textContent = 'Refreshing...';
            elements.refreshBtn.disabled = true;
            elements.loadingSkeleton.classList.remove('hidden');
            elements.cardsGrid.classList.add('hidden');
            elements.emptyState.classList.add('hidden');
            elements.statusText.textContent = 'Updating...';
        } else {
            elements.refreshSpinner.classList.remove('spinning');
            elements.refreshBtnText.textContent = 'Refresh Feed';
            elements.refreshBtn.disabled = false;
            elements.loadingSkeleton.classList.add('hidden');
            elements.statusText.textContent = `Updated ${state.lastFetched || 'recently'}`;
        }
    }

    function updateStats(data) {
        elements.statTotalCount.textContent = data.count || 0;
        elements.statLatestDate.textContent = data.items.length > 0 ? data.items[0].date : 'N/A';
        elements.statCategoryCount.textContent = data.categories.length;
        elements.statLastFetched.textContent = data.last_fetched || 'Just now';
    }

    function renderCategoryChips() {
        const container = elements.categoryChips;
        container.innerHTML = `<button class="chip ${state.activeCategory === 'ALL' ? 'active' : ''}" data-category="ALL">All (${state.items.length})</button>`;

        state.categories.forEach(cat => {
            const count = state.items.filter(item => item.category === cat).length;
            const isActive = state.activeCategory === cat;
            const chip = document.createElement('button');
            chip.className = `chip ${isActive ? 'active' : ''}`;
            chip.dataset.category = cat;
            chip.textContent = `${cat} (${count})`;
            chip.addEventListener('click', () => {
                state.activeCategory = cat;
                updateCategoryChipsUI();
                renderCards();
            });
            container.appendChild(chip);
        });

        // Re-attach All chip listener
        container.querySelector('[data-category="ALL"]').addEventListener('click', () => {
            state.activeCategory = 'ALL';
            updateCategoryChipsUI();
            renderCards();
        });
    }

    function updateCategoryChipsUI() {
        const chips = elements.categoryChips.querySelectorAll('.chip');
        chips.forEach(chip => {
            if (chip.dataset.category === state.activeCategory) {
                chip.classList.add('active');
            } else {
                chip.classList.remove('active');
            }
        });
    }

    function renderCards() {
        const grid = elements.cardsGrid;
        grid.innerHTML = '';

        // Filter items by category and search query
        const filtered = state.items.filter(item => {
            const matchCat = state.activeCategory === 'ALL' || item.category === state.activeCategory;
            const matchSearch = !state.searchQuery || 
                item.text.toLowerCase().includes(state.searchQuery) ||
                item.date.toLowerCase().includes(state.searchQuery) ||
                item.category.toLowerCase().includes(state.searchQuery);
            return matchCat && matchSearch;
        });

        elements.feedCounter.textContent = `Showing ${filtered.length} of ${state.items.length} updates`;

        if (filtered.length === 0) {
            elements.cardsGrid.classList.add('hidden');
            elements.emptyState.classList.remove('hidden');
            return;
        }

        elements.emptyState.classList.add('hidden');
        elements.cardsGrid.classList.remove('hidden');

        filtered.forEach(item => {
            const card = document.createElement('article');
            card.className = 'note-card';
            
            const badgeClass = categoryClassMap[item.category] || 'badge-general';
            
            card.innerHTML = `
                <div class="card-top-bar">
                    <div class="card-badges">
                        <span class="badge ${badgeClass}">${escapeHtml(item.category)}</span>
                        <span class="card-date">${escapeHtml(item.date)}</span>
                    </div>
                    <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm" title="Open Google Docs Anchor">
                        Docs ↗
                    </a>
                </div>

                <div class="card-body">
                    ${item.html}
                </div>

                <div class="card-actions">
                    <button class="btn btn-x tweet-btn" data-id="${item.id}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        Tweet Update
                    </button>

                    <div class="card-action-group">
                        <button class="btn btn-secondary btn-sm copy-text-btn" data-text="${escapeAttribute(item.text)}">
                            Copy Text
                        </button>
                        <button class="btn btn-secondary btn-sm copy-link-btn" data-link="${escapeAttribute(item.link)}">
                            Copy Link
                        </button>
                    </div>
                </div>
            `;

            // Event Listeners for Card buttons
            card.querySelector('.tweet-btn').addEventListener('click', () => {
                openTweetModal(item);
            });

            card.querySelector('.copy-text-btn').addEventListener('click', () => {
                const formattedCopy = `📌 BigQuery Update (${item.date})\nType: ${item.category}\n\nSummary:\n${item.text}\n\nLink: ${item.link}`;
                navigator.clipboard.writeText(formattedCopy).then(() => {
                    showToast('Full update summary copied to clipboard!');
                });
            });

            card.querySelector('.copy-link-btn').addEventListener('click', (e) => {
                const link = e.currentTarget.dataset.link;
                navigator.clipboard.writeText(link).then(() => {
                    showToast('Link copied to clipboard!');
                });
            });

            grid.appendChild(card);
        });
    }

    function getFilteredItems() {
        return state.items.filter(item => {
            const matchCat = state.activeCategory === 'ALL' || item.category === state.activeCategory;
            const matchSearch = !state.searchQuery || 
                item.text.toLowerCase().includes(state.searchQuery) ||
                item.date.toLowerCase().includes(state.searchQuery) ||
                item.category.toLowerCase().includes(state.searchQuery);
            return matchCat && matchSearch;
        });
    }

    function exportToCSV() {
        const filtered = getFilteredItems();
        if (filtered.length === 0) {
            showToast('No updates match your filters to export!');
            return;
        }

        const headers = ['ID', 'Date', 'Category', 'Summary', 'URL'];
        const rows = [headers];

        filtered.forEach(item => {
            const cleanSummary = item.text.replace(/"/g, '""');
            rows.push([
                `"${item.id}"`,
                `"${item.date}"`,
                `"${item.category}"`,
                `"${cleanSummary}"`,
                `"${item.link}"`
            ]);
        });

        const csvString = '\uFEFF' + rows.map(row => row.join(',')).join('\n');
        const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        const dateStr = new Date().toISOString().slice(0, 10);
        link.setAttribute('download', `bigquery_release_notes_${dateStr}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        showToast(`Exported ${filtered.length} updates to CSV file!`);
    }

    // --- TWEET MODAL FUNCTIONS ---
    function openTweetModal(item) {
        state.selectedItem = item;
        
        // Populate preview
        const badgeClass = categoryClassMap[item.category] || 'badge-general';
        elements.modalBadge.className = `badge ${badgeClass}`;
        elements.modalBadge.textContent = item.category;
        elements.modalDate.textContent = item.date;
        elements.modalSnippet.textContent = item.text;

        // Reset preset to default
        state.activePreset = 'default';
        elements.presetButtons.forEach(b => {
            b.classList.toggle('active', b.dataset.preset === 'default');
        });

        generateTweetFromPreset();

        elements.tweetModalOverlay.classList.remove('hidden');
        elements.tweetTextarea.focus();
    }

    function closeModal() {
        elements.tweetModalOverlay.classList.add('hidden');
        state.selectedItem = null;
    }

    function generateTweetFromPreset() {
        if (!state.selectedItem) return;
        const item = state.selectedItem;
        let tweet = '';

        // Truncate long summary for Twitter
        let summary = item.text;
        if (summary.length > 180) {
            summary = summary.substring(0, 177) + '...';
        }

        switch (state.activePreset) {
            case 'short':
                tweet = `⚡ BigQuery update (${item.date}): ${summary} #BigQuery ${item.link}`;
                break;
            case 'bullet':
                tweet = `🚨 BigQuery Update (${item.date})\n\n📌 Type: ${item.category}\n💡 Summary: ${summary}\n\n🔗 ${item.link}\n\n#BigQuery #GoogleCloud #GCP`;
                break;
            case 'announcement':
                tweet = `📢 Google Cloud BigQuery Announcement!\n\n${item.category}: ${summary}\n\nRead more details here: ${item.link}\n\n#BigQuery #GoogleCloud #DataEngineering`;
                break;
            case 'default':
            default:
                tweet = `🚀 BigQuery Update (${item.date}): ${summary}\n\n#BigQuery #GoogleCloud #GCP\n${item.link}`;
                break;
        }

        elements.tweetTextarea.value = tweet;
        updateCharCounter();
    }

    function insertHashtag(tag) {
        const currentText = elements.tweetTextarea.value;
        if (!currentText.includes(tag)) {
            elements.tweetTextarea.value = currentText + ' ' + tag;
            updateCharCounter();
        }
    }

    function updateCharCounter() {
        const text = elements.tweetTextarea.value;
        const count = text.length;
        const remaining = 280 - count;

        elements.charCountText.textContent = remaining;

        // Progress ring calculation (percentage)
        const percent = Math.min(100, (count / 280) * 100);
        const strokeDash = `${percent}, 100`;
        elements.charRingFill.setAttribute('stroke-dasharray', strokeDash);

        // Color transitions
        if (remaining < 0) {
            elements.charCountText.style.color = '#ea4335';
            elements.charRingFill.style.stroke = '#ea4335';
            elements.postTweetBtn.disabled = true;
            elements.postTweetBtn.style.opacity = '0.5';
        } else if (remaining <= 20) {
            elements.charCountText.style.color = '#fbbc05';
            elements.charRingFill.style.stroke = '#fbbc05';
            elements.postTweetBtn.disabled = false;
            elements.postTweetBtn.style.opacity = '1';
        } else {
            elements.charCountText.style.color = '#9ca3af';
            elements.charRingFill.style.stroke = 'var(--primary)';
            elements.postTweetBtn.disabled = false;
            elements.postTweetBtn.style.opacity = '1';
        }
    }

    // --- HELPER FUNCTIONS ---
    function showError(msg) {
        elements.errorMessage.textContent = msg;
        elements.errorBanner.classList.remove('hidden');
        elements.cardsGrid.classList.add('hidden');
    }

    function hideError() {
        elements.errorBanner.classList.add('hidden');
    }

    function showToast(message) {
        elements.toastMessage.textContent = message;
        elements.toast.classList.remove('hidden');
        setTimeout(() => {
            elements.toast.classList.add('hidden');
        }, 3000);
    }

    function escapeHtml(str) {
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function escapeAttribute(str) {
        return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
});
