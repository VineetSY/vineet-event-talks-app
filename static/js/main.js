// State Variables
let releaseNotes = [];
let filteredNotes = [];
let currentCategory = 'all';
let currentSort = 'newest';
let activeUpdate = null;

// Character limit configuration for Twitter
const TWITTER_CHAR_LIMIT = 280;

// Progress Ring settings
const RING_RADIUS = 11;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

// DOM Elements
const notesGrid = document.getElementById('notes-grid');
const feedLoader = document.getElementById('feed-loader');
const emptyState = document.getElementById('empty-state');
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const lastSyncTime = document.getElementById('last-sync-time');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const categoryFilters = document.getElementById('category-filters');
const sortSelect = document.getElementById('sort-select');

// Stat Elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statAnnouncements = document.getElementById('stat-announcements');
const statIssues = document.getElementById('stat-issues');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const modalClose = document.getElementById('modal-close');
const tweetTextarea = document.getElementById('tweet-textarea');
const tweetPreviewText = document.getElementById('tweet-preview-text');
const templateSelect = document.getElementById('template-select');
const charCounterNumber = document.getElementById('char-counter-number');
const progressRingCircle = document.getElementById('progress-ring-circle');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const postTweetBtn = document.getElementById('post-tweet-btn');

/* ==========================================================================
   Initialization & Loading Feed
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes(false);
    initEventListeners();
    initProgressRing();
});

// Initialize Progress Ring circle dasharray
function initProgressRing() {
    progressRingCircle.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;
    progressRingCircle.style.strokeDashoffset = RING_CIRCUMFERENCE;
}

// Fetch notes from Flask API
async function fetchReleaseNotes(forceRefresh = false) {
    try {
        setLoadingState(true);
        if (forceRefresh) {
            refreshIcon.classList.add('spinning');
            refreshBtn.disabled = true;
        }

        const url = `/api/notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server returned ${response.status} status.`);
        }
        
        const data = await response.json();
        
        if (data.error) {
            throw new Error(data.error);
        }

        releaseNotes = data.updates || [];
        updateLastSyncTime(data.last_updated);
        
        // Calculate dashboard stats from raw data
        calculateDashboardStats(releaseNotes);
        
        // Filter and Render
        applyFiltersAndRender();
        
        if (forceRefresh) {
            showToast('Release notes successfully refreshed!', 'success');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showToast(`Failed to load release notes: ${error.message}`, 'error');
        if (releaseNotes.length === 0) {
            showEmptyState(true);
        }
    } finally {
        setLoadingState(false);
        if (forceRefresh) {
            refreshIcon.classList.remove('spinning');
            refreshBtn.disabled = false;
        }
    }
}

// Toggle page-level loading state
function setLoadingState(isLoading) {
    if (isLoading) {
        feedLoader.style.display = 'flex';
        notesGrid.style.display = 'none';
        emptyState.style.display = 'none';
    } else {
        feedLoader.style.display = 'none';
        notesGrid.style.display = 'grid';
    }
}

// Show/hide empty state message
function showEmptyState(show) {
    if (show) {
        emptyState.style.display = 'flex';
        notesGrid.style.display = 'none';
    } else {
        emptyState.style.display = 'none';
        notesGrid.style.display = 'grid';
    }
}

// Format Unix Timestamp to readable human format
function updateLastSyncTime(timestamp) {
    if (!timestamp) {
        lastSyncTime.textContent = 'Sync offline';
        return;
    }
    const date = new Date(timestamp * 1000);
    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    lastSyncTime.textContent = `Sync: Today at ${timeStr}`;
}

/* ==========================================================================
   Filters & Search & Render
   ========================================================================== */
