from flask import Flask, jsonify, render_template, request
import feedparser
from bs4 import BeautifulSoup
import re
import os
import json
import time
import calendar
import requests

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "feed_cache.json"
CACHE_DURATION = 3600  # Cache duration in seconds (1 hour)

def fetch_and_parse_feed():
    """Fetches the RSS/Atom feed and parses it into individual updates."""
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        if response.status_code != 200:
            raise Exception(f"Failed to fetch XML feed, status code: {response.status_code}")
        
        feed = feedparser.parse(response.content)
    except Exception as e:
        print(f"Error fetching feed: {e}")
        # Try returning cache on network failure
        if os.path.exists(CACHE_FILE):
            with open(CACHE_FILE, 'r') as f:
                cache_data = json.load(f)
                return cache_data.get('updates', []), True, cache_data.get('last_updated', 0)
        raise e

    updates = []
    for entry in feed.entries:
        date_str = entry.get('title', 'Unknown Date')
        entry_link = entry.get('link', '')
        
        # Parse timestamp for sorting
        updated_ts = None
        if 'updated_parsed' in entry and entry.updated_parsed:
            updated_ts = calendar.timegm(entry.updated_parsed)
        
        content_value = ""
        if 'content' in entry and entry.content:
            content_value = entry.content[0].value
        elif 'summary' in entry:
            content_value = entry.summary
            
        if not content_value:
            continue
            
        soup = BeautifulSoup(content_value, 'html.parser')
        headers = soup.find_all('h3')
        
        if not headers:
            # Fallback if no h3 sections
            text_content = soup.get_text().strip()
            text_content = re.sub(r'\s+', ' ', text_content).strip()
            updates.append({
                'date': date_str,
                'timestamp': updated_ts,
                'category': 'General',
                'html': content_value,
                'text': text_content,
                'link': entry_link,
                'id': entry.get('id', '')
            })
        else:
            for header in headers:
                category = header.get_text().strip()
                sibling = header.next_sibling
                sibling_htmls = []
                sibling_texts = []
                
                while sibling and sibling.name != 'h3':
                    if sibling.name:
                        # Convert absolute link format if they are relative (just in case)
                        sibling_htmls.append(str(sibling))
                        sibling_texts.append(sibling.get_text().strip())
                    sibling = sibling.next_sibling
                    
                html_content = "".join(sibling_htmls)
                text_content = " ".join(sibling_texts)
                text_content = re.sub(r'\s+', ' ', text_content).strip()
                
                # Create a unique ID for this update card
                update_id = f"{entry.get('id', '')}#{category.lower().replace(' ', '-')}"
                
                updates.append({
                    'date': date_str,
                    'timestamp': updated_ts,
                    'category': category,
                    'html': html_content,
                    'text': text_content,
                    'link': entry_link,
                    'id': update_id
                })
                
    # Save the parsed updates into the cache
    last_updated = time.time()
    cache_data = {
        'last_updated': last_updated,
        'updates': updates
    }
    
    with open(CACHE_FILE, 'w') as f:
        json.dump(cache_data, f)
        
    return updates, False, last_updated

@app.route('/')
def index():
    """Renders the main page."""
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    """API endpoint to get release notes. Supports cache and manual refresh."""
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    cache_exists = os.path.exists(CACHE_FILE)
    use_cache = False
    last_updated = 0
    
    if cache_exists and not force_refresh:
        try:
            with open(CACHE_FILE, 'r') as f:
                cache_data = json.load(f)
                last_updated = cache_data.get('last_updated', 0)
                if time.time() - last_updated < CACHE_DURATION:
                    use_cache = True
        except Exception:
            pass
            
    if use_cache:
        with open(CACHE_FILE, 'r') as f:
            cache_data = json.load(f)
            return jsonify({
                'source': 'cache',
                'last_updated': last_updated,
                'updates': cache_data.get('updates', [])
            })
            
    try:
        updates, fallback_used, update_time = fetch_and_parse_feed()
        return jsonify({
            'source': 'cache_fallback' if fallback_used else 'network',
            'last_updated': update_time,
            'updates': updates
        })
    except Exception as e:
        return jsonify({
            'error': str(e),
            'updates': []
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
