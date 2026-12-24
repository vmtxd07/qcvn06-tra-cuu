import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createFakeElement(tag, id = '') {
  const classes = new Set();
  const children = [];
  let _innerHTML = '';
  return {
    tagName: tag.toUpperCase(),
    id,
    value: '',
    checked: false,
    dataset: {},
    style: {},
    children,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c) => (classes.has(c) ? classes.delete(c) : classes.add(c)),
      contains: (c) => classes.has(c),
    },
    set className(v) {
      classes.clear();
      String(v || '').split(/\s+/).filter(Boolean).forEach((x) => classes.add(x));
    },
    get className() {
      return [...classes].join(' ');
    },
    textContent: '',
    set innerHTML(v) {
      _innerHTML = String(v || '');
      children.length = 0;
    },
    get innerHTML() {
      if (_innerHTML) return _innerHTML;
      return children.map((c) => c.outerHTML || c.innerHTML || c.textContent || '').join('');
    },
    get outerHTML() {
      return `<${tag} class="${this.className}">${this.innerHTML || this.textContent}</${tag}>`;
    },
    appendChild(child) {
      children.push(child);
      _innerHTML = '';
      return child;
    },
    querySelectorAll: () => [],
    scrollIntoView: () => {},
  };
}

function loadAppContext() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const appData = JSON.parse(fs.readFileSync(path.join(ROOT, 'app_data.json'), 'utf8'));
  const entryMap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/qcvn06/entry_map.json'), 'utf8'));

  const elements = new Map();
  const ids = [
    'f-nhom', 'fg-hang', 'f-hang', 'f-chieu-cao', 'f-so-tang', 'f-tang-ham',
    'f-bac', 'f-dien-tich', 'f-so-nguoi', 'results-wrapper', 'results-empty',
    'td-section', 'td-kt-panel', 'td-ht-panel', 'td-kt-body', 'td-ht-body',
    'td-kt-count', 'td-ht-count', 'td-no-match', 'pcccProjectBanner',
    's-query', 's-sd1only', 's-stats', 's-results', 'search-history',
    'lib-kt', 'lib-ht', 'lib-kt-content', 'lib-ht-content', 'ref-modal',
  ];
  for (const id of ids) {
    const el = createFakeElement(id === 'fg-hang' ? 'div' : 'input', id);
    if (id === 'fg-hang' || id === 'td-section') el.style.display = 'none';
    elements.set(id, el);
  }
  elements.get('f-tang-ham').value = '0';

  const radios = {
    'input[name="sanh_thong_tang"]:checked': createFakeElement('input'),
    'input[name="cctn"]:checked': createFakeElement('input'),
    'input[name="sanh_thong_tang"][value="khong"]': createFakeElement('input'),
    'input[name="cctn"][value="khong"]': createFakeElement('input'),
  };
  radios['input[name="sanh_thong_tang"]:checked'].value = 'khong';
  radios['input[name="cctn"]:checked'].value = 'khong';

  const alerts = [];
  const document = {
    getElementById: (id) => elements.get(id) || null,
    querySelector: (sel) => radios[sel] || null,
    querySelectorAll: () => [],
    createElement: (tag) => createFakeElement(tag),
  };

  const sandbox = {
    console,
    document,
    alerts,
    alert: (msg) => alerts.push(String(msg)),
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    history: { replaceState: () => {} },
    URLSearchParams,
    fetch: (url) => {
      if (url.includes('app_data.json')) {
        return Promise.resolve({ ok: true, status: 200, json: async () => appData });
      }
      if (url.includes('entry_map.json')) {
        return Promise.resolve({ ok: true, status: 200, json: async () => entryMap });
      }
      return Promise.resolve({ ok: false, status: 404 });
    },
    setTimeout,
    clearTimeout,
    addEventListener: () => {},
  };
  sandbox.window = sandbox;

  const ctx = vm.createContext(sandbox);
  for (const file of ['pccc_checks.js', 'pccc_search.js', 'pccc_tham_duyet.js', 'pccc_app.js']) {
    const code = fs.readFileSync(path.join(ROOT, 'assets', file), 'utf8');
    vm.runInContext(code, ctx, { filename: file });
  }

  return { html, appData, ctx, sandbox, elements, alerts };
}

test('index.html exposes F5 hang selector hidden by default with empty default option', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /<select id="f-nhom" onchange="onNhomChange\(\)">/);
  assert.match(html, /<div class="form-group" id="fg-hang" style="display:none">/);
  assert.match(html, /<select id="f-hang">/);
  assert.match(html, /<option value="">-- Chọn hạng \(A÷E\) --<\/option>/);
  for (const h of ['A', 'B', 'C1', 'C2', 'C3', 'C4', 'D', 'E']) {
    assert.match(html, new RegExp(`<option value="${h}">`));
  }
  assert.doesNotMatch(html, /<option value="C">/);
});

test('CHECKS has exactly 21 rules matching RULES_META and all run cleanly', async () => {
  const { appData, ctx, sandbox } = loadAppContext();
  await new Promise((r) => setTimeout(r, 20));

  const checks = vm.runInContext('CHECKS', ctx);
  const checkKeys = Object.keys(checks);
  assert.equal(checkKeys.length, 21);
  assert.equal(sandbox.RULES.length, 21);
  assert.deepEqual(checkKeys, appData.rules_meta.map((r) => r.id));

  for (const nhom of ['F1.1', 'F1.3', 'F2.1', 'F5.1']) {
    const inp = {
      nhom,
      hang: nhom === 'F5.1' ? 'C' : '',
      chieu_cao: 30,
      so_tang: 10,
      tang_ham: 1,
      bac: 'II',
      dien_tich: 1200,
      so_nguoi: 60,
      cctn: 'khong',
      sanh_thong_tang: 'co',
    };
    for (const key of checkKeys) {
      const res = checks[key](inp);
      if (res !== null) {
        assert.ok(['ok', 'info', 'warn', 'req'].includes(res.type), `${key} invalid type`);
        assert.equal(typeof res.msg, 'string');
        assert.ok(res.msg.length > 0);
      }
    }
  }
});