function initEventListeners() {
    // Refresh click
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Search input handlers
    searchInput.addEventListener('input', () => {
        if (searchInput.value.trim().length > 0) {
            searchClearBtn.style.display = 'block';
        } else {
            searchClearBtn.style.display = 'none';
        }
        applyFiltersAndRender();
    });
    
    searchClearBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchClearBtn.style.display = 'none';
        searchInput.focus();
        applyFiltersAndRender();
    });
    
    // Filter chip clicks
    categoryFilters.addEventListener('click', (e) => {
        const chip = e.target.closest('.filter-chip');
        if (!chip) return;
        
        // Remove active class from sibling chips
        categoryFilters.querySelectorAll('.filter-chip').forEach(btn => btn.classList.remove('active'));
        chip.classList.add('active');
        
        currentCategory = chip.dataset.category;
        applyFiltersAndRender();
    });
    
    // Sort dropdown change
    sortSelect.addEventListener('change', () => {
        currentSort = sortSelect.value;
        applyFiltersAndRender();
    });
    
    // Close modal triggers
    modalClose.addEventListener('click', closeModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.style.display === 'flex') closeModal();
    });
    
    // Composer interactive updates
    tweetTextarea.addEventListener('input', updateTweetCharacterTracking);
    templateSelect.addEventListener('change', handleTemplateChange);
    
    // Composer action buttons
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);
    postTweetBtn.addEventListener('click', openTwitterIntent);
}

// Compute dashboard counters from overall release notes
function calculateDashboardStats(notes) {
    statTotal.textContent = notes.length;
    
    const features = notes.filter(n => n.category.toLowerCase() === 'feature').length;
    const announcements = notes.filter(n => n.category.toLowerCase() === 'announcement').length;
    const issues = notes.filter(n => {
        const cat = n.category.toLowerCase();
        return cat === 'issue' || cat === 'deprecated' || cat === 'fix' || cat === 'changed';
    }).length;
    
    statFeatures.textContent = features;
    statAnnouncements.textContent = announcements;
    statIssues.textContent = issues;
}

// Search and categorize raw results, sort, and render UI cards
function applyFiltersAndRender() {
    const query = searchInput.value.toLowerCase().trim();
    
    // Filter by Category and Search Text
    filteredNotes = releaseNotes.filter(note => {
        const matchesCategory = (currentCategory === 'all') || (note.category.toLowerCase() === currentCategory.toLowerCase());
        const matchesQuery = !query || 
            note.text.toLowerCase().includes(query) || 
            note.date.toLowerCase().includes(query) || 
            note.category.toLowerCase().includes(query);
            
        return matchesCategory && matchesQuery;
    });
    
    // Sort
    filteredNotes.sort((a, b) => {
        const timeA = a.timestamp || 0;
        const timeB = b.timestamp || 0;
        return currentSort === 'newest' ? timeB - timeA : timeA - timeB;
    });
    
    renderGrid();
}

// Map categories to UI design badges
function getCategoryBadgeClass(category) {
    const cat = category.toLowerCase();
    if (cat === 'feature') return 'badge-feature';
    if (cat === 'announcement') return 'badge-announcement';
    if (cat === 'issue') return 'badge-issue';
    if (cat === 'deprecated') return 'badge-deprecated';
    if (cat === 'changed') return 'badge-changed';
    if (cat === 'fix') return 'badge-fix';
    return 'badge-general';
}

// Dynamically generate release card HTML markup
function renderGrid() {
    notesGrid.innerHTML = '';
    
    if (filteredNotes.length === 0) {
        showEmptyState(true);
        return;
    }
    
    showEmptyState(false);
    
    filteredNotes.forEach((note, index) => {
        const card = document.createElement('article');
        card.className = 'note-card';
        card.style.animationDelay = `${index * 0.03}s`; // Stagger effect
        
        const badgeClass = getCategoryBadgeClass(note.category);
        
        // Clean absolute link formats or format anchor values if needed
        const cleanLink = note.link || 'https://docs.cloud.google.com/bigquery/docs/release-notes';
        
        card.innerHTML = `
            <div class="note-header">
                <span class="badge ${badgeClass}">${note.category}</span>
                <span class="note-date">${note.date}</span>
            </div>
            <div class="note-body">
                ${note.html}
            </div>
            <div class="note-actions">
                <button class="btn btn-secondary btn-icon copy-link-btn" data-link="${cleanLink}">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>
                    <span>Copy Link</span>
                </button>
                <a href="${cleanLink}" target="_blank" class="btn btn-secondary btn-icon-only" title="View GCP Documentation">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                    </svg>
                </a>
                <button class="btn btn-primary btn-icon tweet-btn">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                    <span>Tweet</span>
                </button>
        `;
        
        // Add card event listeners
        card.querySelector('.copy-link-btn').addEventListener('click', (e) => {
            const link = e.currentTarget.dataset.link;
            navigator.clipboard.writeText(link).then(() => {
                showToast('Link copied to clipboard!', 'success');
            }).catch(err => {
                showToast('Could not copy link.', 'error');
            });
        });
        
        card.querySelector('.tweet-btn').addEventListener('click', () => {
            openTweetComposer(note);
        });
        
        notesGrid.appendChild(card);
    });
}

