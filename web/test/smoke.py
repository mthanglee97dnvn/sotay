"""Smoke test against the mock build: python3 test/smoke.py <base-url>  (serve dist-mock at the root)."""
import json, sys, datetime, os
from playwright.sync_api import sync_playwright, expect

if len(sys.argv) > 1: BASE = sys.argv[1]
else:  # serve dist-mock ourselves
    import threading, functools, http.server, os
    root = os.path.join(os.path.dirname(__file__), '..', 'dist-mock')
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=root))
    srv.RequestHandlerClass.log_message = lambda *a: None
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f'http://127.0.0.1:{srv.server_port}/'
TODAY = datetime.date(2026, 11, 17)
def d(n): return (TODAY + datetime.timedelta(days=n)).isoformat()
def W(id, **k): return (f'orgs/mthanglee/weddings/{id}', {'kind': 'Cưới', 'bride': 'Lan', 'groom': 'Minh', 'date': d(10), 'hasVideo': True, 'consultDone': False,
    'photo': {'link': '', 'history': []}, 'video': {'link': '', 'history': []}, 'times': {}, 'channel': {'kind': 'fanpage', 'url': ''}, 'coupleKey': '', 'notes': '', **k})
_FX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures')
FROZEN = json.load(open(os.path.join(_FX, 'contract-frozen.json')))
STUDIO_SIG = 'data:image/png;base64,' + __import__('base64').b64encode(open(os.path.join(_FX, 'studio-sig.png'), 'rb').read()).decode()
SEED = dict([
    ('orgs/mthanglee', {'admin': 'admin@test.vn', 'roles': {'vo@test.vn': 'editor', 'xem@test.vn': 'viewer'}, 'consultLeadDays': 45}),
    W('a', bride='Ngọc Ánh', groom='Hoàng Phúc', date=d(0), kind='Đính hôn', coupleKey='ngoc anh|hoang phuc'),
    W('long', bride='Nguyễn Thị Thanh Hương', groom='Trần Đình Quang Huy', date=d(5), consultDone=True),
    W('late', bride='Bảo Trân', groom='Minh Khoa', date=d(-15), photo={'link': 'https://photos/A', 'history': []}),
    W('late2', bride='Hồng Nhung', groom='Văn Tài', date=d(-14), hasVideo=False, photo={'link': 'https://photos/B', 'history': []}),
    ('invites/APPLIEDtokenAPPLIEDtokenAPPLIE', {'org': 'mthanglee', 'weddingId': 'a', 'kind': 'Đính hôn', 'status': 'applied', 'seen': True, 'appliedAt': 1, 'answers': {'bride': 'Ánh', 'groom': 'Phúc', 'phoneGroom': '0905', 'date': '2026-12-01', 'addrGroom': 'X'}}),
    ('invites/WEDtokenWEDtokenWEDtokenWED12345', {'org': 'mthanglee', 'weddingId': 'a', 'kind': 'Cưới', 'status': 'open', 'seen': True, 'answers': {}}),
    ('invites/OPENtokenOPENtokenOPENtoken12345', {'org': 'mthanglee', 'weddingId': 'a', 'kind': 'Tiệc báo hỷ', 'status': 'open', 'seen': True, 'answers': {}}),
    ('invites/HPtokenHPtokenHPtokenHPtoken1234', {'org': 'mthanglee', 'kind': 'Hôn phối', 'status': 'open', 'seen': True, 'answers': {}}),
    ('contracts/SIGNtokenSIGNtokenSIGNtoken12345', {'org': 'mthanglee', 'weddingId': 'long', 'frozen': FROZEN, 'hash': 'ab' * 32, 'studioSig': STUDIO_SIG, 'status': 'sent', 'sentAt': 1765177200000}),
    ('contracts/VOIDtokenVOIDtokenVOIDtoken12345', {'org': 'mthanglee', 'weddingId': 'long', 'frozen': FROZEN, 'hash': 'ab' * 32, 'studioSig': STUDIO_SIG, 'status': 'void', 'sentAt': 1765177200000}),
])
fails = []
def check(name, fn):
    try: fn(); print('ok  ', name)
    except Exception as e:
        fails.append(name); print('FAIL', name, '-', (str(e).splitlines() or [repr(e)])[0])
        if os.environ.get('SMOKE_TB'): import traceback; traceback.print_exc()

# Local runs often cannot reach Google Fonts; layout checks must measure the real wide Archivo (CI loads it from Google).
# Point SMOKE_ARCHIVO_DIR at @fontsource-variable/archivo/files to get the same widths offline.
import os, base64
FONT_CSS = ''
if os.environ.get('SMOKE_ARCHIVO_DIR'):
    D = os.environ['SMOKE_ARCHIVO_DIR'].rstrip('/') + '/'
    FONT_CSS = ''.join(f"@font-face{{font-family:'Archivo';src:url(data:font/woff2;base64,{base64.b64encode(open(D + f'archivo-{sub}-wdth-normal.woff2', 'rb').read()).decode()}) format('woff2');font-weight:100 900;font-stretch:62% 125%}}" for sub in ['latin', 'latin-ext', 'vietnamese'])
    # Be Vietnam Pro sits next to it (@fontsource/be-vietnam-pro): its digits are not all the same width.
    BV = D + '../../../@fontsource/be-vietnam-pro/files/'
    if os.path.isdir(BV):
        FONT_CSS += ''.join(f"@font-face{{font-family:'Be Vietnam Pro';src:url(data:font/woff2;base64,{base64.b64encode(open(BV + f'be-vietnam-pro-{sub}-{w}-normal.woff2', 'rb').read()).decode()}) format('woff2');font-weight:{w}}}" for sub in ['latin', 'vietnamese'] for w in [400, 500, 600, 700] if os.path.exists(BV + f'be-vietnam-pro-{sub}-{w}-normal.woff2'))
