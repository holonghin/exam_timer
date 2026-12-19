"""Verify what the simulation does with audio disabled and enabled, offline."""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
official = root / 'src/assets/official'
scripts = [
    'opening', 'welcome-zh', 'bags-zh', 'devices-zh', 'toilet-zh', 'id-zh', 'scratch-zh', 'take-seats-zh',
    'cover-2-3-zh', 'name-zh', 'wait-zh', 'pages-16-zh', 'leave-zh', 'closing'
]
sources = {}
for asset in scripts:
    chime = asset in ('opening', 'closing')
    data = (official / (asset + ('.wav' if chime else '.mp3'))).read_bytes()
    sources['data:audio/' + ('wav' if chime else 'mpeg') + ';base64,' + base64.b64encode(data).decode()] = asset

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(offline=True, viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script("""const NativeAudio = window.Audio;
    window.simEvents = [];
    window.Audio = function (...args) {
      const audio = new NativeAudio(...args);
      for (const event of ['playing','ended','pause','error']) {
        audio.addEventListener(event, () => simEvents.push([event, audio.src, performance.now()]));
      }
      return audio;
    };""")
    page.goto((root / 'offline.html').as_uri())

    def tap(id):
        page.locator('#'+id).click()

    def field(name):
        return page.locator(f'[name={name}]')

    def jump(with_audio):
        tap('settings-open')
        page.locator('#details-advanced summary').click()
        page.locator('#sim-speed').select_option('0')
        page.locator('#sim-audio').set_checked(with_audio)
        page.get_by_role('button', name='跳到廣播時間', exact=True).click()

    tap('home-quick-exam')
    # Keep the real room outside its broadcast window.
    field('date').fill('2026-12-31')
    field('title').fill('微積分2')
    field('titleEn').fill('Calculus 2')
    field('pageCount').fill('16')
    page.locator('#details-broadcast > summary').click()
    field('paperGroup').select_option('3')
    field('broadcastLanguage').select_option('zh')
    tap('settings-apply')

    jump(False)
    expect(page.locator('#broadcast-status')).to_contain_text('模擬已到廣播時間')
    assert page.evaluate("simEvents.length") == 0
    jump(True)
    page.wait_for_function("simEvents.some(([kind])=>kind==='playing')")
    for checkpoint in ['take-seats-zh', 'cover-2-3-zh']:
        advance = page.locator('#broadcast-continue')
        advance.wait_for(state='visible', timeout=120000)
        last_ended = page.evaluate("simEvents.filter(([event])=>event==='ended').at(-1)[1]")
        assert sources[last_ended] == checkpoint
        advance.click()
        advance.wait_for(state='hidden')
    page.wait_for_function("src => simEvents.some(([event, value]) => event === 'ended' && value === src)",
                           arg=next(src for src,asset in sources.items() if asset=='name-zh'), timeout=30000)
    expect(page.locator('#broadcast-status')).to_have_text('')
    expect(page.locator('#broadcast-continue')).to_be_hidden()
    expect(page.locator('.rules-card')).not_to_contain_text('儘速入座')
    expect(page.locator('.app-shell')).not_to_contain_text('15 秒')
    expect(page.locator('#broadcast-status')).to_contain_text('廣播已結束', timeout=90000)
    events = [(event, sources.get(src), time) for event,src,time in page.evaluate("simEvents")]
    assert [asset for event,asset,_ in events if event=='playing'] == scripts, events
    assert [asset for event,asset,_ in events if event=='ended'] == scripts, events
    delay = next(t for e,a,t in events if e=='playing' and a=='wait-zh') - next(t for e,a,t in events if e=='ended' and a=='name-zh')
    assert 14950 <= delay < 18000, delay
    tap('sim-exit')
    assert page.evaluate("""() => {
      const id = sessionStorage.getItem('calculus-exam-timer.v1.active');
      const row = JSON.parse(localStorage.getItem('calculus-exam-timer.v1.timer.'+id));
      return row.session.broadcast === null && row.session.actualStart === null;
    }""")
    assert not errors, errors
    print(f'Offline simulation passed: {len(scripts)} actual clips, two Continue actions, hidden {delay:.0f} ms wait, live room unaffected.')
    browser.close()