/* ==========================================================================
   Tweet Composer Modal & Logic
   ========================================================================== */
function openTweetComposer(note) {
    activeUpdate = note;
    tweetModal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Stop scrolling behind modal
    
    // Select default template and generate content
    templateSelect.value = 'punchy';
    generateTemplateContent('punchy');
}

function closeModal() {
    tweetModal.style.display = 'none';
    document.body.style.overflow = 'auto';
    activeUpdate = null;
}

function handleTemplateChange() {
    if (!activeUpdate) return;
    generateTemplateContent(templateSelect.value);
}

// Smart Tweet Generator (respects standard URL sizes & character limits)
function generateTemplateContent(templateType) {
    const date = activeUpdate.date;
    const category = activeUpdate.category;
    const rawText = activeUpdate.text;
    const link = activeUpdate.link || 'https://docs.cloud.google.com/bigquery/docs/release-notes';
    
    const hashtags = " #BigQuery #GoogleCloud";
    const twitterUrlLength = 23; // Twitter API counts any URL as 23 characters
    
    let compiledTweetText = "";
    
    if (templateType === 'punchy') {
        const prefix = `🔍 BigQuery Update (${date}):\n\n`;
        const suffix = `\n\nRead more: ${link}${hashtags}`;
        
        // Calculate remaining space for text block
        const staticTextLength = prefix.length + (`\n\nRead more: `.length + twitterUrlLength + hashtags.length);
        const maxTextLength = TWITTER_CHAR_LIMIT - staticTextLength;
        
        let body = rawText;
        if (body.length > maxTextLength) {
            body = body.substring(0, maxTextLength - 4) + "...";
        }
        compiledTweetText = `${prefix}${body}${suffix}`;
        
    } else if (templateType === 'detailed') {
        const prefix = `📝 BigQuery ${category} (${date}):\n`;
        const suffix = `\n\n🔗 ${link}`;
        
        const staticTextLength = prefix.length + (`\n\n🔗 `.length + twitterUrlLength);
        const maxTextLength = TWITTER_CHAR_LIMIT - staticTextLength;
        
        let body = rawText;
        if (body.length > maxTextLength) {
            body = body.substring(0, maxTextLength - 4) + "...";
        }
        compiledTweetText = `${prefix}${body}${suffix}`;
        
    } else if (templateType === 'announcement') {
        const prefix = `🚀 New BigQuery Update!\n\n`;
        const suffix = `\n\nCheck official notes: ${link} #BigQuery`;
        
        const staticTextLength = prefix.length + (`\n\nCheck official notes: `.length + twitterUrlLength + ` #BigQuery`.length);
        const maxTextLength = TWITTER_CHAR_LIMIT - staticTextLength;
        
        let body = rawText;
        if (body.length > maxTextLength) {
            body = body.substring(0, maxTextLength - 4) + "...";
        }
        compiledTweetText = `${prefix}${body}${suffix}`;
        
    } else { // minimal
        const prefix = `BigQuery Update (${date}) - ${category}: `;
        const suffix = ` ${link}`;
        
        const staticTextLength = prefix.length + 1 + twitterUrlLength;
        const maxTextLength = TWITTER_CHAR_LIMIT - staticTextLength;
        
        let body = rawText;
        if (body.length > maxTextLength) {
            body = body.substring(0, maxTextLength - 4) + "...";
        }
        compiledTweetText = `${prefix}${body}${suffix}`;
    }
    
    tweetTextarea.value = compiledTweetText;
    updateTweetCharacterTracking();
}

