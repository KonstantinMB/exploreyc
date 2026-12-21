"""End-to-end Playwright smoke & regression suite for ExploreYC.

Run from the repository root:
    backend/venv/bin/python frontend/e2e/smoke.py
"""
import os
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


def wait_for(url: str, timeout: float = 30.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status < 500:
                    return
        except Exception:
            time.sleep(0.3)
    raise RuntimeError(f'Timed out waiting for {url}')


def main() -> None:
    backend_env = os.environ.copy()
    backend_env.pop('DATABASE_URL', None)
    backend = subprocess.Popen(
        [str(ROOT / 'backend/venv/bin/python'), '-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8000'],
        cwd=str(ROOT / 'backend'),
        env=backend_env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    frontend = subprocess.Popen(
        ['npm', 'run', 'dev', '--', '--host', 'localhost', '--port', '5173', '--strictPort'],
        cwd=str(ROOT / 'frontend'),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )

    try:
        wait_for('http://127.0.0.1:8000/api/stats', timeout=30)
        wait_for('http://localhost:5173/', timeout=30)

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={'width': 1440, 'height': 900})
            page = context.new_page()

            errors: list[str] = []
            server_errors: list[str] = []
            page.on('pageerror', lambda err: errors.append(f'{page.url}: {err}'))
            page.on(
                'console',
                lambda msg: errors.append(f'{page.url} console.error: {msg.text}')
                if msg.type == 'error' and 'Failed to load resource' not in msg.text
                else None,
            )
            page.on('response', lambda res: server_errors.append(f'{res.status} {res.url}') if res.status >= 500 else None)

            routes = [
                ('/', 'ExploreYC'),
                ('/database', 'Startup Database'),
                ('/world', 'ExploreYC World'),
                ('/world/c/US', 'United States'),
                ('/terminal', 'Startup Terminal'),
                ('/compare?ids=1,2', 'Compare Startups'),
                ('/mcp', 'ExploreYC MCP'),
                ('/pricing', 'Pricing'),
                ('/advertise', 'Advertise'),
                ('/api-docs', 'API'),
                ('/analytics', 'Insights'),
                ('/hiring', 'Startup Hiring Board'),
                ('/funding', 'Funding'),
                ('/tools', 'Tools'),
                ('/founders', 'For Founders'),
                ('/founders/leaderboard', 'Founder leaderboards'),
                ('/validator', 'Idea Validator'),
                ('/signup', 'Create a developer account'),
            ]

            for path, expected_title_substr in routes:
                page.goto(f'http://localhost:5173{path}', wait_until='networkidle')
                try:
                    page.wait_for_function(
                        '(sub) => document.title.toLowerCase().includes(sub)',
                        arg=expected_title_substr.lower(),
                        timeout=5000,
                    )
                except Exception as exc:
                    raise RuntimeError(
                        f'Title mismatch on {path}: got {page.title()!r}, expected {expected_title_substr!r}, '
                        f'errors={errors}, server_errors={server_errors}'
                    ) from exc
                title = page.title()
                overflow = page.evaluate('document.documentElement.scrollWidth > window.innerWidth + 2')
                assert not title.strip().startswith('—'), f'Broken title on {path}: {title!r}'
                assert not overflow, f'Desktop horizontal overflow on {path}'

            # Terminal interactions: watchlist star + Live signals + Top funded
            page.goto('http://localhost:5173/terminal', wait_until='networkidle')
            page.wait_for_selector('.tm-row')
            page.locator('.tm-row .tm-star').first.click()
            page.get_by_role('button', name='Watchlist (1)').click()
            assert page.locator('.tm-row').count() == 1
            assert page.get_by_text('Live signals').is_visible()
            page.get_by_role('button', name='Top funded').click()
            page.wait_for_timeout(300)

            # MCP page: all tools + client logo tabs (Claude, ChatGPT, Cursor, VS Code)
            page.goto('http://localhost:5173/mcp', wait_until='networkidle')
            mcp_text = page.inner_text('body')
            for tool in [
                'search_companies',
                'get_company',
                'find_competitors',
                'search_founders',
                'get_hiring_companies',
                'get_market_landscape',
                'explore_map',
            ]:
                assert tool in mcp_text, f'Missing tool {tool} on /mcp'
            page.get_by_role('button', name='ChatGPT').click()
            assert 'Settings → Apps' in page.inner_text('body')
            page.get_by_role('button', name='Cursor').click()
            assert 'mcpServers' in page.inner_text('body')
            page.get_by_role('button', name='VS Code').click()
            assert '.vscode/mcp.json' in page.inner_text('body')

            # World copy guard (no betting language)
            page.goto('http://localhost:5173/world', wait_until='networkidle')
            world_text = page.inner_text('body').lower()
            for banned in ['outstake', 'richest', 'no prize, no payout', 'planet is empty']:
                assert banned not in world_text, f'Found banned copy {banned!r} on /world'

            # Dark / light theme toggle
            page.goto('http://localhost:5173/', wait_until='networkidle')
            page.get_by_role('button', name='Toggle theme').click()
            assert page.evaluate('document.documentElement.classList.contains("dark")')
            page.get_by_role('button', name='Toggle theme').click()

            # Mobile viewport check (390x844)
            mobile_ctx = browser.new_context(viewport={'width': 390, 'height': 844})
            mpage = mobile_ctx.new_page()
            mpage.on('pageerror', lambda err: errors.append(f'mobile {mpage.url}: {err}'))
            mobile_routes = ['/', '/database', '/terminal', '/mcp', '/advertise', '/world']
            for path in mobile_routes:
                mpage.goto(f'http://localhost:5173{path}', wait_until='networkidle')
                mpage.wait_for_timeout(300)
                assert not mpage.evaluate('document.documentElement.scrollWidth > window.innerWidth + 2'), (
                    f'Mobile horizontal overflow on {path}'
                )

            browser.close()

        assert not server_errors, f'HTTP 5xx errors: {server_errors}'
        assert not errors, f'Browser errors: {errors}'
        print(f'Playwright smoke suite passed ({len(routes)} desktop routes + {len(mobile_routes)} mobile routes)')
    finally:
        frontend.terminate()
        backend.terminate()
        try:
            frontend.wait(timeout=5)
        except subprocess.TimeoutExpired:
            frontend.kill()
        try:
            backend.wait(timeout=5)
        except subprocess.TimeoutExpired:
            backend.kill()


if __name__ == '__main__':
    main()
