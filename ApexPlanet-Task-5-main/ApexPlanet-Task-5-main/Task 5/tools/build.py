# Production Bundler and Minifier Script
# Combines and compresses assets to optimize loading speeds and reduce HTTP requests.

import os
import re
import shutil

WORKSPACE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST_DIR = os.path.join(WORKSPACE_DIR, 'dist')

def minify_css(css_content):
    # Remove comments
    css = re.sub(r'/\*.*?\*/', '', css_content, flags=re.DOTALL)
    # Remove extra spaces around selectors/rules
    css = re.sub(r'\s+', ' ', css)
    css = re.sub(r'\s*([\{\}:;])\s*', r'\1', css)
    # Remove trailing semicolons
    css = css.replace(';}', '}')
    return css.strip()

def minify_js(js_content):
    # Remove single line comments (but exclude URLs inside quotes/regex)
    # A simple but safe regex for single-line comments:
    # Match double slash only if it is not preceded by a colon or quote
    js = re.sub(r'(?<!:|")//.*?\n', '\n', js_content)
    # Remove multi-line comments
    js = re.sub(r'/\*.*?\*/', '', js, flags=re.DOTALL)
    # Remove double blank lines
    js = re.sub(r'\n\s*\n', '\n', js)
    return js.strip()

def build():
    print("--- Starting Production Bundler & Optimization ---")
    
    # Create dist folder structure if not exist
    os.makedirs(DIST_DIR, exist_ok=True)
    os.makedirs(os.path.join(DIST_DIR, 'css'), exist_ok=True)
    os.makedirs(os.path.join(DIST_DIR, 'js'), exist_ok=True)

    # 1. Compress CSS
    src_css_path = os.path.join(WORKSPACE_DIR, 'css', 'app.css')
    if os.path.exists(src_css_path):
        with open(src_css_path, 'r', encoding='utf-8') as f:
            css_raw = f.read()
        css_min = minify_css(css_raw)
        with open(os.path.join(DIST_DIR, 'css', 'app.min.css'), 'w', encoding='utf-8') as f:
            f.write(css_min)
        print(f"[OK] Optimized CSS: app.css ({len(css_raw)} bytes) -> app.min.css ({len(css_min)} bytes)")

    # 2. Bundle & Compress JavaScript
    js_files = ['parser.js', 'analyzer.js', 'ai-engine.js', 'app.js']
    combined_js = ""
    total_raw_bytes = 0
    
    for filename in js_files:
        filepath = os.path.join(WORKSPACE_DIR, 'js', filename)
        if os.path.exists(filepath):
            with open(filepath, 'r', encoding='utf-8') as f:
                content = f.read()
            total_raw_bytes += len(content)
            # Minify single file content
            combined_js += f"\n/* File: {filename} */\n" + minify_js(content) + "\n"
        else:
            print(f"[WARN] Warning: {filename} not found.")

    with open(os.path.join(DIST_DIR, 'js', 'app.min.js'), 'w', encoding='utf-8') as f:
        f.write(combined_js.strip())
    print(f"[OK] Bundled & Optimized JS: {len(js_files)} files ({total_raw_bytes} bytes) -> app.min.js ({len(combined_js)} bytes)")

    # 3. Create dist/index.html with updated references
    src_html_path = os.path.join(WORKSPACE_DIR, 'index.html')
    if os.path.exists(src_html_path):
        with open(src_html_path, 'r', encoding='utf-8') as f:
            html = f.read()

        # Update CSS Reference
        html = html.replace('<link rel="stylesheet" href="css/app.css">', 
                            '<link rel="stylesheet" href="css/app.min.css">')

        # Replace development scripts with the single bundled min.js file
        dev_scripts_pattern = r'<!-- App Custom Scripts -->.*?<script src="js/app.js"></script>'
        # Replace the individual script tags with the bundle
        scripts_replacement = (
            '<!-- Production Bundled Script -->\n  '
            '<script src="js/app.min.js"></script>'
        )
        # Using regex to clean out scripts
        html = re.sub(
            r'<script src="js/parser.js"></script>\s*<script src="js/analyzer.js"></script>\s*<script src="js/ai-engine.js"></script>\s*<script src="js/app.js"></script>',
            '<script src="js/app.min.js"></script>',
            html
        )

        with open(os.path.join(DIST_DIR, 'index.html'), 'w', encoding='utf-8') as f:
            f.write(html)
        print("[OK] Generated production-ready index.html under /dist")
        
    print("\n--- Optimization Complete! Production assets built under /dist ---")

if __name__ == '__main__':
    build()
