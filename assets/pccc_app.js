/* Dieu huong tab, dong bo ngu canh du an va khoi dong nap du lieu QCVN 06 */
// ===== TABS =====
function showTab(id, btn){
  document.querySelectorAll('.tab-content').forEach(function(t){ t.classList.remove('active'); });
  document.querySelectorAll('.tab-btn').forEach(function(b){ b.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
  if(id === 'tab2'){ runSearch(); }
  if(id === 'tab3' && !libInited.kt){ buildLibContent('kt'); libInited.kt=true; }
}

function toggleHint(id){
  var el = document.getElementById(id);
  if(el){ el.classList.toggle('open'); }
}

function syncPcccProjectBanner(){
  var bar = document.getElementById('pcccProjectBanner');
  var ctx = window.EW_SUITE_BRIDGE && window.EW_SUITE_BRIDGE.getProjectContext ? window.EW_SUITE_BRIDGE.getProjectContext() : null;
  if(!bar || !ctx) return;
  var addr = window.EW_SUITE_BRIDGE.formatProjectAddress ? window.EW_SUITE_BRIDGE.formatProjectAddress(ctx) : (ctx.province || '');
  bar.style.display = 'block';
  bar.innerHTML = '<strong>Công trình (SSOT):</strong> ' + escapeHtml(ctx.projectName || ctx.projectCode || '--')
    + ' · Chủ đầu tư: ' + escapeHtml(ctx.clientName || '--')
    + ' · Địa điểm: ' + escapeHtml(addr || '--')
    + (ctx.preparedBy ? ' · Lập: ' + escapeHtml(ctx.preparedBy) : '');
}
window.addEventListener('storage', function(ev){ if(ev.key === 'ew_project_context_v1') syncPcccProjectBanner(); });

// Khoi dong
(function(){
  var el = document.getElementById('results-empty');
  el.innerHTML = '&#8987; Đang tải dữ liệu QCVN 06...';
  el.style.display = 'block';
  Promise.all([
    fetch('./app_data.json')
      .then(function(r){ if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
    fetch('./data/qcvn06/entry_map.json')
      .then(function(r){ return r.ok ? r.json() : {}; })
      .catch(function(){ return {}; })
  ])
    .then(function(payload){
      var d = payload[0];
      var entryMap = payload[1];
      QCVN_DATA  = d.qcvn_data;
      QCVN_DATA.entries.forEach(function(entry){
        if(entryMap[entry.id]) Object.assign(entry, entryMap[entry.id]);
      });
      RULES_META = d.rules_meta;
      TD_DATA    = d.td_data;
      _dataReady = true;
      _buildRules();
      if(typeof onNhomChange === 'function') onNhomChange();
      el.innerHTML = 'Nhập thông tin nhà và nhấn <strong>Tra cứu</strong> để xem yêu cầu PCCC.';
      initFromURL();
      syncPcccProjectBanner();
    })
    .catch(function(e){
      el.innerHTML = '<span style="color:#c62828">&#9888; Không tải được dữ liệu ('
        + e.message + '). Mở file qua web server hoặc tải bản offline.</span>';
    });
})();
