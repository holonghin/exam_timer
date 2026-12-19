"""Offline load test for independent timers and projection movement."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

HTML = (Path(__file__).resolve().parents[1] / 'offline.html').as_uri()
PREFIX = 'calculus-exam-timer.v1'
COUNT = 24
DATE = '2026-12-19T09:00:00+08:00'

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    context = browser.new_context(offline=True, viewport={'width': 1280, 'height': 720})
    page = context.new_page()
    failures = []
    page.on('pageerror', lambda error: failures.append(str(error)))
    page.set_default_timeout(5000)
    page.clock.install(time=DATE)
    page.goto(HTML)

    def tap(name):
        page.locator('#'+name).click()

    def cards():
        return page.locator('#home-resume [data-timer-id]')

    def card(title):
        return cards().filter(has=page.get_by_text(title, exact=True))

    def open_card(title):
        card(title).get_by_role('button', name='繼續目前考試').click()

    def announce(text):
        tap('announcement-open')
        page.locator('#announcement-text').fill(text)
        page.locator('#announcement-text').press('Enter')

    def home():
        tap('new-exam')

    # Create one room in the normal UI and resume it after a legacy migration.
    tap('home-quick-exam')
    page.locator('[name=subtitle]').fill('Room A')
    tap('settings-apply')
    tap('manual-start')
    announce('Room A private')
    first = page.evaluate("""prefix => {
      const key = Object.keys(localStorage).find(k => k.startsWith(prefix+'.timer.'));
      const raw = localStorage.getItem(key);
      localStorage.setItem(prefix+'.session.v2', raw);
      localStorage.removeItem(key);
      sessionStorage.removeItem(prefix+'.active');
      return JSON.parse(raw);
    }""", PREFIX)
    page.reload()
    expect(page.locator('#exam-subtitle')).to_have_text('Room A')
    expect(page.locator('#announcement-list')).to_contain_text('Room A private')
    assert page.evaluate("prefix => localStorage.getItem(prefix+'.session.v2') === null", PREFIX)
    home()

    # Create real timer records under different titles and change only one via settings.
    for number in range(1, COUNT):
        tap('home-quick-exam')
        page.locator('[name=subtitle]').fill(f'Room {number}')
        page.locator('[name=pageCount]').fill(str((number-1)%16+1))
        tap('settings-apply')
        home()
    expect(cards()).to_have_count(COUNT)
    open_card('微積分1 · Room 1')
    tap('settings-open')
    expect(page.locator('#reset-setup')).to_be_hidden()
    expect(page.locator('#setup-modes')).to_be_hidden()
    expect(page.locator('#prepare-exam')).to_be_hidden()
    page.locator('[name=subtitle]').fill('Room 1 only')
    tap('settings-apply')
    announce('Room 1 private')
    page.reload()
    expect(page.locator('#exam-subtitle')).to_have_text('Room 1 only')
    expect(page.locator('#announcement-list')).to_contain_text('Room 1 private')
    home()
    open_card('微積分1 · Room A')
    expect(page.locator('#announcement-list')).to_contain_text('Room A private')
    expect(page.locator('#announcement-list')).not_to_contain_text('Room 1 private')
    tap('settings-open')
    expect(page.locator('[name=start]')).to_be_disabled()
    expect(page.locator('[name=extension]')).to_be_enabled()
    expect(page.locator('#shift-group')).to_be_hidden()
    tap('settings-cancel')
    assert page.evaluate("""([key, saved]) => {
      const item = JSON.parse(localStorage.getItem(key+'.timer.'+saved.id));
      return item.session.actualStart === saved.actualStart;
    }""", [PREFIX, first['session']])

    # Seed the maximum number of announcements and long rules in Room A.
    page.evaluate("""([prefix,id]) => {
      const key = prefix + '.timer.' + id;
      const row = JSON.parse(localStorage.getItem(key));
      const long = '請依照監考人員指示並保持安靜。';
      row.config.fixed = [
        {id:'short',from:'admission',until:'end',text:'短規則'},
        {id:'long',from:'admission',until:'end',text:long.repeat(10)},
        {id:'last',from:'admission',until:'end',text:'最後一條'},
        {id:'extra',from:'admission',until:'end',text:long.repeat(7)}
      ];
      row.config.phases.find(p=>p.id==='exam').rules = Array.from({length:24}, (_,i) => ({
        text: (i+1)+' '+long.repeat(3), highlight:i===0
      }));
      row.session.announcements = Array.from({length:100},(_,i)=>({
        id:'stress-'+i, text:'Room A '+i+' '+long.repeat(5)+' $x^2$', pinned:i===10,
        created:Date.now()-5000+i, updated:Date.now()-5000+i
      }));
      localStorage.setItem(key, JSON.stringify(row));
    }""", [PREFIX, first['session']['id']])
    page.reload()
    page.mouse.move(0, 0)
    expect(page.locator('.announcement')).to_have_count(100)
    expect(page.locator('.announcement').first).to_have_class('announcement pinned')
    expect(page.locator('.announcement math')).to_have_count(100)
    expect(page.locator('#fixed-section')).to_have_attribute('data-paged', 'true')
    page.clock.run_for(4200)
    for selector in ['#scroll-viewport', '#announcement-list']:
        assert page.locator(selector).evaluate("el=>el.scrollTop") > 0, selector

    # The first general page is short and the long next page survives a longer wait.
    page.locator('#fixed-section').press('ArrowRight')
    page.locator('#fixed-section').evaluate('el=>el.blur()')
    page.clock.run_for(250)
    start_text=page.locator('#fixed-rules li:visible').first.inner_text()
    assert start_text.startswith('請依照'), start_text
    page.clock.run_for(11000)
    assert page.locator('#fixed-rules li:visible').first.inner_text()==start_text
    page.clock.run_for(26000)
    assert page.locator('#fixed-rules li:visible').first.inner_text()!=start_text

    current = page.locator('#scroll-viewport')
    current.evaluate("""el => {
      el.dispatchEvent(new WheelEvent('wheel'));
      el.scrollTop = el.scrollHeight - el.clientHeight;
    }""")
    page.clock.run_for(5100)
    assert current.evaluate("el=>el.scrollTop") < 3, 'current list should restart at the top'

    page.emulate_media(reduced_motion='reduce')
    positions = page.locator('#scroll-viewport, #announcement-list').evaluate_all("els=>els.map(el=>el.scrollTop)")
    page.clock.run_for(4000)
    assert positions == page.locator('#scroll-viewport, #announcement-list').evaluate_all("els=>els.map(el=>el.scrollTop)")
    expect(page.locator('#fixed-section')).not_to_have_attribute('data-paged', 'true')
    page.emulate_media(reduced_motion='no-preference')

    # A second tab edits a different room. Delete it there without altering the first.
    other = context.new_page()
    other.on('pageerror', lambda error: failures.append(str(error)))
    other.clock.install(time=DATE)
    other.goto(HTML)
    room = other.locator('[data-timer-id]').filter(has_text='Room 1 only')
    room.get_by_role('button', name='繼續目前考試').click()
    expect(other.locator('#announcement-list')).to_contain_text('Room 1 private')
    other.locator('#new-exam').click()
    room.get_by_role('button', name='刪除').click()
    expect(page.locator('#exam-subtitle')).to_have_text('Room A')
    expect(page.locator('.announcement')).to_have_count(100)
    home()
    expect(cards()).to_have_count(COUNT-1)
    page.reload()
    expect(cards()).to_have_count(COUNT-1)
    assert not failures, failures
    print(f'Offline stress passed: {COUNT} timers, 100 announcements, 100 formulas, 24 current rules, 2 tabs.')
    browser.close()