test('UI toggles hang field for F5.x and shows missing-data state when hang is empty', async () => {
  const { ctx, sandbox, elements, alerts } = loadAppContext();
  await new Promise((r) => setTimeout(r, 20));

  elements.get('f-nhom').value = 'F5.1';
  sandbox.onNhomChange();
  assert.equal(elements.get('fg-hang').style.display, '');

  elements.get('f-chieu-cao').value = '12';
  elements.get('f-so-tang').value = '1';
  elements.get('f-dien-tich').value = '400';
  elements.get('f-so-nguoi').value = '10';
  elements.get('f-hang').value = '';

  sandbox.runCheck();
  assert.equal(alerts.length, 0);
  const rendered = elements.get('results-wrapper').innerHTML;
  assert.match(rendered, /Chua du du lieu: chon hang nguy hiem chay/);

  const checks = vm.runInContext('CHECKS', ctx);
  const missingInp = {
    nhom: 'F5.1', hang: '', chieu_cao: 12, so_tang: 1,
    tang_ham: 0, bac: 'II', dien_tich: 400, so_nguoi: 10, cctn: 'khong',
  };
  for (const id of ['r_loi_ra_so', 'r_buong_thang', 'r_hong_nuoc', 'r_hut_xa_khoi', 'r_khoang_dem']) {
    const res = checks[id](missingInp);
    assert.equal(res.type, 'warn', `${id} must warn when hang missing`);
    assert.equal(res.msg, 'Chua du du lieu: chon hang nguy hiem chay');
  }

  elements.get('f-nhom').value = 'F1.3';
  elements.get('f-hang').value = 'A';
  sandbox.onNhomChange();
  assert.equal(elements.get('fg-hang').style.display, 'none');
  assert.equal(elements.get('f-hang').value, '');
});

test('F5 + hang A/B/C/D/E produce distinct outcomes matching existing QCVN rules', async () => {
  const { ctx, appData } = loadAppContext();
  await new Promise((r) => setTimeout(r, 20));
  const checks = vm.runInContext('CHECKS', ctx);

  const base = {
    nhom: 'F5.1', chieu_cao: 12, so_tang: 1, tang_ham: 0,
    bac: 'II', dien_tich: 400, so_nguoi: 10, cctn: 'khong',
  };

  // r_loi_ra_so (3.2.5f, 3.2.6.1d): A/B >5 -> req; C >25 -> req; san hang C >1000 m2 chi canh bao vi nguong tinh theo gian phong; D/E -> ok
  assert.equal(checks.r_loi_ra_so({ ...base, hang: 'A' }).type, 'req');
  assert.equal(checks.r_loi_ra_so({ ...base, hang: 'B' }).type, 'req');
  for (const h of ['C1', 'C2', 'C3', 'C4', 'C']) {
    assert.equal(checks.r_loi_ra_so({ ...base, hang: h }).type, 'ok');
    assert.equal(checks.r_loi_ra_so({ ...base, hang: h, dien_tich: 1200 }).type, 'warn');
    const byPeople = checks.r_loi_ra_so({ ...base, hang: h, so_nguoi: 26 });
    assert.equal(byPeople.type, 'req');
    assert.match(byPeople.msg, /3\.2\.5f/);
  }
  assert.equal(checks.r_loi_ra_so({ ...base, hang: 'D', dien_tich: 1200 }).type, 'ok');
  assert.equal(checks.r_loi_ra_so({ ...base, hang: 'E', dien_tich: 1200 }).type, 'ok');

  // r_buong_thang (3.4.13): A/B <=28m -> req; C1..C4/C/D/E <=28m -> info; >28m differentiates C1..C4/E vs D
  assert.equal(checks.r_buong_thang({ ...base, hang: 'A' }).type, 'req');
  assert.equal(checks.r_buong_thang({ ...base, hang: 'B' }).type, 'req');
  for (const h of ['C1', 'C2', 'C3', 'C4', 'C']) {
    assert.equal(checks.r_buong_thang({ ...base, hang: h }).type, 'info');
    const over28 = checks.r_buong_thang({ ...base, hang: h, chieu_cao: 32 });
    assert.equal(over28.type, 'req');
    assert.match(over28.msg, /khong co nguoi lam viec thuong xuyen/);
  }
  assert.equal(checks.r_buong_thang({ ...base, hang: 'D' }).type, 'info');
  assert.equal(checks.r_buong_thang({ ...base, hang: 'E' }).type, 'info');
  assert.match(checks.r_buong_thang({ ...base, hang: 'E', chieu_cao: 32 }).msg, /khong co nguoi lam viec thuong xuyen/);
  assert.match(checks.r_buong_thang({ ...base, hang: 'D', chieu_cao: 32 }).msg, /3\.4\.13c/);

  // r_hong_nuoc (5.2.1, Bang 12): moi hang deu phai co, hang chi doi luu luong
  for (const h of ['A', 'B', 'C1', 'C2', 'C3', 'C4', 'C']) {
    const r = checks.r_hong_nuoc({ ...base, hang: h });
    assert.equal(r.type, 'req');
    assert.match(r.msg, /: 2 x 2,5 L\/s .*; 3 x 2,5 L\/s/);
  }
  for (const h of ['D', 'E']) {
    const r = checks.r_hong_nuoc({ ...base, hang: h });
    assert.equal(r.type, 'req');
    assert.match(r.msg, /: 1 x 2,5 L\/s .*; 1 x 2,5 L\/s/);
  }

  // r_hut_xa_khoi (D.2c / D.2f):
  // - A/B/C1..C3 with bac I..IV -> req (D.2f), no 'neu thuoc C1-C3'
  // - C4 chi thuoc D.2f o bac IV; D, E khong thuoc D.2f o bac nao
  // - legacy 'C' -> warn 'Chon chi tiet C1-C4' on D.2f-dependent check
  for (const h of ['A', 'B', 'C1', 'C2', 'C3']) {
    const r = checks.r_hut_xa_khoi({ ...base, hang: h });
    assert.equal(r.type, 'req');
    assert.match(r.msg, /D\.2f/);
    assert.doesNotMatch(r.msg, /neu thuoc C1-C3/);
  }
  for (const h of ['C4', 'D', 'E']) {
    assert.equal(checks.r_hut_xa_khoi({ ...base, hang: h }).type, 'ok');
    const r4 = checks.r_hut_xa_khoi({ ...base, hang: h, bac: 'IV' });
    assert.equal(r4.type, h === 'C4' ? 'req' : 'ok');
    if (h === 'C4') assert.match(r4.msg, /D\.2f/);
  }
  const legacyC = checks.r_hut_xa_khoi({ ...base, hang: 'C' });
  assert.equal(legacyC.type, 'warn');
  assert.match(legacyC.msg, /Chon chi tiet C1-C4/);

  // r_khoang_dem (D.10 / 3.4.13): A/B <=28m -> req; C1..C4/C/D/E <=28m -> ok
  assert.equal(checks.r_khoang_dem({ ...base, hang: 'A' }).type, 'req');
  assert.equal(checks.r_khoang_dem({ ...base, hang: 'B' }).type, 'req');
  for (const h of ['C1', 'C2', 'C3', 'C4', 'C', 'D', 'E']) {
    assert.equal(checks.r_khoang_dem({ ...base, hang: h }).type, 'ok');
  }
});

