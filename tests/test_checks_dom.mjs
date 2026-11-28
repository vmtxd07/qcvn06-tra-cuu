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
  const { ctx } = loadAppContext();
  await new Promise((r) => setTimeout(r, 20));
  const checks = vm.runInContext('CHECKS', ctx);

  const base = {
    nhom: 'F5.1', chieu_cao: 12, so_tang: 1, tang_ham: 0,
    bac: 'II', dien_tich: 400, so_nguoi: 10, cctn: 'khong',
  };

  // r_loi_ra_so (3.2.5f): A/B >5 -> req; C1..C4 (and legacy C) >25 or >1000m2 -> req; D/E -> ok
  assert.equal(checks.r_loi_ra_so({ ...base, hang: 'A' }).type, 'req');
  assert.equal(checks.r_loi_ra_so({ ...base, hang: 'B' }).type, 'req');
  for (const h of ['C1', 'C2', 'C3', 'C4', 'C']) {
    assert.equal(checks.r_loi_ra_so({ ...base, hang: h }).type, 'ok');
    assert.equal(checks.r_loi_ra_so({ ...base, hang: h, dien_tich: 1200 }).type, 'req');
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

  // r_hong_nuoc (Bang 11): A/B/C1..C4/C with DT >300 -> req; D/E with DT >300 -> ok
  for (const h of ['A', 'B', 'C1', 'C2', 'C3', 'C4', 'C']) {
    const r = checks.r_hong_nuoc({ ...base, hang: h });
    assert.equal(r.type, 'req');
    assert.match(r.msg, new RegExp(`F5 hang ${h} DT >300 m2/tang`));
  }
  assert.equal(checks.r_hong_nuoc({ ...base, hang: 'D' }).type, 'ok');
  assert.equal(checks.r_hong_nuoc({ ...base, hang: 'E' }).type, 'ok');

  // r_hut_xa_khoi (D.2c / D.2f):
  // - A/B/C1..C3 with bac I..IV -> req (D.2f), no 'neu thuoc C1-C3'
  // - C4/D/E with bac II -> ok (no D.2f trigger); with bac IV -> req (D.2f)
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
    assert.equal(r4.type, 'req');
    assert.match(r4.msg, /D\.2f/);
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
