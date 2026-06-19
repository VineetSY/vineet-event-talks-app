# BigQuery Release Notes Hub & Tweet Composer

A premium web application built with Python Flask, HTML5, Vanilla CSS, and JavaScript. It aggregates the Google Cloud BigQuery release notes feed and splits the daily summaries into individual, filterable, and searchable update cards. It includes a custom, high-fidelity Tweet Composer that generates pre-formatted tweets, tracks character counts in real time, and triggers Twitter/X intents for easy sharing.

## Features

- **Automated Update Chunking**: Extracts individual updates (e.g. specific features, issues, or announcements) from a single day's feed entry using BeautifulSoup, making them easy to digest.
- **Smart Tweeting & Templates**: Instantly compose tweets from any update with 4 pre-configured style templates (Punchy, Detailed, Announcement, Minimal).
- **Auto-shortening & Truncation**: Automatically limits the character count to X's 280-character boundary, accounting for the 23-character fixed length of URLs, and appends a trailing ellipsis (`...`) if needed.
- **High-Fidelity Tweet Preview**: Real-time interactive UI mimicking a dark-mode Twitter/X post, updating immediately as you edit.
- **Glowing Visual Metrics**: Dashboard indicators tracking the counts of total updates, features, announcements, and issues/fixes.
- **Category Filters & Searches**: Instant keyboard-based searches and chip-based category filters (Features, Announcements, Issues, Deprecated, etc.).
- **Smart caching & Force Refresh**: Caches the feed response to prevent unnecessary external requests, but supports immediate re-syncing with a visual loading spinner.
- **Modern Dark-Mode Aesthetics**: Features vibrant neon indicators, glassmorphic card layouts, radial glowing grids, and clean responsive grids.

## Prerequisites

- Python 3.12+

## Setup & Running the Application

1. **Activate the Virtual Environment**:
   - On Windows (PowerShell):
     ```powershell
     .venv\Scripts\Activate.ps1
     ```
   - On Linux/macOS:
     ```bash
     source .venv/bin/activate
     ```

2. **Install Dependencies** (already set up in this workspace):
   ```bash
   pip install flask requests feedparser beautifulsoup4
   ```

3. **Start the Flask Server**:
   ```bash
   python app.py
   ```

4. **Open in Browser**:
   Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your web browser.

## File Structure

- [`app.py`](file:///D:/Documents/Projects/AI/bq-release-notes/app.py): Python Flask backend with feed parsing, caching logic, and JSON API routes.
- [`templates/index.html`](file:///D:/Documents/Projects/AI/bq-release-notes/templates/index.html): HTML page with structural layout, metrics, search toolbar, modal compose structure, and custom SVG icons.
- [`static/css/style.css`](file:///D:/Documents/Projects/AI/bq-release-notes/static/css/style.css): Styling guidelines, dark theme palette, glassmorphism, responsive grid, and CSS animations.
- [`static/js/main.js`](file:///D:/Documents/Projects/AI/bq-release-notes/static/js/main.js): Frontend orchestrator running DOM filtering, text searches, live character counter circle, copy commands, and Twitter Web Intent integration.