test('Tham duyet table renders full quy_dinh and ghi_chu with dash fallback for empty fields', async () => {
  const { appData, sandbox, elements } = loadAppContext();
  await new Promise((r) => setTimeout(r, 20));

  const sampleFile = {
    id: 'test_td',
    tieu_de: 'Test TD',
    nhom: ['F5.1'],
    cc_min: null,
    cc_max: null,
    hang_muc: [
      {
        stt: '1',
        cap: 1,
        noi_dung: 'Hang muc A',
        quy_dinh: 'Quy dinh chi tiet rat dai '.repeat(12) + 'KET THUC',
        ghi_chu: 'Ghi chu day du khong bi cat',
        khoan_dieu: '3.2.5',
      },
      {
        stt: '2',
        cap: 3,
        noi_dung: '',
        quy_dinh: 'Chi co quy dinh',
        ghi_chu: '',
        khoan_dieu: '',
      },
    ],
  };

  const libHtml = sandbox.buildTdHtml([sampleFile]);
  const linkHtml = sandbox.buildTdHtmlWithLink([sampleFile], 'kt');

  for (const html of [libHtml, linkHtml]) {
    assert.match(html, /class="td-qd"/);
    assert.match(html, /class="td-gc"/);
    assert.match(html, /Quy dinh chi tiet rat dai .*KET THUC/);
    assert.match(html, /Ghi chu day du khong bi cat/);
    assert.match(html, /Chi co quy dinh/);
    assert.match(html, />—<\/div>/);
  }

  // Real data check from app_data.json via showThamDuyet
  const longItem = appData.td_data.kien_truc
    .flatMap((f) => f.hang_muc)
    .find((r) => r.quy_dinh && r.quy_dinh.length > 300 && r.ghi_chu);
  assert.ok(longItem, 'expected a real td_data item with long quy_dinh and ghi_chu');

  sandbox.showThamDuyet({ nhom: 'F5.1', chieu_cao: 12 });
  const ktHtml = elements.get('td-kt-body').innerHTML;
  assert.match(ktHtml, /class="td-qd"/);
  assert.match(ktHtml, /class="td-gc"/);
});

test('r_hanh_lang theo 3.3.6: nguong theo so nguoi, khong theo chieu cao', async () => {
  const { ctx, appData } = loadAppContext();
  await new Promise((r) => setTimeout(r, 20));
  const check = vm.runInContext('CHECKS', ctx).r_hanh_lang;
  const wide = /-> rong >= 1,2 m/;
  const normal = /-> Hanh lang >= 1,0 m.*>= 0,7 m/;

  for (const chieu_cao of [9, 28, 30, 60]) {
    for (const nhom of ['F1.1', 'F1.2', 'F1.3', 'F1.4']) {
      assert.match(check({ nhom, chieu_cao, so_nguoi: 15 }).msg, normal);
      assert.match(check({ nhom, chieu_cao, so_nguoi: 16 }).msg, wide);
    }
    for (const nhom of ['F2.1', 'F3.1', 'F4.1', 'F4.3', 'F5.1']) {
      assert.match(check({ nhom, chieu_cao, so_nguoi: 50 }).msg, normal);
      assert.match(check({ nhom, chieu_cao, so_nguoi: 51 }).msg, wide);
    }
  }
  const missing = check({ nhom: 'F3.1', chieu_cao: 30, so_nguoi: 0 });
  assert.equal(missing.type, 'warn');
  assert.match(missing.msg, /Chua nhap so nguoi/);

  const meta = appData.rules_meta.find((r) => r.id === 'r_hanh_lang');
  assert.equal(meta.clause, '3.3.6');
  assert.doesNotMatch(meta.detail, /PCCC >28|0,9 m/);
});

