"""Require actual local playback for a selected Calculus 2 / 10–13 configuration."""
from pathlib import Path
import sys
import json
import base64
import re
from playwright.sync_api import sync_playwright
pages = int(sys.argv[1]) if len(sys.argv)>1 else 0
lang = sys.argv[2] if len(sys.argv)>2 else 'zh'
assert 0 <= pages <= 16 and lang in ('zh','en','both')
root = Path(__file__).resolve().parents[1]
file = root / 'offline.html'
official = root / 'src/assets/official'
manifest = json.loads((official / 'manifest.json').read_text(encoding='utf8'))
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(offline=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""window.mediaEvents = [];
    const AudioConstructor = window.Audio;
    window.Audio = function (...args) {
      const instance = new AudioConstructor(...args);
      for (const event of ['playing', 'ended', 'error', 'pause', 'abort']) {
        instance.addEventListener(event, () => mediaEvents.push({
          event, src: instance.src, time: performance.now()
        }));
      }
      return instance;
    };""")
    page.goto(file.as_uri())
    page.locator('#home-quick-exam').click()
    page.locator('[name=title]').fill('微積分2')
    page.locator('[name=titleEn]').fill('Calculus 2')
    page.locator('[name=classes]').fill('10,11,12,13')
    page.locator('[name=pageCount]').fill(str(pages) if pages else '')
    section = page.locator('#details-broadcast')
    if not section.evaluate('d=>d.open'): section.locator('summary').first.click()
    page.locator('[name=paperGroup]').select_option('3')
    page.locator('[name=broadcastLanguage]').select_option(lang)
    button=page.locator('#test-broadcast-audio')
    if lang == 'zh':
        page.locator('[name=broadcastLanguage]').select_option('both')
        assert button.is_disabled()
        page.locator('[name=broadcastLanguage]').select_option('zh')
        for count in range(17):
            page.locator('[name=pageCount]').fill(str(count) if count else '')
            assert button.is_enabled(), count
        page.locator('[name=pageCount]').fill(str(pages) if pages else '')
    assert button.is_enabled(), page.locator('#draft-audio-info').inner_text()
    button.click()
    page.wait_for_function("mediaEvents.some(e => e.event === 'playing')")
    button.click()
    assert '廣播已停止' in page.locator('#test-broadcast-status').inner_text()
    page.evaluate("mediaEvents.length = 0")
    button.click()
    for _ in range(2):
        advance=page.locator('#test-continue')
        advance.wait_for(state='visible', timeout=300000)
        advance.click()
        advance.wait_for(state='hidden')
    page.wait_for_function("document.getElementById('test-broadcast-audio').innerText === '試聽'",timeout=300000)
    events = page.evaluate("mediaEvents")
    sources = {'data:audio/' + ('mpeg' if row['language'] else 'wav') + ';base64,' +
               base64.b64encode((official / row['path']).read_bytes()).decode(): row['id']
               for row in manifest if row['sha256']}
    status = page.locator('#test-broadcast-status').inner_text()
    trace = [(e['event'], sources.get(e['src']), round(e['time'])) for e in events]
    assert '廣播已結束' in status, (status, trace)
    played = [sources[e['src']] for e in events if e['event'] == 'playing']
    ended = [sources[e['src']] for e in events if e['event'] == 'ended']
    assert played == ended
    if lang == 'zh':
        assert played == ['opening', 'welcome-zh', 'bags-zh', 'devices-zh', 'toilet-zh', 'id-zh',
                          'scratch-zh', 'take-seats-zh', 'cover-2-3-zh', 'name-zh', 'wait-zh',
                          f'pages-{pages}-zh', 'leave-zh', 'closing'], played
        name_end = next(e['time'] for e in events if e['event']=='ended' and sources[e['src']]=='name-zh')
        wait_start = next(e['time'] for e in events if e['event']=='playing' and sources[e['src']]=='wait-zh')
        assert 14950 <= wait_start-name_end < 18000, wait_start-name_end
        print(f'Automatic stage transition after {wait_start-name_end:.0f} ms')
    assert not errors, errors
    print('Offline staged recording playback passed:', pages, lang)
    browser.close()
