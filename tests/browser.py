from pathlib import Path
from playwright.sync_api import sync_playwright
from openpyxl import load_workbook

url = 'http://127.0.0.1:8701/'
errors = []


def check():
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url
    assert not errors, errors


def navigate(key):
    if page.is_visible('#menu'):
        page.click('#menu')
    page.click(f'aside a[href="#{key}"]:not(.brand)')
    page.wait_for_url(url + '#' + key)
    check()


def screenshot(name):
    page.evaluate('document.fonts.ready')
    page.evaluate('window.scrollTo(0,0)')
    page.screenshot(path=f'docs/{name}-{width}.png')


def exercise():
    page.goto(url)
    page.wait_for_selector('h1')
    assert 'Приложение на PySide6 реализовано и прошло приёмку' in page.inner_text('main')
    screenshot('about')
    check()
    page.click('.hero .primary')
    page.wait_for_selector('aside', state='attached')
    assert 'PySide6 реализовано и прошло приёмку' in page.inner_text('main')
    screenshot('workspace')
    check()
    for key in ['analytics', 'range', 'promos', 'prices', 'plan', 'workspace', 'sources']:
        navigate(key)
    page.click('#load')
    assert page.locator('details').count() == 10
    for item in page.locator('details').all():
        item.locator('summary').click()
        assert item.locator('tbody tr').count() >= 4
        check()
        item.locator('summary').click()
    for scenario in [0, 1, 2, 3, 4, 5, 6]:
        page.select_option('#mode', str(scenario % 3))
        page.select_option('#scenario', str(scenario))
        check()
        if scenario in (3, 5):
            assert page.is_disabled('#run')
            if scenario == 3:
                continue
            page.click('#replace')
        page.click('#run')
        page.wait_for_selector('#export')
        check()
        assert page.locator('tbody tr').count() == 12
        if scenario == 0:
            screenshot('report')
        for i in range(5):
            page.click(f'[data-tab="{i}"]')
            check()
            if i == 2:
                assert page.locator('tbody tr').count() == (12 if scenario == 1 else 0)
            if i == 3:
                journal = [row.locator('td').all_inner_texts() for row in page.locator('tbody tr').all()]
                assert sum(row[-1] == 'Учтён' for row in journal) == 9
                if scenario == 2:
                    assert journal[0][1:3] == ['Акт 101', '1']
                    assert journal[1][1:3] == ['Акт 101', '2']
                    assert journal[1][-1] == 'Исключён · Дубликат акта'
                    page.locator('.tabs').evaluate("tabs => tabs.scrollIntoView()")
                    page.evaluate("window.scrollBy(0, -85)")
                    page.locator('.scroll').evaluate("box => box.scrollLeft = box.scrollWidth")
                    page.screenshot(path=f'docs/journal-{width}.png')
                if scenario == 4:
                    assert journal[1][-1] == 'Исключён · Служебный документ'
            if i == 4:
                assert ['Без замечаний','Нет цены','Дубликат','','Служебный','использован файл','использован файл'][scenario] in page.inner_text('tbody')
        page.click('[data-tab="1"]')
        page.select_option('#platform','Ozon')
        page.select_option('#shop','Ozon-02')
        page.select_option('#metric','2')
        assert page.locator('tbody tr').count() == 1
        assert 'Ozon-02' in page.inner_text('tbody')
        page.select_option('#platform','WB')
        page.select_option('#metric','1')
        assert page.locator('tbody tr').count() == 5
        with page.expect_download() as download:
            page.click('#export')
        book = load_workbook(download.value.path().open('rb'))
        assert len(book.worksheets) == 7
        exported = list(book['Контроль документов'].values)[1:]
        assert [[str(cell) for cell in row] for row in exported] == journal
        totals = list(book['Сводка'].values)[-1]
        assert totals[1::2] == (755,11,10,int(scenario == 1))
        costs = [180690,2610,3330] if scenario == 1 else [349440,4860,4680]
        for k, cost in enumerate(costs):
            assert str(totals[2+k*2]).startswith(str(cost))
            assert sum(r[-1] for r in list(book.worksheets[k+1].values)[1:] if isinstance(r[-1], int)) == cost
        navigate('sources')
    navigate('stock')
    page.click('#reset')
    page.wait_for_selector('#load')
    assert not page.locator('details').count()
    navigate('about')


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium')
    print(browser.version, flush=True)
    for width, height in [(360,800),(768,1024),(1440,1000)]:
        page = browser.new_page(viewport=dict(width=width,height=height))
        page.set_default_timeout(4000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: None if r.url.startswith((url,'blob:')) else errors.append(r.url))
        page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
        exercise()
        print(width, 'OK', flush=True)
        page.close()
    browser.close()