// Compute accurate character length mimicking Twitter URL shortening behavior
function getTwitterCharacterCount(text) {
    if (!text) return 0;
    
    // Regular expression to find web URLs
    const urlRegex = /https?:\/\/[^\s]+/g;
    
    // Replace all URLs with a dummy string of 23 characters
    const textWithShortenedUrls = text.replace(urlRegex, "a".repeat(23));
    
    return textWithShortenedUrls.length;
}

// Manage circle progress and numbers inside character tracking system
function updateTweetCharacterTracking() {
    const text = tweetTextarea.value;
    const charCount = getTwitterCharacterCount(text);
    const charsRemaining = TWITTER_CHAR_LIMIT - charCount;
    
    // Update count labels
    charCounterNumber.textContent = charsRemaining;
    
    // Calculate progress fraction
    const progress = Math.min(charCount / TWITTER_CHAR_LIMIT, 1);
    const offset = RING_CIRCUMFERENCE - (progress * RING_CIRCUMFERENCE);
    
    // Update progress ring offset
    progressRingCircle.style.strokeDashoffset = offset;
    
    // Stylings based on limits
    charCounterNumber.classList.remove('warning', 'danger');
    progressRingCircle.setAttribute('stroke', '#00f2fe'); // Reset color
    postTweetBtn.disabled = false;
    
    if (charsRemaining < 0) {
        charCounterNumber.classList.add('danger');
        progressRingCircle.setAttribute('stroke', '#ef4444');
        postTweetBtn.disabled = true; // Exceeded limit
    } else if (charsRemaining <= 20) {
        charCounterNumber.classList.add('warning');
        progressRingCircle.setAttribute('stroke', '#f59e0b');
    }
    
    // Update visual preview panel
    updateTweetPreviewText(text);
}

// Render preview in composition box with clickable links
function updateTweetPreviewText(text) {
    if (!text) {
        tweetPreviewText.innerHTML = '<span style="color:#71767b">Preview content will show up here...</span>';
        return;
    }
    
    // Highlight links in preview
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const formatted = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(urlRegex, '<a href="$1" target="_blank">$1</a>')
        .replace(/(#[a-zA-Z0-9_]+)/g, '<span style="color:#1d9bf0">$1</span>')
        .replace((/(@[a-zA-Z0-9_]+)/g), '<span style="color:#1d9bf0">$1</span>');
        
    tweetPreviewText.innerHTML = formatted;
}

// Copy constructed text to clipboard
function copyTweetToClipboard() {
    const text = tweetTextarea.value;
    navigator.clipboard.writeText(text).then(() => {
        showToast('Tweet text copied to clipboard!', 'success');
    }).catch(err => {
        showToast('Could not copy text.', 'error');
    });
}

// Open Twitter web intent to publish the post
function openTwitterIntent() {
    const text = tweetTextarea.value;
    const charCount = getTwitterCharacterCount(text);
    
    if (charCount > TWITTER_CHAR_LIMIT) {
        showToast('Cannot post: Tweet text exceeds character limit!', 'error');
        return;
    }
    
    const encodedText = encodeURIComponent(text);
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
    
    window.open(intentUrl, '_blank');
    showToast('Redirecting to Twitter/X...', 'success');
    closeModal();
}

/* ==========================================================================
   Toast Notification System
   ========================================================================== */
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    // Dynamic icon selection based on alert type
    let iconSvg = '';
    if (type === 'success') {
        iconSvg = `
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--cat-feature)">
                <polyline points="20 6 9 17 4 12" />
            </svg>`;
    } else if (type === 'error') {
        iconSvg = `
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--cat-deprecated)">
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
            </svg>`;
    } else if (type === 'warning') {
        iconSvg = `
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--cat-issue)">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>`;
    }
    
    toast.innerHTML = `
        ${iconSvg}
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Auto-removal timers
    setTimeout(() => {
        toast.classList.add('fade-out');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 3500);
}