async function loadChecks() {
  const { ctx, appData } = loadAppContext();
  await new Promise((r) => setTimeout(r, 20));
  return { checks: vm.runInContext('CHECKS', ctx), appData };
}
const NHA = {
  nhom: 'F4.3', hang: '', chieu_cao: 12, so_tang: 5, tang_ham: 0, bac: 'II',
  dien_tich: 400, so_nguoi: 40, cctn: 'khong', sanh_thong_tang: 'khong',
};
// Moi dong: [thay doi dau vao, type, mau phai co, mau khong duoc co]
function bang(check, rows) {
  for (const [doi, type, co, khong] of rows) {
    const r = check({ ...NHA, ...doi });
    const nhan = `${JSON.stringify(doi)} -> ${r && r.type}: ${r && r.msg}`;
    assert.equal(r && r.type, type, nhan);
    if (co) assert.match(r.msg, co, nhan);
    if (khong) assert.doesNotMatch(r.msg, khong, nhan);
  }
}

test('Thoat nan: so loi ra (3.2.5, 3.2.6), ban thang (3.4.1), buong thang (3.4.11-3.4.13)', async () => {
  const { checks } = await loadChecks();
  bang(checks.r_loi_ra_so, [
    [{}, 'req', /3\.2\.6\.1a/, /3\.2\.6\.1b/],
    [{ so_nguoi: 49, nhom: 'F1.4' }, 'ok'],
    [{ so_nguoi: 50, nhom: 'F1.4' }, 'req', /3\.2\.6\.1b/],
    [{ so_nguoi: 0, nhom: 'F1.4' }, 'warn', /Chua nhap so nguoi/],
    // Ngoai le 1 loi ra 3.2.6.2a theo ba nac chieu cao
    [{ chieu_cao: 15, dien_tich: 300, so_nguoi: 20 }, 'warn', /3\.2\.6\.2/],
    [{ chieu_cao: 15, dien_tich: 301, so_nguoi: 20 }, 'req'],
    [{ chieu_cao: 15, dien_tich: 300, so_nguoi: 21 }, 'req'],
    [{ chieu_cao: 21, dien_tich: 200, so_nguoi: 20 }, 'warn'],
    [{ chieu_cao: 21, dien_tich: 201, so_nguoi: 20 }, 'req'],
    [{ chieu_cao: 25, dien_tich: 150, so_nguoi: 15, cctn: 'co' }, 'warn'],
    [{ chieu_cao: 25, dien_tich: 150, so_nguoi: 15, cctn: 'chua_biet' }, 'warn'],
    // 3.2.6.2a.3: tren 21 m phai co chua chay tu dong
    [{ chieu_cao: 25, dien_tich: 150, so_nguoi: 15 }, 'req'],
    [{ chieu_cao: 25, dien_tich: 150, so_nguoi: 16 }, 'req'],
    [{ chieu_cao: 25.5, dien_tich: 100, so_nguoi: 10 }, 'req'],
    [{ dien_tich: 100, so_nguoi: 10, bac: 'V' }, 'req'],
    [{ dien_tich: 100, so_nguoi: 10, nhom: 'F1.1' }, 'req'],
    [{ dien_tich: 100, so_nguoi: 0 }, 'req', /nhap dien tich va so nguoi/],
    [{ nhom: 'F4.1', chieu_cao: 15, dien_tich: 500, so_nguoi: 120 }, 'warn'],
    [{ nhom: 'F4.1', chieu_cao: 15, dien_tich: 501, so_nguoi: 120 }, 'req'],
    [{ nhom: 'F1.3', dien_tich: 500 }, 'ok'],
    [{ nhom: 'F1.3', dien_tich: 501 }, 'warn', /3\.2\.6\.1c/],
    [{ nhom: 'F1.3', chieu_cao: 16 }, 'warn', /khan cap/],
    [{ nhom: 'F1.3', chieu_cao: 16, dien_tich: 501 }, 'warn', /3\.2\.6\.1c\).*khan cap/],
    [{ nhom: 'F1.3', dien_tich: 0 }, 'warn', /Chua nhap dien tich/],
    [{ nhom: 'F1.4', tang_ham: 1 }, 'warn', /3\.2\.6\.1e/],
    [{ nhom: 'F5.1', hang: 'A', so_nguoi: 5 }, 'ok'],
    [{ nhom: 'F5.1', hang: 'A', so_nguoi: 6 }, 'req'],
    [{ nhom: 'F5.1', hang: 'C2', so_nguoi: 25, dien_tich: 1000 }, 'ok'],
    [{ nhom: 'F5.1', hang: 'C2', so_nguoi: 25, dien_tich: 0 }, 'warn', /3\.2\.5f/],
    // Nguong ">1000 m2 moi tang" cua ban cu khong co trong quy chuan
    [{ nhom: 'F1.4', dien_tich: 5000 }, 'ok'],
  ]);
  bang(checks.r_ban_thang, [
    [{ nhom: 'F1.1', so_nguoi: 15 }, 'info', /Ban thang >= 1,0 m/],
    [{ nhom: 'F1.1', so_nguoi: 16 }, 'info', /Ban thang >= 1,2 m/],
    [{ nhom: 'F1.1', so_nguoi: 16, chieu_cao: 29 }, 'info', /1,35 m/],
    [{ so_nguoi: 200 }, 'info', /Ban thang >= 0,9 m/],
    [{ so_nguoi: 201 }, 'info', /Ban thang >= 1,2 m/],
    [{ so_nguoi: 201, so_tang: 1 }, 'info', /Ban thang >= 0,9 m/],
    [{ so_nguoi: 201, so_tang: 1, tang_ham: 1 }, 'info', /Ban thang >= 1,2 m/],
    [{ nhom: 'F1.1', chieu_cao: 28, so_tang: 9 }, 'info', null, /1,35 m/],
    [{ nhom: 'F1.1', chieu_cao: 28, so_tang: 10 }, 'info', /1,35 m \(H\.2\.9\.1\)/],
    [{ nhom: 'F3.4', chieu_cao: 28, so_tang: 10 }, 'info', />= 1,0 m \(H\.2\.10\.1\)/],
    [{ so_nguoi: 100, chieu_cao: 60 }, 'info', /Ban thang >= 0,9 m/, /1,2 m/],
    [{ so_nguoi: 15, chieu_cao: 15 }, 'info', /Ban thang >= 0,7 m/],
    [{ so_nguoi: 15, chieu_cao: 16 }, 'info', /Ban thang >= 0,9 m/],
    [{ nhom: 'F5.1', hang: 'D', so_nguoi: 201 }, 'info', /Ban thang >= 1,2 m/],
    [{ so_nguoi: 0 }, 'warn', /Chua nhap so nguoi/],
  ]);
  bang(checks.r_buong_thang, [
    [{ chieu_cao: 28 }, 'info', /L1/],
    [{ chieu_cao: 28.5 }, 'req', /N1/],
    [{ chieu_cao: 9 }, 'info', /L2/],
    [{ chieu_cao: 13 }, 'info', null, /L2/],
    [{ chieu_cao: 9, bac: 'IV' }, 'info', null, /L2/],
    [{ tang_ham: 2 }, 'info', /3\.4\.13b/],
    [{ nhom: 'F1.3', chieu_cao: 50 }, 'req', /3\.2\.6\.2c/],
    [{ nhom: 'F1.3', chieu_cao: 51 }, 'req', null, /3\.2\.6\.2c/],
    [{ nhom: 'F5.1', hang: 'A' }, 'req', /thuong xuyen/],
    [{ nhom: 'F5.1', hang: 'D', chieu_cao: 30 }, 'req', /20 m/, /tru nha khong co nguoi/],
    [{ nhom: 'F5.1', hang: 'E', chieu_cao: 30 }, 'req', /20 m/],
  ]);
});

