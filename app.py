import time
import re
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

FEED_URLS = [
    "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml",
    "https://cloud.google.com/feeds/bigquery-release-notes.xml"
]

# Simple in-memory cache
CACHE_DURATION = 300  # 5 minutes in seconds
cache = {
    "data": None,
    "last_fetched": 0
}

def clean_text_with_spaces(element):
    """Extract text from a BeautifulSoup element preserving spaces around inline links/tags."""
    if not element:
        return ""
    # Clone element to avoid mutating original
    soup_clone = BeautifulSoup(str(element), 'html.parser')
    for tag in soup_clone.find_all(['a', 'code', 'strong', 'em', 'span']):
        if tag.string:
            tag.string = f" {tag.string.strip()} "
    text = soup_clone.get_text()
    # Normalize whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_atom_feed(xml_content):
    """Parse Atom XML feed into structured release note items."""
    try:
        tree = ET.fromstring(xml_content)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        entries = tree.findall('atom:entry', ns)
        
        feed_title = tree.find('atom:title', ns)
        feed_title_text = feed_title.text if feed_title is not None else "BigQuery Release Notes"
        
        feed_updated = tree.find('atom:updated', ns)
        feed_updated_text = feed_updated.text if feed_updated is not None else ""
        
        items = []
        categories = set()
        
        item_counter = 1
        for entry in entries:
            title = entry.find('atom:title', ns)
            date_str = title.text.strip() if title is not None else "Unknown Date"
            
            updated = entry.find('atom:updated', ns)
            updated_str = updated.text.strip() if updated is not None else ""
            
            link_el = entry.find('atom:link', ns)
            entry_link = link_el.attrib.get('href', '') if link_el is not None else ''
            
            entry_id = entry.find('atom:id', ns)
            raw_id = entry_id.text.strip() if entry_id is not None else f"item-{item_counter}"
            
            content_el = entry.find('atom:content', ns)
            raw_html = content_el.text if content_el is not None else ""
            
            soup = BeautifulSoup(raw_html, 'html.parser')
            
            # Make sure links in HTML open in new tabs with target="_blank"
            for a in soup.find_all('a'):
                a['target'] = '_blank'
                a['rel'] = 'noopener noreferrer'
                # Ensure relative Google links become absolute if needed
                if a.get('href', '').startswith('/'):
                    a['href'] = f"https://docs.cloud.google.com{a['href']}"

            h3_tags = soup.find_all('h3')
            
            if h3_tags:
                for idx, h3 in enumerate(h3_tags):
                    category = h3.get_text(strip=True)
                    categories.add(category)
                    
                    siblings = []
                    for sib in h3.next_siblings:
                        if sib.name == 'h3':
                            break
                        siblings.append(str(sib))
                        
                    html_body = ''.join(siblings).strip()
                    if not html_body:
                        continue
                        
                    body_soup = BeautifulSoup(html_body, 'html.parser')
                    text_summary = clean_text_with_spaces(body_soup)
                    
                    item_id = f"{raw_id}-{idx+1}"
                    
                    items.append({
                        "id": item_id,
                        "date": date_str,
                        "updated_iso": updated_str,
                        "category": category,
                        "html": html_body,
                        "text": text_summary,
                        "link": entry_link
                    })
                    item_counter += 1
            else:
                text_summary = clean_text_with_spaces(soup)
                category = "General"
                categories.add(category)
                items.append({
                    "id": raw_id,
                    "date": date_str,
                    "updated_iso": updated_str,
                    "category": category,
                    "html": str(soup),
                    "text": text_summary,
                    "link": entry_link
                })
                item_counter += 1
                
        return {
            "title": feed_title_text,
            "feed_updated": feed_updated_text,
            "last_fetched": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()),
            "count": len(items),
            "categories": sorted(list(categories)),
            "items": items
        }
    except Exception as e:
        print(f"Error parsing Atom feed: {e}")
        raise e

def fetch_feed():
    """Fetch feed from primary or secondary URL."""
    last_error = None
    for url in FEED_URLS:
        try:
            req = urllib.request.Request(
                url, 
                headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BigQueryReleaseNotesApp/1.0'}
            )
            with urllib.request.urlopen(req, timeout=12) as response:
                content = response.read().decode('utf-8')
                return parse_atom_feed(content)
        except Exception as e:
            print(f"Failed to fetch from {url}: {e}")
            last_error = e
            
    raise Exception(f"Unable to fetch release notes feed: {last_error}")

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes', methods=['GET'])
def get_release_notes():
    force = request.args.get('force', 'false').lower() == 'true'
    now = time.time()
    
    if force or cache["data"] is None or (now - cache["last_fetched"]) > CACHE_DURATION:
        try:
            feed_data = fetch_feed()
            cache["data"] = feed_data
            cache["last_fetched"] = now
            return jsonify({"success": True, "cached": False, "data": feed_data})
        except Exception as e:
            if cache["data"] is not None:
                # Return stale cache with warning if network fetch fails
                return jsonify({
                    "success": True,
                    "cached": True,
                    "stale": True,
                    "warning": f"Could not refresh live feed: {str(e)}",
                    "data": cache["data"]
                })
            return jsonify({"success": False, "error": str(e)}), 500
    else:
        return jsonify({"success": True, "cached": True, "data": cache["data"]})

@app.route('/api/refresh', methods=['POST'])
def force_refresh():
    try:
        feed_data = fetch_feed()
        cache["data"] = feed_data
        cache["last_fetched"] = time.time()
        return jsonify({"success": True, "data": feed_data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == '__main__':
    print("Starting BigQuery Release Notes App on http://127.0.0.1:5000")
    app.run(debug=True, host='127.0.0.1', port=5000)
