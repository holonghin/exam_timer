"""Integration smoke test for the generated offline file (Playwright + local Chrome)."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright

file = Path(__file__).resolve().parents[1] / 'offline.html'
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(offline=True, viewport={'width': 1280, 'height': 720})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(4500)
    page.goto(file.as_uri())

    def click(name):
        page.locator('#' + name).click()

    def field(name):
        return page.locator('[name=' + name + ']')

    def visible(name):
        return page.locator('#' + name).is_visible()

    def open_section(name):
        section = page.locator('#details-' + name)
        if not section.evaluate('d=>d.open'):
            section.locator('summary').first.click()

    def simulate(time):
        click('settings-open')
        open_section('advanced')
        date = page.locator('#sim-datetime').input_value().split('T')[0]
        page.locator('#sim-datetime').fill(date + 'T' + time.removesuffix(':00'))
        page.locator('#sim-speed').select_option('0')
        click('sim-start')
        page.locator('#simulation-banner').wait_for(state='visible')

    for choice in ('home-quick-quiz', 'home-create'):
        click(choice)
        assert not visible('details-broadcast')
        assert field('startPolicy').is_visible()
        assert field('pageCount').input_value() == ''
        click('setup-back')
    click('home-quick-exam')
    field('pageCount').fill('8')
    field('classes').fill('03')
    field('language').select_option('both')
    open_section('broadcast')
    assert '01' in page.locator('#draft-audio-info').text_content()
    script = page.locator('#draft-script').text_content()
    assert 'final ten minutes' in script and 'eight pages' in script and 'Classes one to four' in script
    assert 'You may begin now' not in script
    if page.locator('#test-broadcast-audio').is_enabled():
        # Exercise the actual staged broadcast only when the authorized pack exists.
        click('test-broadcast-audio')
        for step in range(2):
            button = page.locator('#test-continue')
            button.wait_for(state='visible', timeout=300000)
            button.click()
            button.wait_for(state='hidden')
        page.wait_for_function("document.getElementById('test-broadcast-audio').innerText === '試聽'", timeout=240000)
        assert '廣播已結束' in page.locator('#test-broadcast-status').inner_text()
        print('Full bilingual speech test passed.')
    else:
        assert '無預錄廣播' in page.locator('#draft-audio-info').inner_text()
        print('Unsupported recording configuration correctly disabled.')
    click('settings-apply')
    assert '8' in page.locator('#exam-statistics').inner_text()
    assert not visible('announcement-form')
    page.keyboard.press('a')
    text = page.locator('#announcement-text')
    text.fill('Note $x^2$')
    text.press('Shift+Enter')
    text.type('Next')
    assert not page.locator('.announcement').count()
    page.locator('#announcement-pin').check()
    text.press('Enter')
    assert page.locator('.announcement.pinned math').count() == 1
    assert not visible('announcement-pin')
    page.locator('.announcement').click()
    text.fill('discard')
    text.press('Escape')
    assert 'discard' not in page.locator('#announcement-list').inner_text()
    page.reload()
    assert page.locator('.announcement.pinned').count() == 1
    page.locator('.announcement').click()
    text.fill('Updated')
    page.locator('#announcement-pin').uncheck()
    text.press('Enter')
    assert not page.locator('.announcement.pinned').count()
    assert 'Updated' in page.locator('.announcement').inner_text()
    page.locator('.announcement').click()
    click('announcement-delete')
    assert not visible('announcement-section')
    simulate('09:03:00')
    click('manual-start')
    simulate('09:42:59')
    assert '09:43' in page.locator('#stage-rules').inner_text()
    page.wait_for_function("document.querySelector('#fixed-section').hasAttribute('data-paged')")
    page_by_rule = lambda: page.locator('#fixed-rules li:not([hidden])').all_text_contents()
    first_page = page_by_rule()
    clock_box = page.locator('#clock-hm').bounding_box()
    page.locator('#fixed-section').press('ArrowRight')
    page.wait_for_function("""first => document.querySelector('#fixed-rules li:not([hidden])').textContent !== first""",arg=first_page[0])
    assert page_by_rule() != first_page and clock_box == page.locator('#clock-hm').bounding_box()
    page.emulate_media(reduced_motion='reduce')
    page.wait_for_function("!document.querySelector('#fixed-section').hasAttribute('data-paged')")
    assert not page.locator('#fixed-rules li[hidden]').count()
    page.emulate_media(reduced_motion='no-preference')
    simulate('09:43:00')
    assert '09:43' not in page.locator('#stage-rules').inner_text()
    simulate('11:22:59')
    assert 'no longer' not in page.locator('#stage-rules').inner_text()
    simulate('11:23:00')
    assert 'no longer' in page.locator('#stage-rules .rule-notice').inner_text()
    click('settings-open')
    assert field('pageCount').input_value() == '8'
    field('extension').fill('10')
    click('settings-apply')
    assert 'no longer' not in page.locator('#stage-rules').inner_text()
    simulate('11:33:00')
    assert 'no longer' in page.locator('#stage-rules .rule-notice').inner_text()
    assert page.locator('#clock-hm').is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.reload()
    assert not visible('simulation-banner')
    print('Passed setup, inline announcements, extension and boundary checks.')
    clips = re.findall(r'data:audio/wav;base64,[A-Za-z0-9+/=]+', file.read_text(encoding='utf8'))
    assert len(clips) == 2
    for clip in clips:
        seconds = page.evaluate("""src=>new Promise((resolve,reject)=>{
          const audio = new Audio(src);
          let started = false;
          audio.onplaying = ()=>started=true;
          audio.onended = ()=>started?resolve(audio.duration):reject(Error('no start'));
          audio.onerror = ()=>reject(Error('audio decode'));
          audio.play().catch(reject);
        })""", clip)
        assert abs(seconds-4)<.02
        print('Offline chime played', seconds)
    assert not errors, errors
    browser.close()