test('Lanh nan, vung an toan (A.2.20, A.3.2) va vat lieu hoan thien (Bang B.8, A.2.25.2, A.3.1.13)', async () => {
  const { checks } = await loadChecks();
  for (const id of ['r_tang_lanh_nan', 'r_vung_an_toan']) {
    bang(checks[id], [
      [{ chieu_cao: 100 }, 'ok'],
      [{ chieu_cao: 101 }, 'req'],
      [{ chieu_cao: 120, cctn: 'co' }, 'warn', /CA bao chay/],
      [{ chieu_cao: 120, cctn: 'chua_biet' }, 'warn'],
      [{ chieu_cao: 121, cctn: 'co' }, 'req'],
    ]);
  }
  bang(checks.r_vung_an_toan, [
    [{ chieu_cao: 130 }, 'req', /KHONG duoc dung loai 4/],
    [{ chieu_cao: 130, nhom: 'F1.3' }, 'req', /ke ca loai 4/],
    [{ nhom: 'F1.1', chieu_cao: 28, so_tang: 10 }, 'ok'],
    [{ nhom: 'F1.1', chieu_cao: 28.5 }, 'req', /2,8 m2.*H\.2\.9\.1/],
    [{ nhom: 'F3.4', chieu_cao: 35 }, 'req', /2,65 m2.*0,75 m2.*0,5 m2.*H\.2\.10\.1/],
    [{ nhom: 'F3.4', chieu_cao: 110, cctn: 'co' }, 'req', /H\.2\.10\.1/],
    [{ nhom: 'F1.2', chieu_cao: 35 }, 'warn', /H\.2\.11\.1/],
  ]);
  bang(checks.r_vat_lieu_hoan_thien, [
    [{ chieu_cao: 28, so_tang: 9 }, 'req', /thang may CV2, .* CV3; .* CV3 va CV4/],
    [{ chieu_cao: 28.5, so_tang: 9 }, 'req', /thang may CV1, .* CV2; .* CV2 va CV3/],
    [{ chieu_cao: 28, so_tang: 10 }, 'req', /thang may CV1/],
    [{ chieu_cao: 50, so_tang: 17 }, 'req', /thang may CV1/],
    [{ chieu_cao: 50, so_tang: 18 }, 'req', /thang may CV0/],
    [{ nhom: 'F3.1', chieu_cao: 51 }, 'req', /thang may CV0/],
    [{ chieu_cao: 51 }, 'req', /khong chay \(A\.2\.25\.2;/],
    [{ nhom: 'F1.3', chieu_cao: 75 }, 'req', /thang may CV0/, /khong chay/],
    [{ nhom: 'F1.3', chieu_cao: 76 }, 'req', /A\.3\.1\.13/],
    // A.3.1.13 chi cho F1.3 >75 m, khong phai moi nha >28 m
    [{ nhom: 'F4.1', chieu_cao: 30 }, 'req', /thang may CV0, .* CV1; .* CV1 va CV2/, /khong chay/],
    [{ nhom: 'F3.3' }, 'req', /3\.5\.9/],
    [{ nhom: 'F1.1' }, 'req', null, /H\.2/],
    [{ nhom: 'F1.1', so_tang: 10 }, 'req', /khong nguy hiem hon CV1, ke ca phu san \(H\.2\.9\.1\)/],
    [{ nhom: 'F3.4', chieu_cao: 35 }, 'req', /khong nguy hiem hon CV1, ke ca phu san \(H\.2\.10\.1\)/],
    [{ nhom: 'F1.4' }, 'info'],
  ]);
});

test('Ngan chay lan: 4.5, 4.32, 4.33, sanh thong tang 4.35', async () => {
  const { checks } = await loadChecks();
  bang(checks.r_ngan_cach_f13, [
    [{ nhom: 'F1.3', bac: 'I' }, 'req', /EI 45.*REI 60/],
    [{ nhom: 'F1.3', bac: 'III' }, 'req', /EI 45.*REI 45/],
    [{ nhom: 'F1.3', bac: 'IV' }, 'req', /EI 15/],
    [{ nhom: 'F1.3', bac: 'V' }, 'req', /khong neu gia tri/],
    [{ nhom: 'F1.3', bac: '' }, 'req', /EI 45.*EI 15/],
    [{ nhom: 'F1.3', chieu_cao: 76 }, 'req', /REI 150/],
  ]);
  assert.equal(checks.r_ngan_cach_f13(NHA), null);
  bang(checks.r_dai_ngan_chay, [
    [{ cctn: 'co' }, 'ok', /4\.32\.2/],
    [{ cctn: 'chua_biet' }, 'warn'],
    [{ bac: 'III' }, 'req', /30 cm.*1,2 m, E 60, K0.*>= 1 m/, /0,9 m/],
  ]);
  bang(checks.r_dai_ngang, [
    [{ chieu_cao: 15, so_tang: 4, cctn: 'co' }, 'ok'],
    [{ chieu_cao: 15, so_tang: 3 }, 'ok'],
    [{ chieu_cao: 14.9, so_tang: 4 }, 'ok'],
    [{ chieu_cao: 15, so_tang: 4, cctn: 'chua_biet' }, 'warn'],
    [{ chieu_cao: 15, so_tang: 4, bac: 'III' }, 'req', /1,0 m.*0,6 m.*6 mm/, /0,8 m/],
  ]);
  assert.equal(checks.r_sanh_thong_tang(NHA), null);
  bang(checks.r_sanh_thong_tang, [[{ sanh_thong_tang: 'co' }, 'req', /mot khoang chay.*EI \(EIW\) 60.*E 45.*2,5 m.*Cho phep dat sprinkler/]]);
});

test('Cap nuoc, chua chay tu dong: 5.2.1, Bang 11, Bang 12, 4.31', async () => {
  const { checks } = await loadChecks();
  const f5 = (bac, hang) => ({ nhom: 'F5.1', bac, hang });
  bang(checks.r_hong_nuoc, [
    [{ so_tang: 1, chieu_cao: 4, dien_tich: 50 }, 'req', /<=10 tang: 1 tia .*, 2 tia/],
    [{ so_tang: 10 }, 'req', /<=10 tang/],
    [{ so_tang: 11 }, 'req', />10 tang: 2 tia .*, 3 tia/],
    [{ nhom: 'F1.3', so_tang: 16 }, 'req', /<=16 tang: 1 tia/],
    [{ nhom: 'F1.3', so_tang: 17 }, 'req', /17-25 tang: 2 tia/],
    [{ nhom: 'F1.3', so_tang: 26 }, 'req', /khong co dong/],
    [{ nhom: 'F1.4', so_tang: 6 }, 'info', /1\.1\.2/],
    [{ nhom: 'F1.4', so_tang: 7 }, 'req'],
    [{ nhom: 'F2.1' }, 'req', /300 cho/],
    [{ chieu_cao: 50 }, 'req', null, /5\.2\.2/],
    [{ chieu_cao: 51 }, 'req', /4 tia x 2,5 L\/s \(5\.2\.2\)/],
    [f5('III', 'B'), 'req', /2 x 2,5 L.*3 x 2,5 L/],
    [f5('III', 'D'), 'req', /1 x 2,5 L.*2 x 2,5 L/],
    [f5('IV', 'A'), 'req', /2 x 2,5 L.*3 x 2,5 L/],
    [f5('IV', 'C1'), 'req', /2 x 2,5 \(S0, S1\).*3 x 2,5 .*2 x 5 .*4 x 2,5/],
    [f5('V', 'C1'), 'req', /2 x 2,5 L.*2 x 5 L/],
    [f5('V', 'A'), 'warn', /khong co dong/],
    [f5('', 'C1'), 'req', /chon bac/],
    [{ ...f5('I', 'C1'), chieu_cao: 51 }, 'req', /4 tia x 5 L/],
  ]);
  bang(checks.r_cctn, [
    // 28 m va 3500 m2 cua ban cu khong phai nguong cua QCVN 06
    [{ nhom: 'F3.1', chieu_cao: 60, dien_tich: 9000 }, 'info', /4\.31/, /Bang 12/],
    [{ cctn: 'co' }, 'ok'],
    [{ nhom: 'F1.1', chieu_cao: 28, so_tang: 9 }, 'info'],
    [{ nhom: 'F1.1', chieu_cao: 29 }, 'req', /H\.2\.9\.1/],
    [{ nhom: 'F1.1', chieu_cao: 29, cctn: 'chua_biet' }, 'warn'],
    [{ nhom: 'F3.4', chieu_cao: 20, so_tang: 10 }, 'req', /H\.2\.10\.1/],
    [{ nhom: 'F1.2', chieu_cao: 29 }, 'warn', /neu la nha ngu.*H\.2\.11\.1/],
    [{ nhom: 'F1.3', chieu_cao: 75 }, 'info'],
    [{ nhom: 'F1.3', chieu_cao: 76 }, 'req', /A\.3\.1\.16/],
  ]);
});

test('Chua chay va cuu nan: 6.2, 6.3, 6.12, 6.13', async () => {
  const { checks } = await loadChecks();
  bang(checks.r_thang_may_cc, [
    [{ chieu_cao: 28 }, 'ok'],
    [{ chieu_cao: 29 }, 'req', /6\.13/],
    [{ nhom: 'F1.3', chieu_cao: 50 }, 'ok'],
    [{ nhom: 'F1.3', chieu_cao: 51 }, 'req'],
    [{ tang_ham: 2 }, 'warn', />9 m/],
    [{ nhom: 'F1.1', chieu_cao: 28, so_tang: 9 }, 'ok'],
    [{ nhom: 'F1.1', chieu_cao: 28, so_tang: 10 }, 'req', />=2 thang.*H\.2\.9\.1/],
    [{ nhom: 'F3.4', chieu_cao: 28, so_tang: 10 }, 'req', />=2 thang.*H\.2\.10\.1/],
    [{ nhom: 'F3.4', chieu_cao: 35, so_tang: 10 }, 'req', /6\.13.*>=2 thang.*H\.2\.10\.1/],
    [{ nhom: 'F1.2', chieu_cao: 28, so_tang: 10 }, 'warn', /H\.2\.11\.1/, />9 m/],
    [{ nhom: 'F1.2', chieu_cao: 28, so_tang: 10, tang_ham: 2 }, 'warn', /H\.2\.11\.1.*>9 m.*6\.13/],
    [{ nhom: 'F1.1', chieu_cao: 28, so_tang: 10, tang_ham: 2 }, 'req', /H\.2\.9\.1.*>9 m.*6\.13/],
  ]);
  bang(checks.r_tang_lanh_nan, [
    [{ chieu_cao: 35 }, 'ok', null, /Vung an toan/],
    [{ nhom: 'F1.1', chieu_cao: 28 }, 'ok', null, /Vung an toan/],
    [{ nhom: 'F1.1', chieu_cao: 35 }, 'ok', /xem quy tac Vung an toan/],
  ]);
  bang(checks.r_bai_do_xe, [
    [{ chieu_cao: 15 }, 'info', /<=60 m/],
    [{ chieu_cao: 16, so_nguoi: 50 }, 'warn', /18 m/],
    [{ chieu_cao: 16, so_nguoi: 51 }, 'req', /Bang 15/],
    [{ chieu_cao: 16, so_nguoi: 0 }, 'req'],
    [{ chieu_cao: 29, so_nguoi: 50 }, 'req'],
    [{ nhom: 'F1.3', chieu_cao: 29 }, 'req', /dai >= 15 m/],
    [{ nhom: 'F5.1', hang: 'A', dien_tich: 300, so_tang: 1 }, 'info', /300 m2/],
    [{ nhom: 'F5.1', hang: 'A', dien_tich: 300, so_tang: 2 }, 'req', /Bang 16/],
    [{ nhom: 'F5.1', hang: 'A', dien_tich: 300, so_tang: 1, tang_ham: 1 }, 'req', /Bang 16/],
    [{ nhom: 'F5.1', hang: 'C1' }, 'warn', /bac V/],
    [{ nhom: 'F5.1', hang: 'C1', chieu_cao: 29 }, 'req', /Bang 16/],
  ]);
  bang(checks.r_loi_vao_cao, [
    [{ chieu_cao: 15 }, 'ok'],
    [{ chieu_cao: 16 }, 'req', /0,85 m, cao >= 1,0 m.*1,1 m.*1,8 m/, /0,75/],
    [{ chieu_cao: 50 }, 'req', /tru tang 1/],
    [{ chieu_cao: 51 }, 'req', /50 m/, /tru tang 1/],
    [{ nhom: 'F1.3', chieu_cao: 40 }, 'ok', /khong ap dung/],
    [{ nhom: 'F5.1', hang: 'D' }, 'warn', /khi phai co bai do/],
    [{ nhom: 'F5.1', hang: 'C1', chieu_cao: 29 }, 'req'],
    [{ nhom: 'F5.1', hang: 'A', dien_tich: 100, so_tang: 1 }, 'info'],
  ]);
  // 75 mm la khe ho, ket qua khong doi theo chieu cao nha
  const thap = checks.r_khe_hor({ ...NHA, chieu_cao: 9 });
  assert.deepEqual(thap, checks.r_khe_hor({ ...NHA, chieu_cao: 90 }));
  bang(checks.r_khe_hor, [[{}, 'req', /75 mm/, /75 m[^m]/], [{ so_tang: 1 }, 'ok'], [{ so_tang: 1, tang_ham: 1 }, 'req']]);
});

test('Ngan khoi: thoat khoi D.2, D.3 va khoang dem 4.19, 4.28, 6.13, D.10', async () => {
  const { checks } = await loadChecks();
  const f5 = { nhom: 'F5.1', so_tang: 1 };
  bang(checks.r_hut_xa_khoi, [
    [{ chieu_cao: 28 }, 'warn', /D\.2c/, /D\.2a/],
    [{ chieu_cao: 29 }, 'req', /D\.2a/],
    [{ nhom: 'F1.3' }, 'ok'],
    [{ nhom: 'F1.3', tang_ham: 1 }, 'warn', /D\.2b/, /D\.2c/],
    [{ sanh_thong_tang: 'co' }, 'req', /D\.2e/],
    [{ so_tang: 6, cctn: 'co' }, 'warn', null, /D\.2c/],
    [{ so_tang: 7, cctn: 'co' }, 'warn', /D\.2c/],
    [{ ...f5, hang: 'C1' }, 'req', /D\.2f/],
    [{ ...f5, hang: 'C1', so_nguoi: 0 }, 'warn', /D\.2f/],
    [{ ...f5, hang: 'C1', bac: 'V' }, 'ok'],
    [{ ...f5, hang: 'C1', bac: '' }, 'warn', /D\.2f.*dang ke.*chon bac/],
    [{ ...f5, hang: 'C1', bac: '', so_tang: 2 }, 'warn', /D\.2f.*D\.2c/],
    [{ ...f5, hang: 'C1', bac: '', nhom: 'F5.2' }, 'warn', /D\.2f.*D\.2h/],
    [{ ...f5, hang: 'C4', bac: '' }, 'warn', /nha bac IV/],
    [{ ...f5, hang: 'D', chieu_cao: 30 }, 'req', /D\.2d/],
    [{ ...f5, hang: 'E', chieu_cao: 30 }, 'warn', /D\.2d/],
    [{ ...f5, hang: 'D', nhom: 'F5.2' }, 'warn', /D\.2h/],
  ]);
  bang(checks.r_khoang_dem, [
    [{}, 'ok'],
    [{ tang_ham: 1 }, 'req', /4\.28/, /D\.10g/],
    [{ tang_ham: 1, sanh_thong_tang: 'co' }, 'req', /D\.10g/],
    [{ nhom: 'F1.1', chieu_cao: 28, so_tang: 10 }, 'req', /6\.13, D\.10b/],
    [{ nhom: 'F3.4', chieu_cao: 28, so_tang: 10 }, 'req', /6\.13, D\.10b/],
    [{ nhom: 'F1.2', chieu_cao: 28, so_tang: 10 }, 'warn', /H\.2\.11\.1/],
    [{ chieu_cao: 29 }, 'req', /6\.13/],
    [{ nhom: 'F1.3', chieu_cao: 50 }, 'warn', /D\.10d/, /6\.13/],
    [{ nhom: 'F1.3', chieu_cao: 76 }, 'req', /chung cu PCCC >75 m/],
    [{ chieu_cao: 50 }, 'req', null, /nha cong cong PCCC/],
    [{ chieu_cao: 51 }, 'req', /nha cong cong PCCC >50 m/],
    [{ nhom: 'F5.1', hang: 'B' }, 'req', /4\.19/],
  ]);
});

test('Benh vien H.2.9.1 va nha tre Bang H.5, H.2.4', async () => {
  const { checks } = await loadChecks();
  const y = { nhom: 'F1.1' };
  bang(checks.r_benh_vien_cao, [
    [{ ...y, chieu_cao: 28, so_tang: 9 }, 'ok'],
    [{ ...y, chieu_cao: 28, so_tang: 10 }, 'req'],
    [{ ...y, chieu_cao: 29 }, 'req', /CHUA DAT.*bac chiu lua dang chon la II.*chua co chua chay/],
    [{ ...y, chieu_cao: 50, bac: 'I', cctn: 'co' }, 'req', /9 dieu kien/, /CHUA DAT/],
    [{ ...y, chieu_cao: 51 }, 'req', /VUOT/],
  ]);
  bang(checks.r_nha_tre, [
    [{ ...y, so_tang: 2, chieu_cao: 6 }, 'info'],
    [{ ...y, so_tang: 3, chieu_cao: 9 }, 'warn', /H\.2\.4\.4/],
    [{ ...y, so_tang: 3, chieu_cao: 9.5 }, 'req', /VUOT/],
    [{ ...y, so_tang: 4, chieu_cao: 9 }, 'req', /VUOT/],
    [{ ...y, so_tang: 2, chieu_cao: 6, bac: 'III' }, 'info'],
    [{ ...y, so_tang: 3, chieu_cao: 9, bac: 'III' }, 'req', /2 tang/],
    [{ ...y, so_tang: 2, chieu_cao: 6, bac: 'IV' }, 'req', /1 tang/],
  ]);
  assert.equal(checks.r_benh_vien_cao(NHA), null);
  assert.equal(checks.r_nha_tre(NHA), null);
});

test('Quet moi to hop: type hop le, dieu khoan dan chieu co trong du lieu, khong con ky hieu cu', async () => {
  const { checks, appData } = await loadChecks();
  const dieu = new Set(appData.qcvn_data.entries.map((e) => (e.clause || '').replace(/\.$/, '')));
  const nhoms = ['F1.1', 'F1.2', 'F1.3', 'F1.4', 'F2.1', 'F2.2', 'F2.3', 'F2.4', 'F3.1', 'F3.2', 'F3.3', 'F3.4', 'F3.5', 'F3.6', 'F4.1', 'F4.2', 'F4.3', 'F4.4', 'F5.1', 'F5.2', 'F5.3'];
  const msgs = new Set();
  for (const nhom of nhoms) for (const hang of nhom.startsWith('F5') ? ['', 'A', 'B', 'C1', 'C4', 'C', 'D', 'E'] : [''])
    for (const chieu_cao of [5, 20, 30, 60, 80, 110, 160]) for (const bac of ['', 'I', 'III', 'IV', 'V'])
      for (const cctn of ['co', 'khong', 'chua_biet']) for (const tang_ham of [0, 2]) for (const so_nguoi of [0, 10, 300]) {
        const inp = { nhom, hang, chieu_cao, bac, cctn, tang_ham, so_nguoi, so_tang: Math.max(1, Math.round(chieu_cao / 3.5)), dien_tich: so_nguoi ? 280 : 0, sanh_thong_tang: tang_ham ? 'co' : 'khong' };
        for (const [id, f] of Object.entries(checks)) {
          const r = f(inp);
          if (r === null) continue;
          assert.ok(['ok', 'info', 'warn', 'req'].includes(r.type), id);
          msgs.add(r.msg);
        }
      }
  const text = [...msgs].join('\n');
  assert.doesNotMatch(text, /undefined|NaN|\bH[123]\b|\bL3\b|Bang 3\.3\.4/);
  const nguon = text + '\n' + appData.rules_meta.map((r) => `${r.clause}\n${r.detail}`).join('\n');
  const dan = new Set([...nguon.matchAll(/(?<![\d.,A-Z])(?:[1-7]|A|D|H)(?:\.\d+){1,4}(?![\d,])/g)].map((m) => m[0]).filter((c) => /^\d\.\d+\.\d|^[ADH]|^[46]\.\d/.test(c)));
  assert.ok(dan.size > 40, String(dan.size));
  assert.deepEqual([...dan].filter((c) => !dieu.has(c)), []);
});
