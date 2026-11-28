/* Chuan hoa chuoi, tim kiem tu do, lich su, deep link va modal tham chieu dieu khoan */
// ===== TAB 2 – TIM KIEM =====
var secFilter = 'all';

function setSecFilter(el){
  document.querySelectorAll('.chip').forEach(function(c){ c.classList.remove('active'); });
  el.classList.add('active');
  secFilter = el.dataset.sec;
  runSearch();
}

function escapeHtml(s){
  if(!s) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// Sprint 2: Search khong dau
function normalizeStr(s){
  if(!s) return '';
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
}

function highlight(text, query){
  if(!query) return escapeHtml(text);
  var normText  = normalizeStr(text);
  var normQuery = normalizeStr(query);
  var qlen = normQuery.length;
  var result = '', i = 0, pos;
  while((pos = normText.indexOf(normQuery, i)) >= 0){
    result += escapeHtml(text.substring(i, pos));
    result += '<mark>' + escapeHtml(text.substring(pos, pos+qlen)) + '</mark>';
    i = pos + qlen;
  }
  result += escapeHtml(text.substring(i));
  return result;
}

// Sprint 2: Ranking
function scoreEntry(e, normQuery){
  if(!normQuery) return 0;
  var score = 0;
  var normClause = normalizeStr(e.canonical_clause || e.clause || e.derived_clause || '');
  var normText   = normalizeStr(e.text);
  // Exact clause ID match = cao nhat
  if(normClause === normQuery) score += 200;
  else if(normClause.indexOf(normQuery) === 0) score += 150;
  else if(normClause.indexOf(normQuery) >= 0) score += 100;
  // Heading match
  if(e.is_heading && normText.indexOf(normQuery) >= 0) score += 60;
  // Table match
  if(e.is_table) score += 20;
  // Text position (xuat hien som hon = tot hon)
  var pos = normText.indexOf(normQuery);
  if(pos >= 0) score += Math.max(0, 30 - Math.floor(pos/50));
  return score;
}

// Sprint 1: Copy citation
function copyEntry(idx){
  var e = window._searchResults[idx];
  if(!e) return;
  var citationClause = e.canonical_clause || e.clause || e.derived_clause;
  var text = 'QCVN 06:2022/BXD\n';
  if(citationClause) text += '§ ' + citationClause + '\n';
  text += e.section_label + '\n\n';
  if(e.is_table){
    // Copy table as plain text
    text += e.text;
  } else {
    text += e.text;
  }
  if(e.page) text += '\n\nTrang PDF: ' + e.page;
  navigator.clipboard.writeText(text).then(function(){
    var btn = document.getElementById('copy-btn-' + idx);
    if(btn){ btn.textContent = '✓ Đã copy'; btn.classList.add('copied');
      setTimeout(function(){ btn.textContent = '📋 Copy'; btn.classList.remove('copied'); }, 2000); }
  }).catch(function(){
    // Fallback cho trinh duyet khong ho tro
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    var btn = document.getElementById('copy-btn-' + idx);
    if(btn){ btn.textContent = '✓ Đã copy'; btn.classList.add('copied');
      setTimeout(function(){ btn.textContent = '📋 Copy'; btn.classList.remove('copied'); }, 2000); }
  });
}

// Sprint 1: Search history
var searchHistory = [];
try { searchHistory = JSON.parse(localStorage.getItem('qcvn_history') || '[]'); } catch(e){}

function addHistory(query){
  if(!query || query.length < 2) return;
  searchHistory = searchHistory.filter(function(h){ return h !== query; });
  searchHistory.unshift(query);
  if(searchHistory.length > 8) searchHistory = searchHistory.slice(0, 8);
  try { localStorage.setItem('qcvn_history', JSON.stringify(searchHistory)); } catch(e){}
}

function renderHistory(){
  var area = document.getElementById('search-history');
  var query = document.getElementById('s-query').value.trim();
  if(query || !searchHistory.length){ area.className = 'history-area'; return; }
  area.className = 'history-area visible';
  area.innerHTML = '<span class="history-label">Gần đây:</span>'
    + searchHistory.map(function(h){
        return '<button class="history-chip" onclick="applyHistory(' + JSON.stringify(h) + ')">' + escapeHtml(h) + '</button>';
      }).join('')
    + '<span class="history-clear" onclick="clearHistory()">✕ Xóa</span>';
}

function applyHistory(q){
  document.getElementById('s-query').value = q;
  runSearch();
}

function clearHistory(){
  searchHistory = [];
  try { localStorage.removeItem('qcvn_history'); } catch(e){}
  renderHistory();
}

// Sprint 1: Deep Link
function updateURL(query, sec){
  var params = new URLSearchParams();
  if(query) params.set('q', query);
  if(sec && sec !== 'all') params.set('sec', sec);
  var newURL = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
  history.replaceState(null, '', newURL);
}

function initFromURL(){
  var params = new URLSearchParams(window.location.search);
  var q = params.get('q');
  var sec = params.get('sec');
  var entryId = params.get('entry');
  if(entryId && QCVN_DATA){
    var directEntry = QCVN_DATA.entries.find(function(e){ return e.id === entryId; });
    if(directEntry){
      q = directEntry.canonical_clause || directEntry.clause || directEntry.derived_clause
        || directEntry.text.substring(0, 60);
      sec = directEntry.section_type === 'phan'
        ? String(directEntry.section_key)
        : (directEntry.section_type === 'phu_luc' ? directEntry.section_key : 'all');
    }
  }
  if(q){
    // Chuyen sang tab 2
    document.querySelectorAll('.tab-content').forEach(function(t){ t.classList.remove('active'); });
    document.querySelectorAll('.tab-btn').forEach(function(b){ b.classList.remove('active'); });
    document.getElementById('tab2').classList.add('active');
    document.querySelectorAll('.tab-btn')[2].classList.add('active');
    // Set filter
    if(sec){
      secFilter = sec;
      document.querySelectorAll('.chip').forEach(function(c){ c.classList.remove('active'); });
      var chip = document.querySelector('.chip[data-sec="' + sec + '"]');
      if(chip) chip.classList.add('active');
    }
    document.getElementById('s-query').value = q;
    runSearch();
    if(entryId){
      history.replaceState(null, '', window.location.pathname + '?entry=' + encodeURIComponent(entryId));
      setTimeout(function(){
        var target = document.getElementById('entry-' + entryId);
        if(target) target.scrollIntoView({behavior:'smooth', block:'center'});
      }, 80);
    }
  }
}

function onSearchInput(){
  runSearch();
  renderHistory();
}

function runSearch(){
  var raw   = document.getElementById('s-query').value || '';
  var query = raw.trim();
  var normQuery = normalizeStr(query);
  var sd1only = document.getElementById('s-sd1only').checked;
  if(!QCVN_DATA){ document.getElementById('s-results').innerHTML='<div class="no-results">&#8987; Đang tải dữ liệu, vui lòng chờ...</div>'; return; }
  var entries = QCVN_DATA.entries;

  // Sprint 1: update URL
  updateURL(query, secFilter);
  // Sprint 1: add to history khi co query
  if(query.length >= 2) addHistory(query);

  var results = entries.filter(function(e){
    if(sd1only && !e.sd1) return false;
    if(secFilter !== 'all'){
      if(e.section_type === 'phan' && String(e.section_key) !== secFilter) return false;
      if(e.section_type === 'phu_luc' && e.section_key !== secFilter) return false;
      if(e.section_type !== 'phan' && e.section_type !== 'phu_luc') return false;
    }
    if(!normQuery) return true;
    // Sprint 2: search khong dau
    var normText   = normalizeStr(e.text);
    var normClause = normalizeStr(e.canonical_clause || e.clause || e.derived_clause || '');
    return normText.indexOf(normQuery) >= 0 || normClause.indexOf(normQuery) >= 0;
  });

  // Sprint 2: Ranking
  if(normQuery){
    results.forEach(function(e){ e._score = scoreEntry(e, normQuery); });
    results.sort(function(a, b){ return b._score - a._score; });
  }

  var MAX = 200;
  var total = results.length;
  results = results.slice(0, MAX);
  window._searchResults = results;

  var stats = document.getElementById('s-stats');
  if(!query){
    stats.textContent = total + ' điều khoản. Nhập từ khóa để tìm kiếm.';
  } else {
    stats.textContent = total === 0 ? 'Không tìm thấy kết quả.' :
      'Hiển thị ' + results.length + ' / ' + total + ' kết quả cho "' + query + '".';
  }

  var container = document.getElementById('s-results');
  if(total === 0){
    container.innerHTML = '<div class="no-results">Không tìm thấy. Thử không dấu (vd: "thoat nan") hoặc số điều khoản ("3.4.2").</div>';
    return;
  }

  container.innerHTML = results.map(function(e, idx){
    var citationClause = e.canonical_clause || e.clause || e.derived_clause;
    var sd1span    = e.sd1 ? '<span class="sd1-tag">SD1</span>' : '';
    var clauseSpan = citationClause ? '<span class="ec-clause">&#167; ' + escapeHtml(citationClause) + '</span>' : '';
    var secSpan    = '<span class="ec-sec">' + escapeHtml((e.section_label||'').substring(0,30)) + '</span>';
    var pageSpan   = e.page ? '<span class="ec-page">PDF tr. ' + e.page + '</span>' : '';
    var entryLink  = '<a class="ec-link" href="?entry=' + encodeURIComponent(e.id) + '" title="Liên kết trực tiếp">#</a>';
    var hClass     = e.is_heading ? 'is-heading' : (e.is_table ? 'entry-table' : '');
    // Sprint 2: badge cho exact clause match
    var rankBadge  = (e._score >= 200) ? '<span class="rank-clause">Điều khoản khớp</span>' : '';
    var copyBtn    = '<button class="copy-btn" id="copy-btn-' + idx + '" onclick="copyEntry(' + idx + ')">&#128203; Copy</button>';

    var bodyHtml;
    if(e.is_table && e.html){
      var searchHint = query ? '<div style="font-size:11px;color:#888;margin-bottom:4px">Từ khóa: <mark>' + escapeHtml(query) + '</mark></div>' : '';
      bodyHtml = searchHint + e.html;
    } else {
      bodyHtml = '<div class="ec-text">' + highlight(e.text, query) + '</div>';
    }

    return '<div class="entry-card ' + hClass + '" id="entry-' + e.id + '">' +
             copyBtn +
             '<div class="ec-meta">' + clauseSpan + secSpan + pageSpan + sd1span + rankBadge + entryLink + '</div>' +
             bodyHtml +
           '</div>';
  }).join('');
}

function showRef(term, sec){
  var normQuery = normalizeStr(term);
  var entries = QCVN_DATA.entries;

  // Tim tat ca entries phu hop
  var results = entries.filter(function(e){
    if(sec && e.section_type === 'phan' && String(e.section_key) !== sec) return false;
    if(sec && e.section_type === 'phu_luc' && e.section_key !== sec) return false;
    var clause = e.canonical_clause || e.clause || e.derived_clause || ''; return normalizeStr(e.text).indexOf(normQuery) >= 0 ||
           normalizeStr(clause).indexOf(normQuery) >= 0;
  }).slice(0, 30);

  var modal = document.getElementById('ref-modal');
  var body  = document.getElementById('modal-body');
  var title = document.getElementById('modal-title');

  title.textContent = term + (sec ? ' — ' + (isNaN(sec) ? 'Phụ lục ' + sec : 'Phần ' + sec) : '');

  if(!results.length){
    body.innerHTML = '<p style="color:#888;padding:16px">Không tìm thấy nội dung cho "' + escapeHtml(term) + '".</p>';
  } else {
    body.innerHTML = results.map(function(e){
      var citationClause = e.canonical_clause || e.clause || e.derived_clause;
      var clauseHtml = citationClause ? '<span class="me-clause">&#167; ' + escapeHtml(citationClause) + '</span> ' : '';
      var secHtml = '<span class="me-sec">' + escapeHtml((e.section_label||'').substring(0,40)) + '</span>';
      var pageHtml = e.page ? '<span class="me-sec"> · PDF tr. ' + e.page + '</span>' : '';
      var contentHtml;
      if(e.is_table && e.html){
        contentHtml = '<div style="overflow-x:auto">' + e.html + '</div>';
      } else {
        contentHtml = '<div class="me-text">' + escapeHtml(e.text) + '</div>';
      }
      return '<div class="modal-entry">' + secHtml + pageHtml + '<br>' + clauseHtml + contentHtml + '</div>';
    }).join('');
    // Them link "Xem them trong Tab 2"
    var modal = document.getElementById('ref-modal');
    modal.dataset.term = term;
    modal.dataset.sec  = sec || '';
    body.innerHTML += '<div style="padding:12px 0;text-align:center">'
      + '<span class="modal-go" onclick="goFromModal()">&#128269; Xem thêm kết quả trong Tab Tìm kiếm</span>'
      + '</div>';
  }

  modal.classList.add('open');
}

function closeModal(e){
  if(e.target === document.getElementById('ref-modal'))
    document.getElementById('ref-modal').classList.remove('open');
}

function goFromModal(){
  var m = document.getElementById('ref-modal');
  searchAndGo(m.dataset.term, m.dataset.sec);
}

function searchAndGo(term, sec){
  document.getElementById('ref-modal').classList.remove('open');
  document.querySelectorAll('.hint-box.open').forEach(function(h){ h.classList.remove('open'); });
  document.querySelectorAll('.tab-content').forEach(function(t){ t.classList.remove('active'); });
  document.querySelectorAll('.tab-btn').forEach(function(b){ b.classList.remove('active'); });
  document.getElementById('tab2').classList.add('active');
  document.querySelectorAll('.tab-btn')[2].classList.add('active');
  secFilter = sec || 'all';
  document.querySelectorAll('.chip').forEach(function(c){ c.classList.remove('active'); });
  var chip = document.querySelector('.chip[data-sec="' + secFilter + '"]');
  if(chip) chip.classList.add('active');
  else document.querySelector('.chip[data-sec="all"]').classList.add('active');
  document.getElementById('s-query').value = term;
  runSearch();
  setTimeout(function(){
    var el = document.getElementById('s-results');
    if(el) el.scrollIntoView({behavior:'smooth', block:'start'});
  }, 80);
}