with sync_playwright() as p:
    b = p.chromium.launch()
    if FONT_CSS:
        _np = b.new_page
        def _new_page(*a, **k):
            pg = _np(*a, **k); pg.route('**/fonts.googleapis.com/**', lambda r: r.fulfill(body=FONT_CSS, content_type='text/css')); return pg
        b.new_page = _new_page
    def page(user, tab='upcoming', path=''):
        pg = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
        pg.errors = []
        pg.on('pageerror', lambda e: pg.errors.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and pg.errors.append(m.text))
        pg.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        pg.add_init_script(f"window.__SEED={json.dumps(SEED)}; window.__USER={json.dumps({'email': user} if user else None)}; localStorage.setItem('sotay2-tab', '{tab}')")
        pg.goto(BASE + path)
        return pg

    pg = page('vo@test.vn')
    check('Sắp tới shows chips', lambda: expect(pg.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible())
    def sibling():
        pg.get_by_text('Ngọc Ánh & Hoàng Phúc').first.click()
        pg.get_by_role('button', name='Thêm lễ khác cho cặp này').click()
        expect(pg.get_by_label('Tên cô dâu')).to_have_value('Ngọc Ánh')
        pg.get_by_label('Loại lễ').select_option('Cưới')
        pg.get_by_label('Ngày tổ chức').fill(d(30))
        pg.get_by_role('button', name='Lưu').click()
        expect(pg.get_by_text('Lễ khác của cặp này')).to_be_visible()
        expect(pg.locator('.sheet .list .item')).to_have_count(1)  # the đính hôn shows under the new cưới
    check('add a second ceremony for the same couple', sibling)
    pg.get_by_role('button', name='Đóng').click()
    def no_store():
        labels = pg.locator('.nav button').evaluate_all("bs => bs.map(b => b.getAttribute('aria-label') || b.innerText.trim())")
        assert labels == ['Sắp tới', 'Việc', 'Thợ', 'Báo giá', 'Thêm'], labels  # editor: no Chấm công
        expect(pg.get_by_role('button', name='Giao trễ')).to_have_count(0)
        expect(pg.locator('.navbadge:not(.info)')).to_have_count(0)
    check('no Kho tab, no Giao trễ filter, no late badge', no_store)
    def old_store_tab():
        o = page('vo@test.vn', tab='store')
        expect(o.get_by_role('heading', name='Lịch cưới')).to_be_visible()
        o.close()
    check('a saved Kho tab from an older version opens Sắp tới', old_store_tab)
    def stale_save():
        pg.get_by_role('button', name='Sắp tới').click()
        pg.get_by_role('button', name='Xem 2 lễ đã qua').click()
        pg.get_by_text('Bảo Trân & Minh Khoa').first.click()
        # someone else saves a new link while the sheet is open
        pg.evaluate("() => { const k='orgs/mthanglee/weddings/late'; const w=window.__store.get(k); window.__store.set(k, {...w, photo: {link: 'https://photos/NEW', history: []}}); window.__notify() }")
        pg.get_by_label('Ghi chú').fill('Ghi chú mới')
        pg.get_by_role('button', name='Lưu').click()
        w = pg.evaluate("() => window.__store.get('orgs/mthanglee/weddings/late')")
        assert w['photo']['link'] == 'https://photos/NEW', w['photo']
        assert w['notes'] == 'Ghi chú mới'
        pg.get_by_role('button', name='Đóng').click()
    check('saving a profile keeps changes made by others', stale_save)
    def fab_menu():
        pg.get_by_role('button', name='Sắp tới').click()
        for item, sheet in [('Thêm việc', 'Thêm việc'), ('Gửi phiếu cho khách', 'Gửi phiếu cho khách'), ('Thêm lễ', 'Thêm lễ mới')]:
            pg.get_by_role('button', name='Thêm mới').click()
            pg.locator('.fabmenu').get_by_role('button', name=item, exact=True).click()
            expect(pg.get_by_role('dialog', name=sheet)).to_be_visible()
            pg.get_by_role('dialog').get_by_role('button', name='Đóng').click()
            pg.once('dialog', lambda d: d.accept())
    check('+ menu items open their sheets', fab_menu)
    check('editor page has no errors', lambda: (_ for _ in ()).throw(AssertionError(pg.errors)) if pg.errors else None)

    v = page('xem@test.vn')
    check('viewer has no + button', lambda: (expect(v.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible(), expect(v.locator('.fab')).to_have_count(0)))
    def viewer_ro():
        v.get_by_text('Ngọc Ánh & Hoàng Phúc').first.click()
        expect(v.get_by_label('Tên cô dâu')).to_be_disabled()
        expect(v.get_by_role('button', name='Lưu')).to_have_count(0)
    check('viewer profile is read-only', viewer_ro)

    s = page('stranger@test.vn')
    check('stranger sees not-invited screen', lambda: expect(s.get_by_text('Bạn chưa được mời')).to_be_visible())

    f = page(None, path='form.html#OPENtokenOPENtokenOPENtoken12345')
    def form():
        expect(f.get_by_role('heading', name='Thông tin buổi tiệc')).to_be_visible()
        expect(f.get_by_label('Địa chỉ nhà gái')).to_have_count(0)
        f.get_by_label('Giờ đón khách tại nhà hàng').click(); f.keyboard.type('17:00')
        expect(f.get_by_label('Giờ cô dâu cần makeup xong')).to_have_value('15:30')
        f.get_by_label('Giờ đón khách tại nhà hàng').fill('11:00')
        expect(f.get_by_label('Giờ cô dâu cần makeup xong')).to_have_value('09:30')
        for lab, val in [('Tên cô dâu', 'Mỹ Linh'), ('Tên chú rể', 'Đức Anh'), ('Số điện thoại chú rể', '0905'), ('Ngày tổ chức', '2027-02-15'), ('Địa chỉ nhà hàng', 'Sảnh Ruby')]:
            f.get_by_label(lab).fill(val)
        f.get_by_role('button', name='Gửi cho mình').click()
        expect(f.get_by_role('heading', name='Đã gửi, cảm ơn hai bạn!')).to_be_visible()
        assert not f.errors, f.errors
    check('public Tiệc báo hỷ form submits', form)

    import re
    ANH_EM = re.compile(r'(^|[\s,.!])(anh|em)(?=[\s,.!?]|$)', re.I | re.M)
    def client_copy():
        g = page(None, path='form.html#OPENtokenOPENtokenOPENtoken12345')
        expect(g.get_by_role('heading', name='Thông tin buổi tiệc')).to_be_visible()
        g.get_by_role('button', name='Gửi cho mình').click()
        txt = g.locator('main').inner_text()
        assert not ANH_EM.search(txt), ANH_EM.search(txt).group(0)
    check('client form speaks mình/bạn', client_copy)

    def client_mass():
        g = page(None, path='form.html#HPtokenHPtokenHPtokenHPtoken1234')
        expect(g.get_by_role('heading', name='Thông tin lễ hôn phối')).to_be_visible()
        expect(g.get_by_label('Tên và địa chỉ nhà thờ / giáo xứ')).to_be_visible()
        expect(g.get_by_label('Địa chỉ nhà trai')).to_have_count(0)
        expect(g.get_by_label('Địa chỉ nhà hàng')).to_have_count(0)
        g.get_by_label('Giờ cử hành thánh lễ hôn phối').fill('9h'); g.get_by_label('Giờ cử hành thánh lễ hôn phối').blur()
        expect(g.get_by_label('Giờ ekip có mặt tại nhà thờ')).to_have_value('07:15')
        expect(g.get_by_label('Giờ cô dâu và gia đình cần có mặt tại nhà thờ')).to_have_value('07:30')
        g.screenshot(path='/tmp/hp-form.png', full_page=True)
        assert not g.errors, g.errors
    check('Hôn phối form asks for the church and works out the church times', client_mass)
    def sign_contract():
        g = page(None, path='hop-dong.html#SIGNtokenSIGNtokenSIGNtoken12345')
        expect(g.get_by_role('heading', level=1)).to_have_text('Hợp đồng chụp ảnh')
        expect(g.get_by_text('Trọn gói ngày cưới nâng cao').first).to_be_visible()
        btn = g.get_by_role('button', name='Ký và gửi hợp đồng')
        expect(btn).to_be_disabled()
        g.get_by_label('Họ tên người ký').fill('Phan Bùi Trung Anh')
        g.get_by_label('Mình đã đọc kỹ và đồng ý với nội dung hợp đồng').check()
        expect(btn).to_be_disabled()
        box = g.locator('.signpad-box canvas'); box.scroll_into_view_if_needed(); bb = box.bounding_box()
        g.mouse.move(bb['x'] + 30, bb['y'] + 100); g.mouse.down()
        for i in range(40): g.mouse.move(bb['x'] + 30 + i * 7, bb['y'] + 100 + 30 * ((-1) ** i) * (i % 5) / 5, steps=1)
        g.mouse.up()
        expect(btn).to_be_enabled()
        btn.click()
        expect(g.get_by_role('heading', level=1)).to_have_text('Đã ký hợp đồng')
        expect(g.get_by_role('button', name='Tải hợp đồng (PDF)')).to_be_visible()
        st = g.evaluate("window.__store.get('contracts/SIGNtokenSIGNtokenSIGNtoken12345')")
        assert st['status'] == 'signed' and st['clientName'] == 'Phan Bùi Trung Anh' and st['clientSig'].startswith('data:image/png;base64,'), st['status']
        txt = g.locator('header.brand').inner_text()  # the contract itself quotes names like "Trung Anh"
        assert not ANH_EM.search(txt), ANH_EM.search(txt).group(0)
        with g.expect_download() as dl: g.get_by_role('button', name='Tải hợp đồng (PDF)').click()
        assert dl.value.suggested_filename.endswith('.pdf'), dl.value.suggested_filename
        dl.value.save_as('/tmp/hd/smoke-signed.pdf')
        assert not g.errors, g.errors
        g.close()
    check('client reads, signs and downloads the contract PDF', sign_contract)

    def void_contract():
        g = page(None, path='hop-dong.html#VOIDtokenVOIDtokenVOIDtoken12345')
        expect(g.get_by_text('đã được thay bằng bản mới')).to_be_visible()
        expect(g.get_by_role('button', name='Ký và gửi hợp đồng')).to_have_count(0)
        g.close()
    check('replaced contract link cannot be signed', void_contract)

    def reopen_applied():
        g = page(None, path='form.html#APPLIEDtokenAPPLIEDtokenAPPLIE')
        expect(g.get_by_text('Mình đã nhận thông tin')).to_be_visible()
        g.get_by_role('button', name='Sửa hoặc bổ sung thông tin').click()
        expect(g.get_by_label('Tên cô dâu')).to_have_value('Ánh')
        g.get_by_label('Giờ nhà trai có mặt tại nhà gái & trình lễ').fill('08:00')
        g.get_by_role('button', name='Gửi cho mình').click()
        expect(g.get_by_role('heading', name='Đã gửi, cảm ơn hai bạn!')).to_be_visible()
        st = g.evaluate("() => window.__store.get('invites/APPLIEDtokenAPPLIEDtokenAPPLIE').status")
        assert st == 'submitted', st
    check('client can reopen an applied form and add details', reopen_applied)

    def banner_update():
        seed = dict(SEED); seed['invites/APPLIEDtokenAPPLIEDtokenAPPLIE'] = {**SEED['invites/APPLIEDtokenAPPLIEDtokenAPPLIE'], 'status': 'submitted'}
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'admin@test.vn'}}; localStorage.setItem('sotay2-tab','upcoming')")
        g.goto(BASE)
        expect(g.locator('.banner')).to_contain_text('bổ sung')
    check('admin banner tells an update apart from a new form', banner_update)

    def makeup_done():
        g = page(None, path='form.html#WEDtokenWEDtokenWEDtokenWED12345')
        done = g.get_by_label('Giờ cô dâu cần makeup xong')
        expect(done).to_be_disabled()
        # type like a person, digits only (no AM/PM step)
        arr = g.get_by_label('Giờ nhà trai có mặt tại nhà gái & trình lễ')
        arr.click(); g.keyboard.type('0800')
        expect(done).to_have_value('06:30')
        expect(g.get_by_role('note').first).to_contain_text('Vì sao cô dâu cần makeup xong lúc 06:30?')
        expect(g.get_by_role('note').first).to_contain_text('chuyên viên trang điểm')
        expect(g.get_by_label('Giờ ekip có mặt ở nhà gái')).to_have_value('06:15')
        arr.fill(''); arr.click(); g.keyboard.type('7h30')
        expect(done).to_have_value('06:00')
        g.get_by_label('Giờ makeup (trang điểm)').click()
        expect(arr).to_have_value('07:30')
        arr.fill(''); arr.click(); g.keyboard.type('08:00')
        dep = g.get_by_label('Giờ nhà trai xuất phát đến nhà gái')
        dep.click(); g.keyboard.type('0730')
        expect(g.get_by_label('Giờ ekip có mặt ở nhà trai')).to_have_value('06:00')
        expect(g.get_by_role('note').filter(has_text='Vì sao ekip có mặt ở nhà trai')).to_contain_text('Vì sao ekip có mặt ở nhà trai lúc 06:00?')
        expect(g.get_by_label('Giờ ekip có mặt ở nhà trai')).to_be_disabled()
        for lab, val in [('Tên cô dâu', 'Linh'), ('Tên chú rể', 'Thắng'), ('Số điện thoại chú rể', '0766552110'), ('Ngày tổ chức', '2027-02-15'), ('Địa chỉ nhà trai', '248/12 Nguyễn Phước Nguyên')]:
            g.get_by_label(lab).fill(val)
        g.get_by_role('button', name='Gửi cho mình').click()
        expect(g.get_by_role('heading', name='Đã gửi, cảm ơn hai bạn!')).to_be_visible()
        ans = g.evaluate("() => window.__store.get('invites/WEDtokenWEDtokenWEDtokenWED12345').answers")
        assert 'tMakeupDone' not in ans and ans.get('tArrive') == '08:00', ans
    check('form shows makeup-done time 1h30 before trình lễ', makeup_done)

    def wide_rows_align():
        g = b.new_page(viewport={'width': 1000, 'height': 900})
        g.add_init_script(f"window.__SEED={json.dumps(SEED)}")
        g.goto(BASE + 'form.html#WEDtokenWEDtokenWEDtokenWED12345')
        y1 = g.get_by_label('Giờ makeup (trang điểm)').bounding_box()['y']
        y2 = g.get_by_label('Giờ cô dâu cần makeup xong').bounding_box()['y']
        assert abs(y1 - y2) < 2, (y1, y2)
    check('fields in one row start at the same height', wide_rows_align)

    def form_mobile_layout():
        g = b.new_page(viewport={'width': 430, 'height': 932}, is_mobile=True, has_touch=True)
        g.add_init_script(f"window.__SEED={json.dumps(SEED)}")
        g.goto(BASE + 'form.html#OPENtokenOPENtokenOPENtoken12345')
        expect(g.get_by_label('Ngày tổ chức')).to_be_visible()
        card = g.locator('form.card').bounding_box()
        boxes = [g.locator(sel).nth(i).bounding_box() for sel in ['form input, form select, form textarea'] for i in range(g.locator(sel).count())]
        xs = {round(bx['x']) for bx in boxes}
        assert len(xs) == 1, f'fields not in one column: {sorted(xs)}'
        over = [bx for bx in boxes if bx['x'] + bx['width'] > card['x'] + card['width'] - 1]
        assert not over, f'{len(over)} fields overflow the card'
    check('client form fits a phone in one column', form_mobile_layout)
    # ---- calendar sync (admin) ----
    FV = '8be6adaa55c616c63c7a632f1689bc68254a176505b575d3178e79a03f69de2c@group.calendar.google.com'
    CAL_EVENT = {'id': 'fvX', 'summary': 'Trọn Gói Cơ Bản - Bảo Duyên / Page (2 Chụp + 2 Quay)', 'start': {'dateTime': d(33) + 'T06:30:00+07:00'},
        'description': 'Khách: Bảo Duyên · 0947085464\n\nNote: WEDDING TIMELINE / BẢO DUYÊN - XUÂN BÁCH\n\n* Nhà trai \n- Địa chỉ : 27A/7 Thái Phiên\n- Giờ nhà trai có mặt trình lễ : 8H00\n\n* Nhà gái \n- SĐT : 0947085464\n\nPhụ kiện: hoa cầm tay\nID: bkN6S31RCE7TVY1N'}
    DUP = {'id': 'prX', 'summary': 'Phóng sự cưới - Bảo Duyên / FB (2 Chụp)', 'start': {'dateTime': d(33) + 'T06:00:00+07:00'}, 'description': 'BÁO GIÁ 2026\n- SĐT : 0947085464'}
    calls = []
    def cal_route(route):
        url = route.request.url
        calls.append(url)
        items = [CAL_EVENT] if FV.split('@')[0] in url else [DUP] if '/primary/' in url else []
        route.fulfill(status=200, content_type='application/json', body=json.dumps({'items': items}))
    def admin_page(user):
        pg = page(user)
        pg.route('**/calendar/v3/calendars/**', cal_route)
        pg.route('**/accounts.google.com/gsi/client', lambda r: r.fulfill(status=200, content_type='text/javascript', body=''))
        pg.evaluate("e => localStorage.setItem('sotay2-gtoken', JSON.stringify({t: 'tok', email: e, exp: Date.now() + 3e6}))", user)
        pg.reload()
        return pg
    a = admin_page('admin@test.vn')
    def cal_sync():
        expect(a.get_by_text('Đã đồng bộ')).to_be_visible(timeout=8000)
        expect(a.get_by_text('Bảo Duyên & Xuân Bách')).to_have_count(1)
        synced = a.evaluate("() => [...window.__store.entries()].filter(([k, v]) => k.includes('/weddings/') && v.source).map(([k, v]) => v.serverAt)")
        assert synced and all(isinstance(x, (int, float)) for x in synced), synced   # the mail script notices calendar changes
        expect(a.get_by_role('button', name='Cần hẹn tư vấn')).to_contain_text('1')  # the đính hôn is today: no longer counted
    check('admin: calendar bookings become profiles once', cal_sync)
    def cal_readonly():
        a.get_by_text('Bảo Duyên & Xuân Bách').first.click()
        expect(a.get_by_label('Tên cô dâu')).to_be_disabled()
        expect(a.get_by_text('Sửa trên Framevis / Google Lịch').first).to_be_visible()
        expect(a.get_by_text('Ghi chú trên lịch')).to_be_visible()
        expect(a.get_by_text('Phụ kiện: hoa cầm tay', exact=False)).to_be_visible()
        expect(a.locator('.sheet').get_by_role('button', name='Đã tư vấn', exact=True)).to_be_enabled()
    check('admin: synced fields read-only, calendar note shown', cal_readonly)
    calls.clear()
    e2 = admin_page('vo@test.vn')
    e2.wait_for_timeout(1500)
    check('editor: no calendar reads, no sync status', lambda: (expect(e2.get_by_text('Đã đồng bộ')).to_have_count(0), None if not calls else (_ for _ in ()).throw(AssertionError(calls))))
    # --- Thợ freelancer tab ---
    t = page('vo@test.vn', tab='crew')
    t.add_init_script("window.__copied=[];window.__opened=[];navigator.clipboard.writeText=x=>(window.__copied.push(x),Promise.resolve());window.__order=[];navigator.clipboard.writeText=x=>(window.__copied.push(x),Promise.resolve().then(()=>window.__order.push('copied')));window.open=u=>(window.__opened.push(u),window.__order.push('open'),null)")
    t.reload()
    def crew_tab():
        labels = t.locator('.nav button').evaluate_all("bs => bs.map(b => b.getAttribute('aria-label') || b.innerText.trim())")
        assert labels.index('Thợ') == labels.index('Việc') + 1, labels
    check('thợ: tab shows between Việc and Thêm', crew_tab)
    def crew_add():
        t.get_by_role('button', name='Thêm thợ').click()
        t.get_by_label('Tên', exact=True).fill('Minh Tuấn')
        t.get_by_label('Link Facebook').fill('https://www.facebook.com/minhtuan.photo')
        t.get_by_role('button', name='Lưu').click()
        expect(t.locator('.list').get_by_text('Minh Tuấn')).to_be_visible()
    check('thợ: editor adds a thợ and it appears in the list', crew_add)
    def crew_ask():
        t.get_by_label('Ngày cần thợ').fill('2026-11-28')
        t.get_by_role('button', name='Chụp', exact=True).click()
        t.get_by_role('button', name='Hỏi lịch').first.click()
        t.wait_for_function('window.__opened.length > 0')
        assert t.evaluate('window.__copied[0]') == 'Hí Lô Ae, ngày Thứ Bảy 28/11 bên Thén đang cần tìm thợ chụp, Ae còn rảnh lịch không báo giúp Thén để nhận lịch nhé', t.evaluate('window.__copied')
        assert t.evaluate('window.__opened[0]') == 'https://m.me/minhtuan.photo'
    check('thợ: Hỏi lịch copies the message with the chosen date and opens m.me', crew_ask)
    def crew_blocked():
        assert t.evaluate('window.__order[0]') == 'open', t.evaluate('window.__order')
        link = t.locator('.sheet a', has_text='Mở Messenger')
        expect(link).to_have_attribute('href', 'https://m.me/minhtuan.photo')
        t.keyboard.press('Escape')
    check('thợ: chat opens in the tap itself; if blocked, a Mở Messenger link is offered', crew_blocked)
    v = page('xem@test.vn', tab='crew')
    def crew_viewer():
        expect(v.locator('h1')).to_contain_text('Thợ freelancer')
        expect(v.get_by_role('button', name='Thêm thợ')).to_have_count(0)
    check('thợ: viewer sees the list without Thêm thợ', crew_viewer)
    def crew_fit():
        t.set_viewport_size({'width': 320, 'height': 640})
        assert t.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert t.evaluate("[...document.querySelectorAll('.nav button')].every(b => b.scrollWidth <= b.clientWidth + 1)")
    check('thợ: five nav items fit at 320px', crew_fit)
    # --- accessibility: keyboard and screen-reader behaviour ---
    k = page('admin@test.vn')
    def sheet_focus():
        row = k.locator('.list .item').first
        row.focus(); k.keyboard.press('Enter')
        expect(k.locator('.sheet')).to_be_visible()
        expect(k.locator('.sheet:focus')).to_have_count(1)
        for _ in range(40):
            k.keyboard.press('Tab')
            assert k.evaluate("() => !!document.activeElement.closest('.sheet')"), 'Tab left the open sheet'
        k.keyboard.press('Escape')
        expect(k.locator('.sheet')).to_have_count(0)
        expect(k.locator('.item:focus')).to_have_count(1)
    check('a11y: sheet takes focus, traps Tab, returns focus on Esc', sheet_focus)
    def fab_keys():
        k.locator('.fab').focus(); k.keyboard.press('Enter')
        expect(k.locator('.fabmenu :focus')).to_have_count(1)
        k.keyboard.press('Escape')
        expect(k.locator('.fabmenu')).to_have_count(0)
        expect(k.locator('.fab:focus')).to_have_count(1)
    check('a11y: + menu opens into its items and closes with Esc', fab_keys)
    check('a11y: toast region is always present for screen readers', lambda: expect(k.locator('[role=status][aria-live=polite]')).to_have_count(1))
    r = page(None, path='form.html#WEDtokenWEDtokenWEDtokenWED12345')
    def form_required():
        r.wait_for_selector('[aria-required=true]')
        assert r.locator('[aria-required=true]').count() >= 4, 'required fields not marked'
        r.get_by_role('button', name='Gửi cho mình').click()
        expect(r.locator(':focus')).to_have_attribute('aria-invalid', 'true')
        assert r.evaluate("getComputedStyle(document.activeElement).borderTopColor") == 'rgb(163, 52, 31)', 'missing field border not red'
        assert r.evaluate("getComputedStyle(document.activeElement.closest('.field').querySelector('.hint.late')).color") == 'rgb(163, 52, 31)', 'missing hint not red'
    check('a11y: client form marks required fields and focuses the first missing one', form_required)
    # --- website look: Light and Dark ---
    # The old Hướng D palette must not come back in the UI; the gold light of the splash and the moving background
    # (chosen 03/12/2026) is decoration only and is skipped.
    OLD = ['rgb(17, 34, 80)', 'rgb(60, 80, 125)', 'rgb(224, 197, 143)', 'rgb(27, 47, 99)', 'rgb(3, 10, 34)', '/places/']
    SCAN = """(old) => { const bad = new Set(); for (const e of document.querySelectorAll('*')) { if (e.closest('.bgfx, #splash')) continue; const cs = getComputedStyle(e);
        for (const v of [cs.color, cs.backgroundColor, cs.borderTopColor, cs.borderBottomColor, cs.backgroundImage]) for (const o of old) if (v && v.includes(o)) bad.add((e.className && e.className.baseVal === undefined ? e.className : e.tagName) + ' ' + o) } return [...bad].slice(0, 8) }"""
    def themed(user, theme, path='', scheme='light'):
        pg = page(user, path=path)
        pg.close()
        pg = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, color_scheme=scheme)
        pg.errors = []
        pg.on('pageerror', lambda e: pg.errors.append(str(e)))
        pg.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        pg.add_init_script(f"window.__SEED={json.dumps(SEED)}; window.__USER={json.dumps({'email': user} if user else None)}; localStorage.setItem('sotay2-tab', 'upcoming'); {'' if theme is None else f'localStorage.setItem(%r, %r);' % ('sotay2-theme', theme)}")
        pg.goto(BASE + path)
        return pg
    def no_old_colours():
        for theme in ['light', 'dark']:
            q = themed('vo@test.vn', theme)
            expect(q.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible()
            assert q.evaluate('document.documentElement.dataset.theme') == theme
            for name in ['Việc', 'Thợ', 'Thêm', 'Sắp tới']:
                q.get_by_role('button', name=name, exact=True).first.click(); q.wait_for_timeout(150)
                bad = q.evaluate(SCAN, OLD); assert not bad, f'{theme}/{name}: {bad}'
            q.locator('.list .item').first.click(); expect(q.locator('.sheet')).to_be_visible()
            bad = q.evaluate(SCAN, OLD); assert not bad, f'{theme}/profile: {bad}'
            q.close()
    check('look: no Hướng D colours or landmark photos, Light and Dark', no_old_colours)
    def form_light():
        q = themed(None, 'dark', path='form.html#OPENtokenOPENtokenOPENtoken12345', scheme='dark')
        expect(q.get_by_role('heading', name='Thông tin buổi tiệc')).to_be_visible()
        assert q.evaluate('document.documentElement.dataset.theme') == 'light'
        assert q.evaluate('getComputedStyle(document.body).backgroundColor') == 'rgb(235, 230, 221)'
        assert q.evaluate("document.querySelector('meta[name=theme-color]').content") == '#ebe6dd'
        bad = q.evaluate(SCAN, OLD); assert not bad, bad
    check('look: client form is always Light', form_light)
    def fonts():
        q = themed('vo@test.vn', 'light')
        expect(q.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible()
        fam = lambda sel: q.evaluate(f"getComputedStyle(document.querySelector({sel!r})).fontFamily")
        assert fam('.page h1').startswith('Archivo'), fam('.page h1')
        assert fam('body').startswith('"Be Vietnam Pro"'), fam('body')
        assert 'Archivo' in q.evaluate("document.querySelector('link[rel=stylesheet][href*=\"fonts.googleapis\"]').href")
        assert 'Noto+Serif+Display:ital,wght@1,300' in q.evaluate("document.querySelector('link[rel=stylesheet][href*=\"fonts.googleapis\"]').href")
    check('look: website fonts', fonts)
    CONTRAST = """() => {
      const rgb = s => { const m = s.match(/[\\d.]+/g).map(Number); return [m[0], m[1], m[2], m.length > 3 ? m[3] : 1] }
      const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b) }
      const bgOf = e => { const layers = []; for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break } }
        let out = [255, 255, 255]; for (const c of layers.reverse()) out = out.map((v, i) => v * (1 - c[3]) + c[i] * c[3]); return out }
      const bad = []
      for (const e of document.querySelectorAll('body *')) {
        if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue
        const r = e.getBoundingClientRect(), cs = getComputedStyle(e)
        if (!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0 || e.closest('[aria-hidden=true]')) continue
        const bg = bgOf(e), fg0 = rgb(cs.color), a = fg0[3] * (+cs.opacity || 1)
        const fg = bg.map((v, i) => v * (1 - a) + fg0[i] * a)
        const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05)
        const size = parseFloat(cs.fontSize), large = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700)
        if (ratio < (large ? 3 : 4.5) && !(e.disabled || e.closest(':disabled'))) bad.push(e.textContent.trim().slice(0, 24) + ' ' + ratio.toFixed(2))
      }
      return bad.slice(0, 8) }"""
    def contrast_both():
        for theme in ['light', 'dark']:
            q = themed('vo@test.vn', theme)
            expect(q.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible()
            for name in ['Sắp tới', 'Việc', 'Thợ', 'Thêm']:
                q.get_by_role('button', name=name, exact=True).first.click(); q.wait_for_timeout(150)
                bad = q.evaluate(CONTRAST); assert not bad, f'{theme}/{name}: {bad}'
            q.get_by_role('button', name='Sắp tới', exact=True).first.click()
            q.locator('.list .item').first.click(); expect(q.locator('.sheet')).to_be_visible(); q.wait_for_timeout(300)
            bad = q.evaluate(CONTRAST); assert not bad, f'{theme}/profile: {bad}'
            q.close()
        q = themed(None, None, path='form.html#OPENtokenOPENtokenOPENtoken12345')
        expect(q.get_by_role('heading', name='Thông tin buổi tiệc')).to_be_visible()
        bad = q.evaluate(CONTRAST); assert not bad, f'form: {bad}'
    check('look: text contrast ≥ 4.5:1 in Light and Dark', contrast_both)
    def upcoming_layout():
        q = themed('vo@test.vn', 'light')
        expect(q.locator('.hero')).to_be_visible()
        assert q.evaluate("(h => [h, ...h.querySelectorAll('*')].every(e => getComputedStyle(e).backgroundImage === 'none'))(document.querySelector('.hero'))"), 'hero has a background image'
        for t in q.locator('h2.roll').all_text_contents():
            assert re.match(r'^Tháng \d{1,2}/\d{4}', t.strip()) or t.strip().startswith('Chưa có ngày'), t
        soon = q.locator('.item.wrow.soon .pill').first
        expect(soon).to_be_visible()
        assert soon.evaluate("e => getComputedStyle(e, '::before').content.includes('●') && getComputedStyle(e).textDecorationLine === 'none'"), 'soon countdown not marked with a dot'
        assert soon.evaluate("e => getComputedStyle(e).color") == q.evaluate("getComputedStyle(document.body).color"), 'soon countdown uses a hue'
    check('look: Sắp tới hero, month rolls, ≤7-day dot', upcoming_layout)
    def no_overflow_320():
        q = themed('vo@test.vn', 'light'); q.set_viewport_size({'width': 320, 'height': 700})
        expect(q.get_by_text('Nguyễn Thị Thanh Hương', exact=False).first).to_be_visible()
        for name in ['Sắp tới', 'Việc', 'Thợ', 'Thêm']:
            q.get_by_role('button', name=name, exact=True).first.click(); q.wait_for_timeout(120)
            assert q.evaluate('document.documentElement.scrollWidth <= 320'), name
        q.get_by_role('button', name='Sắp tới', exact=True).first.click()
        q.get_by_text('Nguyễn Thị Thanh Hương', exact=False).first.click(); expect(q.locator('.sheet')).to_be_visible()
        assert q.evaluate("document.documentElement.scrollWidth <= 320 && [...document.querySelectorAll('.sheet *')].every(e => e.getBoundingClientRect().right <= 321)"), 'profile overflows'
        f2 = themed(None, None, path='form.html#OPENtokenOPENtokenOPENtoken12345'); f2.set_viewport_size({'width': 320, 'height': 700})
        expect(f2.get_by_role('heading', name='Thông tin buổi tiệc')).to_be_visible()
        assert f2.evaluate('document.documentElement.scrollWidth <= 320'), 'form overflows'
    check('look: nothing overflows at 320px, long names wrap', no_overflow_320)
    def targets():
        q = themed('vo@test.vn', 'light')
        expect(q.locator('.fab')).to_be_visible()
        small = q.evaluate("[...document.querySelectorAll('.nav button, .fab')].filter(e => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44 }).map(e => e.textContent || e.className)")
        assert not small, small
        q.locator('.list .item').first.click(); expect(q.locator('.sheet')).to_be_visible()
        small = q.evaluate("[...document.querySelectorAll('.sheethead button')].filter(e => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44 }).map(e => e.textContent)")
        assert not small, small
    check('look: tab bar, + and sheet header buttons ≥ 44px', targets)
    def themebtn_clear():
        q = themed('admin@test.vn', 'light'); q.set_viewport_size({'width': 320, 'height': 700})
        expect(q.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible()
        HIT = """() => { const b = document.querySelector('.themebtn').getBoundingClientRect(), hit = []
          for (const e of document.querySelectorAll('.page h1, .page .eyebrow, .page .kicker, .page > button, .mast-date, .mast .syncbtn')) {
            const rg = document.createRange(); rg.selectNodeContents(e)
            for (const r of e.tagName === 'BUTTON' ? [e.getBoundingClientRect()] : [...rg.getClientRects()]) if (r.width && r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom) { hit.push(e.textContent.slice(0, 20)); break } }
          return hit }"""
        for name in ['Sắp tới', 'Việc', 'Thợ', 'Thêm']:
            q.get_by_role('button', name=name, exact=True).first.click(); q.wait_for_timeout(120)
            hit = q.evaluate(HIT); assert not hit, f'{name}: {hit}'
        q.get_by_role('button', name='Nhập dữ liệu cũ').click(); q.wait_for_timeout(150)
        hit = q.evaluate(HIT); assert not hit, f'Nhập dữ liệu cũ: {hit}'
    check('look: the theme button never covers a title at 320px', themebtn_clear)
    def hero_kind():
        q = themed('vo@test.vn', 'light')
        assert 'Đính hôn' in q.locator('.hero').inner_text() and 'Có quay' in q.locator('.hero').inner_text(), q.locator('.hero').inner_text()
    check('look: nearest wedding shows its kind and Có quay', hero_kind)
    def theme_header():
        q = themed('vo@test.vn', None, scheme='light')
        expect(q.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible()
        assert q.evaluate('document.documentElement.dataset.theme') == 'light'
        q.get_by_role('button', name='Chuyển sang giao diện tối').click()
        assert q.evaluate('document.documentElement.dataset.theme') == 'dark'
        assert q.evaluate("localStorage.getItem('sotay2-theme')") == 'dark'
        q.evaluate("window.__dcl = null")
        q.reload(); q.wait_for_load_state('domcontentloaded')
        assert q.evaluate('document.documentElement.dataset.theme') == 'dark'
        assert q.evaluate("document.querySelector('meta[name=theme-color]').content") == '#111111'
        expect(q.get_by_role('button', name='Chuyển sang giao diện sáng')).to_be_visible()
    check('theme: header button switches and is remembered', theme_header)
    def theme_more():
        q = themed('vo@test.vn', None, scheme='dark')
        expect(q.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible()
        assert q.evaluate('document.documentElement.dataset.theme') == 'dark'
        q.get_by_role('button', name='Thêm', exact=True).first.click()
        grp = q.get_by_role('radiogroup', name='Giao diện')
        expect(grp).to_be_visible()
        expect(grp.get_by_text('Theo cài đặt sáng/tối của máy')).to_be_visible()
        grp.get_by_role('radio', name='Sáng', exact=True).check()
        assert q.evaluate('document.documentElement.dataset.theme') == 'light'
        grp.get_by_role('radio', name='Tự động', exact=False).check()
        assert q.evaluate('document.documentElement.dataset.theme') == 'dark'
        q.emulate_media(color_scheme='light'); q.wait_for_timeout(100)
        assert q.evaluate('document.documentElement.dataset.theme') == 'light'
        expect(grp.get_by_role('radio', name='Tự động', exact=False)).to_be_checked()
        expect(q.get_by_role('button', name='Chuyển sang giao diện tối')).to_be_visible()  # header button follows the device too
    check('theme: Thêm has Tự động / Sáng / Tối and Tự động follows the device', theme_more)
    def theme_bad_value():
        q = themed('vo@test.vn', 'x', scheme='dark')
        expect(q.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible()
        assert q.evaluate('document.documentElement.dataset.theme') == 'dark'
        assert not q.errors, q.errors
    check('theme: an unknown stored value behaves as Tự động', theme_bad_value)
    def theme_viewer():
        q = themed('xem@test.vn', 'light')
        expect(q.get_by_role('button', name='Cần hẹn tư vấn')).to_be_visible()
        q.get_by_role('button', name='Chuyển sang giao diện tối').click()
        assert q.evaluate('document.documentElement.dataset.theme') == 'dark'
        q.get_by_role('button', name='Thêm', exact=True).first.click()
        expect(q.get_by_role('radiogroup', name='Giao diện')).to_be_visible()
    check('theme: viewer can switch too', theme_viewer)
    def favicon():
        for path in ['', 'form.html#OPENtokenOPENtokenOPENtoken12345']:
            q = themed(None if path else 'vo@test.vn', 'light', path=path)
            q.wait_for_load_state('load')
            hrefs = q.evaluate("[...document.querySelectorAll('link[rel~=icon]')].map(l => l.href)")
            assert hrefs, f'no favicon on /{path}'
            for h in hrefs:
                st = q.evaluate(f"fetch({h!r}).then(r => r.status + ' ' + r.headers.get('content-type'))")
                assert st.startswith('200 image/'), (h, st)
    check('favicon: app and client form show the Sổ Tay icon in the tab', favicon)
    def one_link_per_profile():
        g = page('admin@test.vn')
        g.get_by_text('Nguyễn Thị Thanh Hương', exact=False).first.click()
        expect(g.locator('.sheet')).to_be_visible()
        def copy_url():
            g.get_by_role('button', name='Gửi phiếu cho khách điền').click()
            g.get_by_role('button', name='Chép link và tin nhắn').click()
            msg = g.locator('.sheet').last.locator('textarea').input_value()
            g.locator('.sheet').last.press('Escape'); g.wait_for_timeout(150)
            return re.search(r'https?://\S+form\.html#\w+', msg).group(0), msg
        u1, msg = copy_url()
        assert 'điền sẵn' in msg, msg
        u2, _ = copy_url()
        assert u1 == u2, (u1, u2)
        tok = u1.split('#')[1]
        inv = g.evaluate(f"() => window.__store.get('invites/{tok}')")
        assert inv['weddingId'] == 'long' and inv['prefill']['bride'] == 'Nguyễn Thị Thanh Hương', inv
        assert set(inv['prefill']) <= {'kind','bride','groom','phoneBride','phoneGroom','date','addrBride','addrGroom','addrRest','tMakeup','tDepart','tArrive','tRuoc','tWelcome','tParty'}, inv['prefill']
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/long').formToken") == tok
        g.get_by_label('Địa chỉ nhà hàng').fill('Nhà hàng Mới')
        g.get_by_label('Ghi chú').fill('GHI CHU NOI BO')
        g.get_by_role('button', name='Lưu').click(); g.wait_for_timeout(300)
        inv = g.evaluate(f"() => window.__store.get('invites/{tok}')")
        assert inv['prefill'].get('addrRest') == 'Nhà hàng Mới', inv['prefill']
        assert 'GHI CHU NOI BO' not in json.dumps(inv, ensure_ascii=False), inv
    check('form link: one link per profile, prefill follows the profile', one_link_per_profile)
    def apply_changed_only():
        seed = dict(SEED)
        k, w = W('b2', bride='Mai', groom='Tú', times={'tRuoc': '11:00'})
        seed[k] = w
        seed['invites/BASEtokenBASEtokenBASEtoken12345'] = {'org': 'mthanglee', 'weddingId': 'b2', 'kind': 'Cưới', 'status': 'submitted', 'seen': False, 'submittedAt': 5,
            'answers': {'bride': 'Mai', 'groom': 'Tú', 'tRuoc': '10:00', 'addrRest': 'Sảnh B', 'tMakeup': ''}, 'base': {'bride': 'Mai', 'groom': 'Tú', 'tRuoc': '10:00'}}
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'admin@test.vn'}}; localStorage.setItem('sotay2-tab','upcoming')")
        g.goto(BASE)
        g.locator('.banner').click()
        row = g.locator('.sheet .card, .sheet .item').filter(has_text='Mai')
        row.get_by_role('button', name='Đưa vào hồ sơ').click(); g.wait_for_timeout(400)
        wd = g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/b2')")
        assert wd['times'].get('tRuoc') == '11:00' and wd.get('addrRest') == 'Sảnh B', wd
    check('form link: applying takes only what the client added or changed', apply_changed_only)
    def form_variants(extra):
        seed = dict(SEED); seed['invites/PREFtokenPREFtokenPREFtoken12345'] = {'org': 'mthanglee', 'weddingId': 'long', 'kind': 'Cưới', 'seen': True, **extra}
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.add_init_script(f"window.__SEED={json.dumps(seed)}")
        g.goto(BASE + 'form.html#PREFtokenPREFtokenPREFtoken12345')
        return g
    def form_prefilled():
        g = form_variants({'status': 'applied', 'answers': {'note': 'Mang hoa'}, 'prefill': {'kind': 'Cưới', 'bride': 'Ngân', 'addrRest': 'Sảnh A', 'tRuoc': '09:30'}})
        g.get_by_role('button', name='Sửa hoặc bổ sung thông tin').click()
        expect(g.get_by_label('Tên cô dâu')).to_have_value('Ngân')
        expect(g.get_by_label('Địa chỉ nhà hàng')).to_have_value('Sảnh A')
        expect(g.get_by_label('Giờ rước dâu')).to_have_value('09:30')
        expect(g.locator('textarea').first).to_have_value('Mang hoa')
    check('form opens prefilled with the profile and the client\'s last note', form_prefilled)
    def form_pending():
        g = form_variants({'status': 'submitted', 'submittedAt': 5, 'answers': {'bride': 'Ngân Hà'}, 'prefill': {'kind': 'Cưới', 'bride': 'Ngân'}})
        g.get_by_role('button', name='Sửa hoặc bổ sung thông tin').click()
        expect(g.get_by_label('Tên cô dâu')).to_have_value('Ngân Hà')
    check('form keeps the client\'s pending answers over the prefill', form_pending)
    def form_sends_base():
        pre = {'kind': 'Cưới', 'bride': 'Ngân', 'groom': 'Huy', 'date': '2027-01-10'}
        g = form_variants({'status': 'open', 'answers': {}, 'prefill': pre})
        expect(g.get_by_label('Tên cô dâu')).to_have_value('Ngân')
        g.get_by_label('Số điện thoại chú rể').fill('0905123456')
        g.get_by_label('Địa chỉ nhà trai').fill('12 Lê Lợi')
        g.get_by_role('button', name='Gửi cho mình').click()
        expect(g.get_by_role('heading', name='Đã gửi, cảm ơn hai bạn!')).to_be_visible()
        inv = g.evaluate("() => window.__store.get('invites/PREFtokenPREFtokenPREFtoken12345')")
        assert inv.get('base') == pre, inv.get('base')
        assert inv['answers'].get('phoneGroom') == '0905123456' and inv['answers'].get('bride') == 'Ngân', inv['answers']
    check('form sends the prefill the client saw as base', form_sends_base)
    def reopen_pending_keeps_owner_edit():
        g = form_variants({'status': 'submitted', 'submittedAt': 5, 'answers': {'bride': 'Lan', 'groom': 'Huy', 'note': 'Mang hoa'}, 'base': {'kind': 'Cưới', 'bride': 'Lan'},
                           'prefill': {'kind': 'Cưới', 'bride': 'Lan Anh'}})
        g.get_by_role('button', name='Sửa hoặc bổ sung thông tin').click()
        expect(g.get_by_label('Tên cô dâu')).to_have_value('Lan Anh')   # owner's newer edit
        expect(g.get_by_label('Tên chú rể')).to_have_value('Huy')       # client's own pending change
        expect(g.locator('textarea').first).to_have_value('Mang hoa')
        g.get_by_label('Số điện thoại chú rể').fill('0905'); g.get_by_label('Ngày tổ chức').fill('2027-01-10'); g.get_by_label('Địa chỉ nhà trai').fill('12 Lê Lợi')
        g.get_by_role('button', name='Gửi cho mình').click()
        expect(g.get_by_role('heading', name='Đã gửi, cảm ơn hai bạn!')).to_be_visible()
        inv = g.evaluate("() => window.__store.get('invites/PREFtokenPREFtokenPREFtoken12345')")
        assert inv['base'].get('note') == 'Mang hoa', inv['base']   # unchanged note is not "new"
        assert inv['answers']['bride'] == 'Lan Anh', inv['answers']
    check('form: reopening a pending answer shows the owner\'s newer edits', reopen_pending_keeps_owner_edit)
    def new_profile_link_and_apply():
        seed = dict(SEED)
        k, w = W('np', bride='Thu', groom='Bình')
        seed[k] = w
        seed['invites/NEWPtokenNEWPtokenNEWPtoken12345'] = {'org': 'mthanglee', 'weddingId': 'np', 'kind': 'Cưới', 'status': 'submitted', 'seen': False, 'submittedAt': 5,
            'prefill': {'kind': 'Cưới'}, 'base': {'kind': 'Cưới'}, 'answers': {'bride': 'Thu', 'groom': 'Bình', 'addrRest': 'Sảnh C'}}
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'admin@test.vn'}}; localStorage.setItem('sotay2-tab','upcoming')")
        g.goto(BASE)
        g.locator('.banner').click()
        g.locator('.sheet .card, .sheet .item').filter(has_text='Thu').get_by_role('button', name='Đưa vào hồ sơ').click(); g.wait_for_timeout(400)
        inv = g.evaluate("() => window.__store.get('invites/NEWPtokenNEWPtokenNEWPtoken12345')")
        assert inv['prefill'].get('addrRest') == 'Sảnh C' and inv['prefill'].get('bride') == 'Thu', inv['prefill']
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/np').formToken") == 'NEWPtokenNEWPtokenNEWPtoken12345'
        g.locator('.sheet').last.press('Escape'); g.wait_for_timeout(150)
        g.locator('.fab').click(); g.get_by_role('button', name='Gửi phiếu cho khách').click()
        g.get_by_role('button', name='Tạo link và chép tin nhắn').click()
        tok = re.search(r'form\.html#(\w+)', g.locator('.sheet').last.locator('textarea').input_value()).group(1)
        wid = g.evaluate(f"() => window.__store.get('invites/{tok}').weddingId")
        assert g.evaluate(f"() => window.__store.get('orgs/mthanglee/weddings/{wid}').formToken") == tok
    check('form link: links for new profiles are remembered and applying refreshes the prefill', new_profile_link_and_apply)
    def copy_note():
        g = page('admin@test.vn')
        g.evaluate("() => { window.__copied = []; navigator.clipboard.writeText = x => (window.__copied.push(x), Promise.resolve()) }")
        g.get_by_text('Nguyễn Thị Thanh Hương', exact=False).first.click()
        g.get_by_role('button', name='Copy ghi chú').click()
        expect(g.get_by_text('Đã copy ghi chú')).to_be_visible()
        txt = g.evaluate('window.__copied')[0]
        assert txt.startswith('2026_WEDDING TIMELINE / NGUYỄN THỊ THANH HƯƠNG - TRẦN ĐÌNH QUANG HUY') and '\n\nNGÀY 22/11' in txt, txt
        g.close()
        v = page('xem@test.vn')
        v.get_by_text('Nguyễn Thị Thanh Hương', exact=False).first.click()
        expect(v.get_by_role('button', name='Copy ghi chú')).to_have_count(0)
        v.close()
    check('Copy ghi chú copies the profile as the timeline note; viewers do not see it', copy_note)

    def studio_send_contract():
        g = page('admin@test.vn')
        g.evaluate("() => { window.__copied = []; navigator.clipboard.writeText = x => (window.__copied.push(x), Promise.resolve()) }")
        g.get_by_text('Nguyễn Thị Thanh Hương', exact=False).first.click()
        g.get_by_role('button', name='Soạn hợp đồng').click()
        expect(g.get_by_text('Đã gửi, chờ khách ký')).to_be_visible()  # the seeded link
        g.get_by_role('button', name='Gửi lại link ký (bản mới)').click()
        box = g.locator('.sheet .signpad-box canvas'); box.scroll_into_view_if_needed(); bb = box.bounding_box()
        g.mouse.move(bb['x'] + 30, bb['y'] + 90); g.mouse.down()
        for i in range(40): g.mouse.move(bb['x'] + 30 + i * 6, bb['y'] + 90 + 25 * ((-1) ** i) * (i % 4) / 4)
        g.mouse.up()
        g.get_by_role('button', name='Lưu chữ ký và gửi').click()
        expect(g.get_by_text('Đã copy tin nhắn')).to_be_visible()
        assert g.evaluate("() => window.__store.get('contracts/SIGNtokenSIGNtokenSIGNtoken12345').status") == 'void'
        msg = g.evaluate('window.__copied')[0]
        tok = re.search(r'hop-dong\.html#(\w+)', msg).group(1)
        assert 'hai bạn' in msg and g.evaluate("() => window.__store.get('orgs/mthanglee/settings/sign').png.startsWith('data:image/png')")
        d = g.evaluate(f"() => window.__store.get('contracts/{tok}')")
        assert d['status'] == 'sent' and d['weddingId'] == 'long' and len(d['hash']) == 64, d['status']
        # Re-send: the first link is replaced, no signature asked again.
        g.get_by_role('button', name='Gửi lại link ký (bản mới)').click()
        expect(g.get_by_text('Đã copy tin nhắn')).to_be_visible()
        assert g.evaluate(f"() => window.__store.get('contracts/{tok}').status") == 'void'
        tok2 = re.search(r'hop-dong\.html#(\w+)', g.evaluate('window.__copied').pop()).group(1)
        # The client signs (written straight into the store here), the studio sees it and gets the same PDF.
        g.evaluate(f"() => {{ const d = window.__store.get('contracts/{tok2}'); Object.assign(d, {{ status: 'signed', clientName: 'Nguyễn Thị Thanh Hương', clientSig: d.studioSig, signedAt: Date.now() }}); window.__notify() }}")
        expect(g.get_by_text('Khách đã ký')).to_be_visible()
        with g.expect_download() as dl: g.get_by_role('button', name='Tải hợp đồng đã ký (PDF)').click()
        assert dl.value.suggested_filename.endswith('.pdf')
        errs = [e for e in g.errors if 'Failed to load resource' not in e]  # offline Google Fonts in the sandbox
        assert not errs, errs
        g.close()
    check('studio sends the contract link, re-sends, sees it signed and downloads the PDF', studio_send_contract)
    def payroll():
        g = page('admin@test.vn')
        g.evaluate("() => { window.__copied = []; navigator.clipboard.writeText = x => (window.__copied.push(x), Promise.resolve()) }")
        g.locator('.nav button', has_text='Chấm công').click()
        expect(g.get_by_role('heading', name='Chấm công')).to_be_visible()
        expect(g.get_by_text('Tháng 11/2026')).to_be_visible()
        expect(g.get_by_text('Chưa có người edit')).to_be_visible()
        g.get_by_role('link', name='Thêm người edit').click()
        expect(g.get_by_role('heading', name='Chấm công')).to_be_visible()
        expect(g.locator('[data-item]')).to_have_count(9)
        g.once('dialog', lambda d: d.accept('Linh'))
        g.get_by_role('button', name='Thêm người edit').click()
        expect(g.get_by_label('Tên người edit').first).to_have_value('Linh')
        price = g.locator('[data-item="i3"]').get_by_label('Giá')
        expect(price).to_have_value('600.000')
        g.locator('.nav button', has_text='Chấm công').click()
        g.get_by_role('button', name='Ghi công').click()
        g.get_by_label('Người edit').select_option(label='Linh')
        g.get_by_label('Hạng mục').select_option(index=3)
        g.get_by_label('Ngày', exact=True).fill('2026-11-16')
        sel = g.get_by_label('Đám cưới'); sel.select_option(sel.locator('option', has_text='Thanh Hương').first.get_attribute('value'))
        g.get_by_role('button', name='Lưu').click()
        row = g.get_by_role('button', name=re.compile('^Linh'))
        expect(row).to_contain_text('1 bộ'); expect(row).to_contain_text('600.000đ')
        expect(g.locator('.pay-total')).to_contain_text('600.000đ')
        expect(row).to_have_attribute('aria-expanded', 'true')  # opens itself after saving so the new line shows
        g.get_by_role('button', name='Copy bảng').click()
        expect(g.get_by_text('Đã copy bảng của Linh')).to_be_visible()
        assert g.evaluate('window.__copied')[0] == 'CHẤM CÔNG THÁNG 11/2026 – Linh\n- 16/11 Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy (Nguyễn Thị Thanh Hương & Trần Đình Quang Huy): 600.000đ\nTổng: 1 bộ – 600.000đ', g.evaluate('window.__copied')
        g.get_by_role('button', name='Sửa').click()
        g.get_by_label('Hạng mục').select_option(index=4)
        g.get_by_role('button', name='Lưu').click()
        expect(g.get_by_role('button', name=re.compile('^Linh'))).to_contain_text('800.000đ')
        g.get_by_role('button', name='Tháng sau').click()
        expect(g.get_by_text('Chưa ghi công tháng này.')).to_be_visible()
        g.get_by_role('button', name='Tháng trước').click()
        g.once('dialog', lambda d: d.accept())
        g.get_by_role('button', name='Xoá').click()
        expect(g.get_by_role('button', name=re.compile('^Linh'))).to_have_count(0)
        assert g.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'overflow'
        g.set_viewport_size({'width': 360, 'height': 780})
        assert g.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'overflow at 360'
        # every bottom-bar label stays on one line with six tabs
        assert g.evaluate("[...document.querySelectorAll('.nav button')].every(b => { const r = document.createRange(); r.selectNodeContents(b.lastChild); return r.getClientRects().length === 1 })"), 'nav label wraps'
        g.close()
        for who in ['vo@test.vn', 'xem@test.vn']:
            v = page(who)
            names = [n.strip() for n in v.locator('.nav button').all_inner_texts()]
            assert 'Chấm công' not in names and len(names) == 5, (who, names)
            v.close()
    check('Chấm công: admin logs a set, sees month totals, copies, edits, deletes; others never see it', payroll)
    def payroll_guards():
        # I1: editing an old entry (here: adding a note) keeps the price it was logged at
        seed = dict(SEED)
        seed['orgs/mthanglee/payrollConfig/main'] = {'people': [{'id': 'p1', 'name': 'Linh'}], 'items': [{'id': 'i3', 'name': 'Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy', 'price': 650000}]}
        seed['orgs/mthanglee/payroll/old'] = {'date': '2026-11-03', 'personId': 'p1', 'person': 'Linh', 'item': 'Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy', 'price': 600000, 'createdAt': 1, 'updatedAt': 1}
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'admin@test.vn'}}; localStorage.setItem('sotay2-tab','payroll')")
        g.goto(BASE)
        g.get_by_role('button', name=re.compile('^Linh')).click()
        g.get_by_role('button', name='Sửa').click()
        g.get_by_label('Ghi chú').fill('chỉnh lại da')
        g.get_by_role('button', name='Lưu').click(); g.wait_for_timeout(250)
        e = g.evaluate("() => window.__store.get('orgs/mthanglee/payroll/old')")
        assert e['price'] == 600000 and e['note'] == 'chỉnh lại da', e
        g.close()
        # I2: until the lists have loaded, settings can't be changed (a write would wipe them)
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.add_init_script(f"window.__SEED={json.dumps(SEED)}; window.__USER={{email:'admin@test.vn'}}; window.__DENY=['orgs/mthanglee/payrollConfig']; localStorage.setItem('sotay2-tab','more')")
        g.goto(BASE)
        g.locator('main .item', has_text='Người edit và bảng giá').click()
        expect(g.get_by_text('Đang tải danh sách…')).to_be_visible()
        expect(g.get_by_role('button', name='Thêm người edit')).to_have_count(0)
        g.close()
        # A non-admin whose phone remembers the Chấm công tab lands on Sắp tới
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.add_init_script(f"window.__SEED={json.dumps(SEED)}; window.__USER={{email:'vo@test.vn'}}; localStorage.setItem('sotay2-tab','payroll')")
        g.goto(BASE)
        expect(g.locator('.nav button[aria-current=page]')).to_have_text(re.compile('Sắp tới'))
        g.close()
    check('Chấm công: editing keeps the logged price; settings wait for the lists; non-admin never lands on it', payroll_guards)
    def payroll_more():
        seed = dict(SEED)
        seed['orgs/mthanglee/payrollConfig/main'] = {'people': [{'id': 'p1', 'name': 'Linh', 'email': 'linh@x.vn'}], 'items': [{'id': 'i3', 'name': 'Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy', 'price': 600000}]}
        # linked to a wedding that has since been hidden from Sổ Tay
        seed['orgs/mthanglee/payroll/old'] = {'date': '2026-11-03', 'personId': 'p1', 'person': 'Linh', 'item': 'Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy', 'price': 600000, 'weddingId': 'gone', 'weddingName': 'Hà & Minh', 'createdAt': 1, 'updatedAt': 1}
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'admin@test.vn'}}; localStorage.setItem('sotay2-tab','payroll')")
        g.goto(BASE)
        row = g.get_by_role('button', name=re.compile('^Linh'))
        row.click()
        g.get_by_role('button', name='Sửa').click()
        g.get_by_label('Ghi chú').fill('sửa màu')
        g.get_by_role('button', name='Lưu').click(); g.wait_for_timeout(250)
        e = g.evaluate("() => window.__store.get('orgs/mthanglee/payroll/old')")
        assert e.get('weddingId') == 'gone' and e.get('weddingName') == 'Hà & Minh', e
        # Đã trả: mark the month paid for Linh, then unmark
        g.once('dialog', lambda d: d.dismiss())
        g.get_by_role('button', name='Đánh dấu đã trả Linh').click(); g.wait_for_timeout(250)
        expect(g.get_by_role('button', name=re.compile('^Linh'))).not_to_contain_text('Đã trả')
        msgs = []
        g.once('dialog', lambda d: (msgs.append(d.message), d.accept()))
        g.get_by_role('button', name='Đánh dấu đã trả Linh').click()
        expect(g.get_by_role('button', name=re.compile('^Linh'))).to_contain_text('Đã trả')
        assert msgs and msgs[0].startswith('Đánh dấu đã trả tháng 11/2026 cho Linh: 1 bộ – 600.000đ?') and 'linh@x.vn' in msgs[0], msgs
        cfg = g.evaluate("() => window.__store.get('orgs/mthanglee/payrollConfig/main')")
        assert cfg['paid']['2026-11']['p1'] > 0 and len(cfg['items']) == 1, cfg
        g.get_by_role('button', name='Bỏ đánh dấu đã trả Linh').click()
        expect(g.get_by_role('button', name=re.compile('^Linh'))).not_to_contain_text('Đã trả')
        cfg = g.evaluate("() => window.__store.get('orgs/mthanglee/payrollConfig/main')")
        assert cfg['paid']['2026-11'] == {} and len(cfg['items']) == 1 and len(cfg['people']) == 1, cfg
        g.close()
    check('Chấm công: edits keep a hidden wedding link; a month can be marked paid per person', payroll_more)
    def payroll_report():
        seed = dict(SEED)
        seed['orgs/mthanglee/payrollConfig/main'] = {'people': [{'id': 'p1', 'name': 'Linh', 'email': 'linh@x.vn'}, {'id': 'p2', 'name': 'Tú'}], 'items': [{'id': 'i3', 'name': 'X', 'price': 600000}]}
        for i, pid, nm in [('a', 'p1', 'Linh'), ('b', 'p2', 'Tú')]:
            seed[f'orgs/mthanglee/payroll/{i}'] = {'date': '2026-11-03', 'personId': pid, 'person': nm, 'item': 'X', 'price': 600000, 'createdAt': 1, 'updatedAt': 1}
        g = b.new_page(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Ho_Chi_Minh')
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 5, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'admin@test.vn'}}; localStorage.setItem('sotay2-tab','payroll')")
        g.goto(BASE)
        g.get_by_role('button', name=re.compile('^Linh')).click()
        g.once('dialog', lambda d: d.dismiss())
        g.get_by_role('button', name='Gửi báo cáo cho Linh').click(); g.wait_for_timeout(250)
        cfg = g.evaluate("() => window.__store.get('orgs/mthanglee/payrollConfig/main')")
        assert not cfg.get('report'), cfg
        msgs = []
        g.once('dialog', lambda d: (msgs.append(d.message), d.accept()))
        g.get_by_role('button', name='Gửi báo cáo cho Linh').click(); g.wait_for_timeout(250)
        assert msgs == ['Gửi báo cáo tháng 11/2026 cho Linh (linh@x.vn): 1 bộ – 600.000đ?'], msgs
        cfg = g.evaluate("() => window.__store.get('orgs/mthanglee/payrollConfig/main')")
        assert cfg['report']['2026-11']['p1'] > 0 and len(cfg['items']) == 1, cfg
        expect(g.get_by_text('Đã gửi, Linh sẽ nhận mail trong 1–2 phút')).to_be_visible()
        expect(g.get_by_role('button', name=re.compile('^Linh'))).to_contain_text('Gửi báo cáo 17/11 10:05')
        g.get_by_role('button', name=re.compile('^Tú')).click()
        expect(g.get_by_role('button', name='Gửi báo cáo cho Tú')).to_have_count(0)
        expect(g.get_by_text('Chưa có email – thêm trong Thêm → Chấm công')).to_be_visible()
        g.emulate_media(color_scheme='dark'); g.wait_for_timeout(200)
        g.screenshot(path='/tmp/payroll-report.png')
        g.close()
    check('Chấm công: Gửi báo cáo asks first, records the request, and needs an email', payroll_report)
    def deliver_ui():
        seed = dict(SEED)
        seed['orgs/mthanglee/payrollConfig/main'] = {'people': [{'id': 'h', 'name': 'Hiếu Trần', 'email': 'h@x.vn'}, {'id': 'x', 'name': 'Ẩn', 'hidden': True}], 'items': []}
        seed['orgs/mthanglee'] = {**seed['orgs/mthanglee'], 'deliverSince': d(-5)}
        k, w = W('dv', bride='Thanh Huyền', groom='Văn Thương', date=d(-8)); seed[k] = w
        k, w = W('dl', bride='Hảo', groom='Vy', date=d(-12), hasVideo=False); seed[k] = w
        def open_as(user):
            g = b.new_page(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Ho_Chi_Minh')
            g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
            g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'{user}'}}; localStorage.setItem('sotay2-tab','upcoming')")
            g.goto(BASE)
            return g
        g = open_as('admin@test.vn')
        card = g.get_by_role('button', name=re.compile('Cần bàn giao'))
        expect(card).to_contain_text('cặp trễ hạn')
        card.click()
        lst = g.locator('main')
        expect(g.locator('h2', has_text='Trễ hạn')).to_be_visible()
        row = lst.locator('.wrow', has_text='Văn Thương')
        expect(row).to_have_count(1)                       # one row per couple
        expect(row).to_contain_text('Ảnh · còn 2 ngày')
        expect(row).to_contain_text('Video · còn 17 ngày')
        expect(lst.locator('.wrow', has_text='Hảo')).to_contain_text('Ảnh · trễ 2 ngày')
        done = g.get_by_role('button', name='Đánh dấu đã giao cho Thanh Huyền & Văn Thương')
        expect(done).to_have_count(0)                              # photo and video not ticked yet: a status, not a faint button
        expect(row).not_to_contain_text('Chờ giao')                 # no repeat of what the lines already say
        row.locator('.wopen').click()
        sel = g.get_by_label('Người chỉnh ảnh')
        expect(sel.locator('option')).to_have_count(2)   # Chưa chia + the visible person
        sel.select_option(label='Hiếu Trần'); g.wait_for_timeout(250)
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/dv').photoBy") == {'id': 'h', 'name': 'Hiếu Trần'}
        g.get_by_role('button', name='Đã giao ảnh', exact=True).click(); g.wait_for_timeout(250)
        assert isinstance(g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/dv').photo.deliveredAt"), (int, float))
        expect(g.locator('.deliver')).to_contain_text('Đã giao 17/11')
        undo = g.get_by_role('button', name='Bỏ đánh dấu đã giao')
        assert undo.evaluate("e => parseFloat(getComputedStyle(e).borderTopWidth) > 0"), 'undo looks like plain text'
        sel.select_option(label='Chưa chia'); g.wait_for_timeout(250)
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/dv').photoBy") is None
        g.get_by_role('button', name='Đóng').click()
        expect(row).to_contain_text('Ảnh · đã giao')
        expect(done).to_have_count(0)
        row.locator('.wopen').click()
        g.get_by_role('button', name='Đã giao video', exact=True).click(); g.wait_for_timeout(250)
        g.get_by_role('button', name='Đóng').click()
        expect(done).to_be_visible()
        expect(g.locator('h2', has_text='Chờ xác nhận')).to_be_visible()
        done.click(); g.wait_for_timeout(250)
        assert isinstance(g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/dv').deliverDone"), (int, float))
        expect(row).to_have_count(0)                       # confirmed: leaves the list
        g.get_by_role('button', name='Hoàn tác').click(); g.wait_for_timeout(250)
        assert 'deliverDone' not in g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/dv')")
        expect(row).to_have_count(1)
        g.get_by_role('button', name='Về lịch cưới').click()
        expect(g.locator('h2', has_text='Trễ hạn')).to_have_count(0)
        expect(g.locator('h2.roll', has_text='Tháng')).not_to_have_count(0)
        g.close()
        g = open_as('xem@test.vn')   # view-only: no button
        g.get_by_role('button', name=re.compile('Cần bàn giao')).click()
        expect(g.get_by_role('button', name=re.compile('Đánh dấu đã giao'))).to_have_count(0)
        g.close()
        g = open_as('vo@test.vn')
        g.get_by_role('button', name=re.compile('Cần bàn giao')).click()
        expect(g.locator('.wrow', has_text='Hảo')).to_contain_text('Ảnh · trễ 2 ngày')
        g.locator('.wrow', has_text='Hảo').first.locator('.wopen').click()
        expect(g.get_by_label('Người chỉnh ảnh')).to_have_count(0)
        expect(g.locator('.deliver')).to_contain_text('Người chỉnh ảnh: chưa chia')
        expect(g.get_by_role('button', name='Đã giao ảnh', exact=True)).to_be_visible()
        g.close()
    check('Hạn bàn giao: list, assign (admin), mark delivered (editors too)', deliver_ui)

    def deliver_payroll():
        seed = dict(SEED)
        items = [{'id': 'i3', 'name': 'Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy', 'price': 600000}, {'id': 'i4', 'name': 'Chỉnh sửa ảnh cưới phóng sự cơ bản – 3 máy', 'price': 800000}]
        seed['orgs/mthanglee/payrollConfig/main'] = {'people': [{'id': 'h', 'name': 'Hiếu Trần'}, {'id': 'l', 'name': 'Linh'}], 'items': items}
        seed['orgs/mthanglee'] = {**seed['orgs/mthanglee'], 'deliverSince': d(-5)}
        k, w = W('dv', bride='Thanh Huyền', groom='Văn Thương', date=d(-8), hasVideo=False); w['source'] = {'cal': 'c', 'eventId': 'e', 'bookingId': 'b', 'title': 'Phóng sự cưới - Thanh Huyền / Page (3 Chụp)'}; seed[k] = w
        g = b.new_page(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Ho_Chi_Minh')
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'admin@test.vn'}}; localStorage.setItem('sotay2-tab','upcoming')")
        errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
        g.goto(BASE)
        g.get_by_role('button', name=re.compile('Cần bàn giao')).click()
        g.locator('.wrow', has_text='Văn Thương').locator('.wopen').click()
        entries = lambda: g.evaluate("() => [...window.__store.entries()].filter(([k]) => k.startsWith('orgs/mthanglee/payroll/')).map(([k, v]) => ({ id: k, ...v }))")
        g.get_by_label('Người chỉnh ảnh').select_option(label='Hiếu Trần'); g.wait_for_timeout(300)
        e = entries(); assert len(e) == 1, e
        assert e[0]['personId'] == 'h' and e[0]['item'].endswith('3 máy') and e[0]['price'] == 800000 and e[0]['date'] == d(-8) and e[0]['weddingId'] == 'dv', e[0]
        expect(g.locator('.deliver')).to_contain_text('Đã chấm công cho Hiếu Trần')
        first = e[0]['id']
        g.get_by_label('Hạng mục chấm công').select_option(label='Cưới phóng sự cơ bản – 2 máy'); g.wait_for_timeout(300)
        e = entries(); assert len(e) == 1 and e[0]['id'] == first and e[0]['price'] == 600000, e
        g.get_by_label('Người chỉnh ảnh').select_option(label='Linh'); g.wait_for_timeout(300)
        e = entries(); assert len(e) == 1 and e[0]['personId'] == 'l' and e[0]['id'] != first and e[0]['price'] == 600000, e   # moved, keeps the chosen item
        g.get_by_label('Người chỉnh ảnh').select_option(label='Chưa chia'); g.wait_for_timeout(300)
        assert entries() == [], entries()
        expect(g.get_by_label('Hạng mục chấm công')).to_have_count(0)
        assert not errs, errs
        g.close()
    check('Bàn giao: choosing the photo editor logs the set in Chấm công (wedding month), moves or removes it', deliver_payroll)
    def consult_months():
        seed = dict(SEED)
        for i, n in enumerate([3, 8, 20, 40]):
            k, w = W(f'cm{i}', bride=f'Khách {i}', groom='X', date=d(n)); seed[k] = w
        g = b.new_page(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Ho_Chi_Minh')
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'admin@test.vn'}}; localStorage.setItem('sotay2-tab','upcoming')")
        g.goto(BASE)
        g.get_by_role('button', name=re.compile('Cần hẹn tư vấn')).click()
        heads = g.locator('.monthhead')
        expect(heads.first).to_have_attribute('aria-expanded', 'true')     # this month open
        expect(heads.nth(1)).to_have_attribute('aria-expanded', 'false')   # later months folded
        expect(g.locator('.wrow', has_text='Khách 3')).to_have_count(0)
        heads.nth(1).click()
        expect(g.locator('.wrow', has_text='Khách 3')).to_be_visible()
        expect(g.locator('.wrow', has_text='Khách 0').locator('.meta')).to_contain_text('Còn 3 ngày')   # countdown under the name, one control on the right
        expect(g.locator('.wrow', has_text='Khách 0').locator('.wside')).not_to_contain_text('Còn')
        assert g.evaluate("() => { const r = document.querySelector('.month .wrow').getBoundingClientRect(), h = document.querySelector('h1').getBoundingClientRect(); return Math.abs(r.left - h.left) <= 1 }"), 'month rows are inset'
        heads.first.click()
        expect(g.locator('.wrow', has_text='Khách 0')).to_have_count(0)
        g.close()
    check('Cần hẹn tư vấn: one card per month, folding open and closed', consult_months)
    def payroll_email():
        seed = dict(SEED)
        seed['orgs/mthanglee/payrollConfig/main'] = {'people': [{'id': 'p1', 'name': 'Linh'}], 'items': [{'id': 'i3', 'name': 'X', 'price': 600000}]}
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'admin@test.vn'}}; localStorage.setItem('sotay2-tab','more')")
        g.goto(BASE)
        g.locator('main .item', has_text='Người edit và bảng giá').click()
        em = g.get_by_label('Email của Linh')
        em.fill('linh@'); em.press('Tab')
        expect(em).to_have_attribute('aria-invalid', 'true')
        em.fill(' Linh.Edit@Gmail.com '); em.press('Tab'); g.wait_for_timeout(250)
        expect(em).to_have_attribute('aria-invalid', 'false')
        cfg = g.evaluate("() => window.__store.get('orgs/mthanglee/payrollConfig/main')")
        assert cfg['people'][0]['email'] == 'linh.edit@gmail.com' and len(cfg['items']) == 1, cfg
        expect(g.get_by_text('Nhập email để người edit nhận mail')).to_be_visible()
        em.fill(''); em.press('Tab'); g.wait_for_timeout(250)
        cfg = g.evaluate("() => window.__store.get('orgs/mthanglee/payrollConfig/main')")
        assert 'email' not in cfg['people'][0], cfg
        g.close()
    check('Chấm công settings: each editor has an email, checked and saved', payroll_email)
    def link_uses_saved_profile():
        g = page('admin@test.vn')
        g.get_by_text('Nguyễn Thị Thanh Hương', exact=False).first.click()
        g.get_by_label('Tên cô dâu').fill('CHUA LUU')
        g.get_by_role('button', name='Gửi phiếu cho khách điền').click()
        g.get_by_role('button', name='Chép link và tin nhắn').click()
        tok = re.search(r'form\.html#(\w+)', g.locator('.sheet').last.locator('textarea').input_value()).group(1)
        assert g.evaluate(f"() => window.__store.get('invites/{tok}').prefill.bride") == 'Nguyễn Thị Thanh Hương'
    check('form link: prefill comes from the saved profile, not unsaved edits', link_uses_saved_profile)
    def consult_page(user):
        seed = dict(SEED); k, w = W('cc', bride='Tường Vi', groom='Quốc Huy', date=d(7)); seed[k] = w
        k, w = W('cc2', bride='Kim Anh', groom='Alex', date=d(8)); seed[k] = w
        g = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'{user}'}}; localStorage.setItem('sotay2-tab','upcoming')")
        g.goto(BASE)
        return g
    def consult_toggle():
        g = consult_page('admin@test.vn')
        btn = g.get_by_role('button', name='Đánh dấu đã tư vấn cho Tường Vi & Quốc Huy')
        expect(btn).to_contain_text('Chưa tư vấn')
        btn.click(); g.wait_for_timeout(200)
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/cc').consultDone") is True
        expect(g.locator('.sheet')).to_have_count(0)
        expect(g.get_by_role('button', name='Bỏ đánh dấu đã tư vấn cho Tường Vi & Quốc Huy')).to_contain_text('Đã tư vấn')
        g.get_by_role('button', name='Hoàn tác').click(); g.wait_for_timeout(200)
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/cc').consultDone") is False
        expect(g.get_by_role('button', name='Đánh dấu đã tư vấn cho Tường Vi & Quốc Huy')).to_be_visible()
        g.get_by_text('Tường Vi', exact=False).first.click()
        expect(g.locator('.sheet')).to_be_visible()   # the name still opens the profile
    check('consult button toggles in place, with undo', consult_toggle)
    def consult_rules():
        g = consult_page('admin@test.vn')
        expect(g.get_by_role('button', name='Đánh dấu đã tư vấn cho Tường Vi & Quốc Huy')).to_be_visible()
        expect(g.get_by_role('button', name=re.compile('tư vấn cho Ngọc Ánh'))).to_have_count(0)   # today
        sz = g.get_by_role('button', name='Đánh dấu đã tư vấn cho Tường Vi & Quốc Huy').bounding_box()
        assert sz['height'] >= 44 and sz['width'] >= 44, sz
        v = consult_page('xem@test.vn')
        expect(v.locator('.item.wrow').filter(has_text='Tường Vi')).to_contain_text('Chưa tư vấn')
        expect(v.get_by_role('button', name=re.compile('tư vấn cho'))).to_have_count(0)
    check('consult button: none today/past, viewer sees text only, 44px', consult_rules)
    def consult_filter_double():
        g = consult_page('admin@test.vn')
        g.get_by_role('button', name='Cần hẹn tư vấn').click(); g.wait_for_timeout(150)
        g.get_by_role('button', name='Đánh dấu đã tư vấn cho Tường Vi & Quốc Huy').dblclick(); g.wait_for_timeout(300)
        done = g.evaluate("() => [window.__store.get('orgs/mthanglee/weddings/cc').consultDone, window.__store.get('orgs/mthanglee/weddings/cc2').consultDone]")
        assert done[1] is False, done   # the second tap must not land on the next couple
    check('consult button: a double tap in the filter never marks the next couple', consult_filter_double)
    def consult_narrow():
        g = consult_page('admin@test.vn'); g.set_viewport_size({'width': 320, 'height': 700})
        expect(g.get_by_role('button', name=re.compile('tư vấn cho Tường Vi'))).to_be_visible()
        w = g.locator('.item.wrow').filter(has_text='Tường Vi').locator('.nm').bounding_box()['width']
        assert w >= 100, w
        v = consult_page('xem@test.vn')
        st = v.locator('span.consult').first.evaluate("e => { const c = getComputedStyle(e); return [c.borderTopColor, c.borderTopStyle, c.borderTopWidth] }")
        assert st[1] == 'none' or st[2] == '0px' or st[0] == 'rgba(0, 0, 0, 0)', st
    check('consult button: names keep room at 320px; viewer status is plain text', consult_narrow)
    def hero_layout_a():
        q = themed('vo@test.vn', 'light')
        h = q.locator('.hero'); expect(h).to_be_visible()
        order = h.evaluate("h => ['.kick', '.names', '.bottom'].map(s => h.querySelector(s)?.getBoundingClientRect().top ?? -1)")
        assert order[0] >= 0 and order[0] < order[1] < order[2], order
        assert h.evaluate("h => [...h.querySelectorAll('*')].every(e => parseFloat(getComputedStyle(e).fontSize) < 30)"), 'hero still has a giant number'
        cd = h.locator('.bottom .cd').inner_text()
        assert re.search(r'Hôm nay · còn \d\d:\d\d:\d\d|Còn \d+ ngày|Đang diễn ra hôm nay', cd), cd
        assert h.evaluate("h => getComputedStyle(h.querySelector('.names')).fontFamily").startswith('Archivo')
    check('hero (mẫu A): kind and date, names, then countdown and ekip on one line', hero_layout_a)
    def hero_days_match_list():
        seed = {k: v for k, v in SEED.items() if k != 'orgs/mthanglee/weddings/a'}
        g = b.new_page(viewport={'width': 390, 'height': 844})
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'vo@test.vn'}}; localStorage.setItem('sotay2-tab','upcoming')")
        g.goto(BASE)
        expect(g.locator('.hero .cd')).to_have_text('Còn 5 ngày')   # same count as the list row (calendar days)
    check('hero countdown counts calendar days like the list', hero_days_match_list)
    def hero_timer_steady():
        seed = dict(SEED); k, w = W('a', bride='Thanh Huyền', groom='Văn Thương', date=d(0), times={'tDepart': '18:00', 'tArrive': '18:30'}); seed[k] = w
        q = b.new_page(viewport={'width': 390, 'height': 844})
        q.clock.install(time=datetime.datetime(2026, 11, 17, 13, 7, 30, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        q.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'vo@test.vn'}}; localStorage.setItem('sotay2-tab','upcoming'); localStorage.setItem('sotay2-theme','dark')")
        q.goto(BASE)
        expect(q.locator('.hero .tnum')).to_be_visible()
        widths, tops = set(), set()
        for _ in range(12):
            widths.add(round(q.locator('.hero .tnum').bounding_box()['width'], 1))
            tops.add(round(q.locator('.hero .crew').bounding_box()['y'], 1) if q.locator('.hero .crew').count() else 0)
            q.clock.run_for(1000); q.wait_for_timeout(30)
        assert len(widths) == 1 and len(tops) == 1, (widths, tops)
    check('hero: the ticking timer never moves the ekip label', hero_timer_steady)
    def masthead():
        q = themed('vo@test.vn', 'light')
        expect(q.locator('.mast h1')).to_be_visible()
        r = q.evaluate("""() => { const m = document.querySelector('.mast'), box = s => m.querySelector(s).getBoundingClientRect()
          return { h1: box('h1'), date: box('.mast-date'), logo: box('.logo'), h1fs: parseFloat(getComputedStyle(m.querySelector('h1')).fontSize), datefs: parseFloat(getComputedStyle(m.querySelector('.mast-date')).fontSize) } }""")
        assert r['h1']['top'] < r['logo']['top'], r              # title on top, logo moved down
        assert r['h1fs'] >= 36, r['h1fs']                       # bigger title
        assert r['datefs'] == 19, r['datefs']                   # date keeps its size
        assert r['logo']['width'] <= 80, r['logo']               # smaller logo
        assert r['logo']['left'] > r['date']['right'] - 1 and abs((r['logo']['top'] + r['logo']['bottom']) / 2 - (r['date']['top'] + r['date']['bottom']) / 2) < 14, r   # logo on the date's line, to its right
    check('masthead: big title on top, date as before, small logo on the date line', masthead)
    SWIPE = """([sel, dx, dy]) => { const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.right - 30, y = r.top + r.height / 2
      const target = document.elementFromPoint(x - 60, y) || el   // a finger lands on whatever is under it
      const ev = (t, cx, cy) => target.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: cx, clientY: cy }))
      ev('pointerdown', x, y); for (let i = 1; i <= 6; i++) ev('pointermove', x + dx * i / 6, y + dy * i / 6); ev('pointerup', x + dx, y + dy) }"""
    def hide_page(user, touch=True, size=(390, 844)):
        seed = dict(SEED); k, w = W('hz', bride='Thu Hà', groom='Minh', date=d(9)); seed[k] = w
        g = b.new_page(viewport={'width': size[0], 'height': size[1]}, has_touch=touch, is_mobile=touch)
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'{user}'}}; localStorage.setItem('sotay2-tab','upcoming')")
        g.goto(BASE); expect(g.get_by_text('Thu Hà', exact=False).first).to_be_visible()
        return g
    ROW = '[data-wid="hz"]'
    def swipe_hide():
        g = hide_page('admin@test.vn')
        g.evaluate(SWIPE, [ROW, -120, 0]); g.wait_for_timeout(250)
        xo = g.locator(ROW).get_by_role('button', name='Xoá', exact=True)
        expect(xo).to_be_visible()
        xo.click(); g.wait_for_timeout(250)
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/hz').hidden") is True
        expect(g.locator(ROW)).to_have_count(0)
        g.get_by_role('button', name='Hoàn tác').click(); g.wait_for_timeout(250)
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/hz').hidden") is False
        expect(g.locator(ROW)).to_have_count(1)
    check('hide: swipe left reveals Xoá, hides, Hoàn tác restores', swipe_hide)
    def swipe_vertical():
        g = hide_page('admin@test.vn')
        g.evaluate(SWIPE, [ROW, 8, 80]); g.wait_for_timeout(250)
        expect(g.locator(ROW).get_by_role('button', name='Xoá', exact=True)).not_to_be_visible()
    check('hide: a vertical drag never reveals Xoá', swipe_vertical)
    def hover_hide():
        g = hide_page('admin@test.vn', touch=False, size=(1280, 900))
        btn = g.get_by_role('button', name='Ẩn Thu Hà & Minh khỏi Sổ Tay')
        expect(btn).not_to_be_visible()
        g.locator(ROW).hover(); expect(btn).to_be_visible()
        assert btn.bounding_box()['height'] >= 44
        btn.click(); g.wait_for_timeout(250)
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/hz').hidden") is True
    check('hide: on a computer, hovering a row shows the trash button', hover_hide)
    def hover_hide_real_mouse():
        for width in (1280, 800):
            g = hide_page('admin@test.vn', touch=False, size=(width, 900))
            r = g.locator(ROW).bounding_box()
            g.mouse.move(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
            btn = g.get_by_role('button', name='Ẩn Thu Hà & Minh khỏi Sổ Tay'); expect(btn).to_be_visible()
            bb = btn.bounding_box()
            cb = g.locator(ROW).get_by_role('button', name=re.compile('tư vấn')).bounding_box()
            assert bb['x'] >= cb['x'] + cb['width'] or bb['x'] + bb['width'] <= cb['x'] or bb['y'] >= cb['y'] + cb['height'] or bb['y'] + bb['height'] <= cb['y'], (width, 'trash covers consult', bb, cb)
            g.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, steps=12)
            g.mouse.down(); g.mouse.up(); g.wait_for_timeout(250)
            assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/hz').hidden") is True, width
            g.close()
    check('hide: a real mouse can reach and click the trash button (wide and narrow), not over Chưa tư vấn', hover_hide_real_mouse)
    def hide_viewer():
        g = hide_page('xem@test.vn')
        g.evaluate(SWIPE, [ROW, -120, 0]); g.wait_for_timeout(250)
        expect(g.get_by_role('button', name='Xoá', exact=True)).to_have_count(0)
        expect(g.get_by_role('button', name=re.compile('khỏi Sổ Tay'))).to_have_count(0)
    check('hide: viewers can neither swipe nor hover-hide', hide_viewer)
    def hidden_out_of_counts():
        g = hide_page('admin@test.vn')
        n0 = int(re.search(r'\d+', g.get_by_role('button', name='Cần hẹn tư vấn').inner_text()).group(0))
        g.evaluate(SWIPE, [ROW, -120, 0]); g.wait_for_timeout(200)
        g.locator(ROW).get_by_role('button', name='Xoá', exact=True).click(); g.wait_for_timeout(250)
        n1 = int(re.search(r'\d+', g.get_by_role('button', name='Cần hẹn tư vấn').inner_text()).group(0))
        assert n1 == n0 - 1, (n0, n1)
        g.get_by_placeholder(re.compile('Tìm tên')).fill('Thu Hà'); g.wait_for_timeout(200)
        expect(g.get_by_text('Thu Hà', exact=False)).to_have_count(0)
    check('hide: hidden weddings leave counts and search', hidden_out_of_counts)
    def hidden_page(user):
        seed = dict(SEED)
        k, w = W('hc', bride='Ngọc', groom='Tú', date=d(20), notes='ghi chú riêng', hidden=True, hiddenAt=1, source={'cal': 'framevis', 'eventId': 'ev-hc', 'bookingId': 'bk', 'title': 'Cưới Ngọc Tú'}); seed[k] = w
        k, w = W('hm', bride='Mai', groom='Khoa', date=d(5), hidden=True, hiddenAt=2); seed[k] = w
        seed['invites/HCtokenHCtokenHCtokenHCtokenHC12'] = {'org': 'mthanglee', 'weddingId': 'hc', 'kind': 'Cưới', 'status': 'open', 'seen': True, 'answers': {}, 'prefill': {'bride': 'Ngọc', 'phoneBride': '0905999888'}}
        seed['orgs/mthanglee/tasks/thc'] = {'title': 'Gửi ảnh Ngọc', 'body': '', 'due': None, 'done': False, 'weddingId': 'hc', 'assigneeEmail': None, 'createdByEmail': 'admin@test.vn', 'updatedAt': 1}
        g = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(seed)}; window.__USER={{email:'{user}'}}; localStorage.setItem('sotay2-tab','more')")
        g.goto(BASE); expect(g.get_by_role('heading', name='Thêm')).to_be_visible()
        return g
    def hidden_list():
        g = hidden_page('admin@test.vn')
        entry = g.get_by_role('button', name=re.compile('Đã ẩn'))
        expect(entry).to_contain_text('2')
        entry.click(); expect(g.get_by_role('heading', name='Đã ẩn')).to_be_visible()
        rows = g.locator('[data-hid]')
        expect(rows).to_have_count(2)
        assert rows.nth(0).get_attribute('data-hid') == 'hc', 'newest date first'
        rows.nth(1).get_by_role('button', name='Hiện lại').click(); g.wait_for_timeout(250)
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/hm').hidden") is False
        expect(rows).to_have_count(1)
    check('Đã ẩn lists hidden weddings, newest date first, with Hiện lại', hidden_list)
    def hidden_purge():
        g = hidden_page('admin@test.vn')
        g.get_by_role('button', name=re.compile('Đã ẩn')).click()
        msgs = []
        g.on('dialog', lambda dl: (msgs.append(dl.message), dl.accept()))
        g.locator('[data-hid="hc"]').get_by_role('button', name='Xoá hẳn').click(); g.wait_for_timeout(250)
        assert msgs and 'Không khôi phục được' in msgs[0] and 'Google Lịch' in msgs[0], msgs
        c = g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/hc')")
        assert c and c.get('purged') is True and not c.get('bride') and not c.get('notes'), c
        assert isinstance(c.get('serverAt'), (int, float)), c
        assert c['source']['eventId'] == 'ev-hc', c
        assert g.evaluate("() => window.__store.get('invites/HCtokenHCtokenHCtokenHCtokenHC12')") is None, 'form link removed'
        g.locator('[data-hid="hm"]').get_by_role('button', name='Xoá hẳn').click(); g.wait_for_timeout(250)
        assert g.evaluate("() => window.__store.get('orgs/mthanglee/weddings/hm')") in (None,), 'manual profile deleted'
        expect(g.locator('[data-hid]')).to_have_count(0)
        expect(g.get_by_role('button', name=re.compile('Đã ẩn'))).to_have_count(0)
    check('Xoá hẳn purges calendar profiles and deletes manual ones', hidden_purge)
    def hidden_viewer():
        g = hidden_page('xem@test.vn')
        expect(g.get_by_role('button', name=re.compile('Đã ẩn'))).to_have_count(0)
    check('viewer has no Đã ẩn entry', hidden_viewer)
    def purged_task():
        g = hidden_page('admin@test.vn')
        g.get_by_role('button', name=re.compile('Đã ẩn')).click()
        g.on('dialog', lambda dl: dl.accept())
        g.locator('[data-hid="hc"]').get_by_role('button', name='Xoá hẳn').click(); g.wait_for_timeout(250)
        g.get_by_role('button', name='Việc', exact=True).first.click()
        expect(g.get_by_text('Gửi ảnh Ngọc')).to_be_visible()
        expect(g.get_by_text('Chưa có tên')).to_have_count(0)
        g.get_by_text('Gửi ảnh Ngọc').click()
        expect(g.get_by_role('button', name=re.compile('Mở hồ sơ'))).to_have_count(0)
    check('a task linked to a deleted-for-good profile becomes a general task', purged_task)
    FEED = {'cats': [{'key': 'dinh-hon', 'label': 'Đính hôn', 'url': 'https://mthangleestudio.com/bao-gia/dinh-hon/', 'sheets': [
        {'name': 'Gói A', 'url': 'https://mthangleestudio.com/bao-gia/dinh-hon/goi-a/', 'count': 2, 'thumb': None},
        {'name': 'Gói B phóng sự trọn ngày hai máy', 'url': 'https://mthangleestudio.com/bao-gia/dinh-hon/goi-b/', 'count': 1, 'thumb': None, 'long': 'Gói Phóng sự trọn ngày hai máy'}]}]}
    def prices_page(user, feed='ok', clear=True):
        g = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
        if feed == 'ok': g.route('**/bao-gia/index.json', lambda r: r.fulfill(json=FEED, headers={'access-control-allow-origin': '*'}))
        else: g.route('**/bao-gia/index.json', lambda r: r.abort())
        g.clock.install(time=datetime.datetime(2026, 11, 17, 10, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
        g.add_init_script(f"window.__SEED={json.dumps(SEED)}; window.__USER={json.dumps({'email': user})}; " + ("if (!sessionStorage.__init) { sessionStorage.__init = 1; localStorage.setItem('sotay2-tab','upcoming'); localStorage.removeItem('sotay2-prices-feed'); localStorage.removeItem('sotay2-prices-open') };" if clear else '')
            + "window.__copied=[]; navigator.clipboard.writeText = x => (window.__copied.push(x), Promise.resolve())")
        g.goto(BASE)
        return g
    def prices_tab():
        g = prices_page('admin@test.vn')
        names = g.locator('.nav button').all_inner_texts()
        assert [n.strip() for n in names] == ['Sắp tới', 'Việc', 'Thợ', 'Báo giá', 'Chấm công', 'Thêm'], names
        g.locator('.nav button', has_text='Báo giá').click()
        expect(g.get_by_role('heading', name='Báo giá')).to_be_visible()
        row = g.get_by_role('button', name=re.compile('^Đính hôn'))
        expect(row).to_have_attribute('aria-expanded', 'false')
        expect(row).to_contain_text('2 báo giá')
        row.click(); expect(row).to_have_attribute('aria-expanded', 'true')
        sheets = g.locator('[data-cat="dinh-hon"] .psheet')
        expect(sheets).to_have_count(2)
        sheets.nth(0).get_by_role('button', name='Copy link Gói A').click()
        expect(g.get_by_text('Đã copy link Gói A')).to_be_visible()
        g.locator('[data-cat="dinh-hon"]').get_by_role('button', name='Copy link báo giá Đính hôn').click()
        expect(g.get_by_text('Đã copy link báo giá Đính hôn')).to_be_visible()
        assert g.evaluate('window.__copied') == ['https://mthangleestudio.com/bao-gia/dinh-hon/goi-a/', 'https://mthangleestudio.com/bao-gia/dinh-hon/'], g.evaluate('window.__copied')
        expect(sheets.nth(1).get_by_role('link', name='Xem Gói B phóng sự trọn ngày hai máy')).to_have_attribute('href', 'https://mthangleestudio.com/bao-gia/dinh-hon/goi-b/')
        assert g.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'overflow'
        lr = g.locator('.prices .list').bounding_box()
        for el in g.locator('.psheet a, .psheet button').all():
            bb = el.bounding_box(); assert bb['x'] + bb['width'] <= lr['x'] + lr['width'] + 0.5, ('clipped in the list', el.inner_text(), bb, lr)
        for t in g.locator('.psheet .pname').all():
            assert t.evaluate('e => e.scrollWidth <= e.clientWidth + 1'), ('sheet name cut off', t.inner_text())
        g.reload()
        expect(g.get_by_role('button', name=re.compile('^Đính hôn'))).to_have_attribute('aria-expanded', 'true')
        row = g.get_by_role('button', name=re.compile('^Đính hôn')); row.click(); expect(row).to_have_attribute('aria-expanded', 'false')
        g.close()
    check('Báo giá tab: between Thợ and Thêm; rows expand to sheets; copy sheet and category links', prices_tab)
    def prices_offline():
        g = prices_page('admin@test.vn', feed='fail')
        g.locator('.nav button', has_text='Báo giá').click()
        for lab in ['Đính hôn', 'Tiệc báo hỷ', 'Ngày cưới', 'Hôn phối', 'Destination']:
            expect(g.get_by_role('button', name='Copy link báo giá ' + lab)).to_be_visible()
        g.get_by_role('button', name='Copy link báo giá Hôn phối').click()
        assert g.evaluate('window.__copied') == ['https://mthangleestudio.com/bao-gia/hon-phoi/']
        g.get_by_role('button', name=re.compile('^Ngày cưới')).click()
        expect(g.get_by_text('Chưa tải được danh sách báo giá')).to_be_visible()
        g.close()
        g = prices_page('admin@test.vn', clear=False)
        g.locator('.nav button', has_text='Báo giá').click()
        expect(g.get_by_role('button', name=re.compile('^Đính hôn'))).to_contain_text('2 báo giá')
        g.unroute('**/bao-gia/index.json'); g.route('**/bao-gia/index.json', lambda r: r.abort())
        g.reload()
        expect(g.get_by_role('button', name=re.compile('^Đính hôn'))).to_contain_text('2 báo giá')
        g.close()
    check('Báo giá offline: category links still copy; sheets come from the last good list', prices_offline)
    def prices_viewer_role():
        g = prices_page('xem@test.vn')
        expect(g.locator('.nav button', has_text='Báo giá')).to_be_visible()
        g.close()
    check('Báo giá tab is there for viewers too', prices_viewer_role)
    def prices_refresh():
        g = prices_page('admin@test.vn')
        g.locator('.nav button', has_text='Báo giá').click()
        expect(g.get_by_role('button', name=re.compile('^Đính hôn'))).to_contain_text('2 báo giá')
        more = {'cats': [{**FEED['cats'][0], 'sheets': FEED['cats'][0]['sheets'] + [{'name': 'Gói C', 'url': 'https://mthangleestudio.com/bao-gia/dinh-hon/goi-c/', 'count': 1, 'thumb': None}]}]}
        g.unroute('**/bao-gia/index.json'); g.route('**/bao-gia/index.json', lambda r: r.fulfill(json=more, headers={'access-control-allow-origin': '*'}))
        g.locator('.nav button', has_text='Thợ').click()
        g.locator('.nav button', has_text='Báo giá').click()
        expect(g.get_by_role('button', name=re.compile('^Đính hôn'))).to_contain_text('3 báo giá')
        g.close()
    check('Báo giá refreshes its list each time the tab opens (a sheet published meanwhile shows up)', prices_refresh)

    b.close()

print('\n%d failed' % len(fails) if fails else '\nall passed')
sys.exit(1 if fails else 0)
