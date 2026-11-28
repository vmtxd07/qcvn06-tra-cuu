/* Tra cuu theo du an (Tab 1), hien thi ket qua va thu vien tham duyet PCCC (Tab 3) */
// ===== FORM INPUT =====
function getVal(id){ return document.getElementById(id).value.trim(); }
function getNum(id){ var v=parseFloat(getVal(id)); return isNaN(v)?0:v; }
function getInt(id){ var v=parseInt(getVal(id));   return isNaN(v)?0:v; }
function getCctn(){
  var r=document.querySelector('input[name="cctn"]:checked');
  return r ? r.value : 'khong';
}

// ===== CHAY KIEM TRA =====
function runCheck(){
  var nhom = getVal('f-nhom');
  if(!nhom){ alert('Vui lòng chọn Nhóm công năng.'); return; }
  var rawH = document.getElementById('f-chieu-cao').value.trim();
  if(!rawH || !(parseFloat(rawH) > 0)){ alert('Vui lòng nhập Chiều cao PCCC (m > 0) để tránh kết luận sai.'); return; }

  var sanhR = document.querySelector('input[name="sanh_thong_tang"]:checked');
  var inp = {
    nhom:             nhom,
    chieu_cao:        parseFloat(rawH),
    so_tang:          Math.max(1, getInt('f-so-tang')),
    tang_ham:         parseInt(getVal('f-tang-ham'))||0,
    bac:              getVal('f-bac'),
    dien_tich:        getNum('f-dien-tich'),
    so_nguoi:         getNum('f-so-nguoi'),
    cctn:             getCctn(),
    sanh_thong_tang:  sanhR ? sanhR.value : 'khong'
  };

  var wrapper = document.getElementById('results-wrapper');
  wrapper.innerHTML = '';
  document.getElementById('results-empty').style.display = 'none';

  var lastBlock = '';
  for(var i=0; i<RULES.length; i++){
    var rule   = RULES[i];
    var result = rule.check(inp);
    if(result === null) continue;

    if(rule.block !== lastBlock){
      var bt = document.createElement('div');
      bt.className = 'block-title';
      bt.textContent = rule.block;
      wrapper.appendChild(bt);
      lastBlock = rule.block;
    }

    var badgeClass = {ok:'badge-ok', info:'badge-info', warn:'badge-warn', req:'badge-req'}[result.type] || 'badge-info';
    var badgeText  = {ok:'&#10003; Không yêu cầu', info:'&#8505; Thông tin', warn:'&#9888; Chú ý', req:'&#10007; Bắt buộc'}[result.type] || '&#8505;';
    var sd1html = rule.sd1 ? '<span class="sd1-tag">SĐ1</span>' : '';
    var detailHtml = escapeHtml(rule.detail || '');

    var card = document.createElement('div');
    card.className = 'rule-card';

    var header = document.createElement('div');
    header.className = 'rule-card-header';
    header.onclick = function(){ toggleDetail(this); };
    header.innerHTML =
      '<span class="badge ' + badgeClass + '">' + badgeText + '</span>' +
      '<div style="flex:1">' +
        '<div class="rule-title">' + escapeHtml(rule.title) + sd1html + '</div>' +
        '<div class="rule-msg ' + result.type + '">' + escapeHtml(result.msg) + '</div>' +
      '</div>' +
      '<span class="rule-clause">' + escapeHtml(rule.clause) + '</span>';

    var detail = document.createElement('div');
    detail.className = 'rule-detail';
    detail.innerHTML = detailHtml;

    card.appendChild(header);
    card.appendChild(detail);

    wrapper.appendChild(card);
  }

  // Ghi chu cuoi
  var note = document.createElement('div');
  note.style.cssText = 'background:#FFF8E1;border-radius:8px;padding:12px 16px;font-size:13px;color:#5D4037;margin-top:8px;line-height:1.6';
  note.innerHTML = '<strong>Lưu ý:</strong> Kết quả mang tính định hướng tham khảo. Một số yêu cầu phụ thuộc hạng nguy hiểm cháy (A/B/C/D/E) chưa nhập và các điều kiện cụ thể trong Phụ lục H. Luôn đối chiếu văn bản gốc QCVN 06:2022/BXD trước khi thẩm định.';
  wrapper.appendChild(note);

  showThamDuyet(inp);
}

function toggleDetail(headerEl){
  var detail = headerEl.nextElementSibling;
  if(detail) detail.classList.toggle('open');
}

function resetForm(){
  document.getElementById('f-nhom').value = '';
  document.getElementById('f-chieu-cao').value = '';
  document.getElementById('f-so-tang').value = '';
  document.getElementById('f-tang-ham').value = '0';
  document.getElementById('f-bac').value = '';
  document.getElementById('f-dien-tich').value = '';
  document.getElementById('f-so-nguoi').value = '';
  document.querySelector('input[name="sanh_thong_tang"][value="khong"]').checked = true;
  document.querySelector('input[name="cctn"][value="khong"]').checked = true;
  document.getElementById('results-wrapper').innerHTML = '';
  document.getElementById('results-empty').style.display = 'block';
  hideThamDuyet();
}

// ===== THU VIEN THAM DUYET (TAB 3) =====
var libInited = {kt: false, ht: false};

function switchLibTab(key, btn){
  document.querySelectorAll('.lib-tab-btn').forEach(function(b){ b.classList.remove('active'); });
  btn.classList.add('active');
  document.getElementById('lib-kt').style.display = key==='kt'?'block':'none';
  document.getElementById('lib-ht').style.display = key==='ht'?'block':'none';
  if(!libInited[key]){ buildLibContent(key); libInited[key]=true; }
}

function buildLibContent(key){
  var files = key==='kt' ? TD_DATA.kien_truc : TD_DATA.he_thong;
  var containerId = 'lib-'+key+'-content';
  var html = '';
  for(var i=0;i<files.length;i++){
    var f = files[i];
    var nhomTags = (f.nhom && f.nhom.length>0)
      ? f.nhom.map(function(n){return '<span class="lib-tag">'+escapeHtml(n)+'</span>';}).join('')
      : '<span class="lib-tag green">Chuyên ngành</span>';
    var ccInfo = '';
    if(f.cc_min!==null || f.cc_max!==null){
      ccInfo = ' &nbsp;<span style="font-size:11px;color:#888">CC: '
        +(f.cc_min!==null ? '>'+f.cc_min+'m' : '')
        +(f.cc_min!==null && f.cc_max!==null ? '–' : '')
        +(f.cc_max!==null ? '≤'+f.cc_max+'m' : '')
        +'</span>';
    }
    var rowCount = f.hang_muc ? f.hang_muc.length : 0;
    html += '<div class="lib-card">'
      +'<div class="lib-card-header" onclick="toggleLibCard(this)" data-idx="'+i+'" data-key="'+key+'">'
      +'<div class="lib-card-title">'+escapeHtml(f.tieu_de)+'</div>'
      +'<div class="lib-card-meta">'+nhomTags+ccInfo+'</div>'
      +'<span class="lib-card-meta" style="margin-left:8px">'+rowCount+' mục</span>'
      +'<span class="lib-card-arrow">&#9654;</span>'
      +'</div>'
      +'<div class="lib-card-body" id="lib-body-'+key+'-'+i+'"></div>'
      +'</div>';
  }
  document.getElementById(containerId).innerHTML = html;
}

function toggleLibCard(header){
  header.classList.toggle('open');
  var idx = header.dataset.idx;
  var key = header.dataset.key;
  var body = document.getElementById('lib-body-'+key+'-'+idx);
  if(body.classList.contains('open')){ body.classList.remove('open'); return; }
  // Lazy render content
  if(!body.dataset.rendered){
    var files = key==='kt' ? TD_DATA.kien_truc : TD_DATA.he_thong;
    var f = files[parseInt(idx)];
    body.innerHTML = buildTdHtml([f]);
    body.dataset.rendered = '1';
  }
  body.classList.add('open');
}

// ===== THAM DUYET PCCC =====
function matchTdFiles(fileList, nhom, cc){
  var out = [];
  for(var i=0;i<fileList.length;i++){
    var f = fileList[i];
    if(!f.nhom || f.nhom.length===0) continue;
    var ok = false;
    for(var j=0;j<f.nhom.length;j++){
      if(nhom===f.nhom[j]){ ok=true; break; }
    }
    if(!ok) continue;
    if(f.cc_min!==null && cc!==null && cc<=f.cc_min) continue;
    if(f.cc_max!==null && cc!==null && cc>f.cc_max) continue;
    out.push(f);
  }
  return out;
}

function buildTdHtml(files){
  var html='';
  for(var i=0;i<files.length;i++){
    var f=files[i];
    html+='<div class="td-file-header">'+escapeHtml(f.tieu_de)+'</div>';
    for(var j=0;j<f.hang_muc.length;j++){
      var r=f.hang_muc[j];
      if(!r.noi_dung && !r.quy_dinh) continue;
      var cap=r.cap===undefined?3:r.cap;
      var ndClass='td-nd'+(cap>=3?' cap'+(cap>=4?4:3):'');
      var nd=escapeHtml(r.noi_dung||'');
      if(!nd && r.quy_dinh) nd=escapeHtml(r.quy_dinh);
      html+='<div class="td-row cap'+cap+'">'
        +'<div class="td-stt">'+escapeHtml(r.stt||'')+'</div>'
        +'<div class="'+ndClass+'">'+nd+'</div>'
        +'<div class="td-ref">'+escapeHtml(r.khoan_dieu||'')+'</div>'
        +'</div>';
    }
  }
  return html;
}

function showThamDuyet(inp){
  var nhom=inp.nhom, cc=inp.chieu_cao||null;
  var section=document.getElementById('td-section');
  var ktPanel=document.getElementById('td-kt-panel');
  var htPanel=document.getElementById('td-ht-panel');
  var noMatch=document.getElementById('td-no-match');

  var ktFiles=matchTdFiles(TD_DATA.kien_truc,nhom,cc);
  var htFiles=matchTdFiles(TD_DATA.he_thong,nhom,cc);

  section.style.display='block';

  if(ktFiles.length>0){
    document.getElementById('td-kt-body').innerHTML=buildTdHtmlWithLink(ktFiles,'kt');
    var total=ktFiles.reduce(function(s,f){return s+f.hang_muc.length;},0);
    document.getElementById('td-kt-count').textContent=total+' hang muc';
    ktPanel.style.display='block';
  } else { ktPanel.style.display='none'; }

  if(htFiles.length>0){
    document.getElementById('td-ht-body').innerHTML=buildTdHtmlWithLink(htFiles,'ht');
    var htTotal=htFiles.reduce(function(s,f){return s+f.hang_muc.length;},0);
    document.getElementById('td-ht-count').textContent=htTotal+' hang muc';
    htPanel.style.display='block';
  } else { htPanel.style.display='none'; }

  noMatch.style.display=(ktFiles.length+htFiles.length===0)?'block':'none';
}

function buildTdHtmlWithLink(files, libKey){
  var html='';
  for(var i=0;i<files.length;i++){
    var f=files[i];
    var libFiles=libKey==='kt'?TD_DATA.kien_truc:TD_DATA.he_thong;
    var libIdx=-1;
    for(var j=0;j<libFiles.length;j++){if(libFiles[j].id===f.id){libIdx=j;break;}}
    var linkBtn=libIdx>=0
      ?'<button class="td-link-btn" data-lk="'+libKey+'" data-li="'+libIdx+'" onclick="goToLibrary(this.dataset.lk,+this.dataset.li)">&#128279; Xem trong Thu vien</button>'
      :'';
    html+='<div class="td-file-header">'+escapeHtml(f.tieu_de)+' '+linkBtn+'</div>';
    for(var k=0;k<f.hang_muc.length;k++){
      var r=f.hang_muc[k];
      if(!r.noi_dung&&!r.quy_dinh) continue;
      var cap=r.cap===undefined?3:r.cap;
      var ndClass='td-nd'+(cap>=3?' cap'+(cap>=4?4:3):'');
      var nd=escapeHtml(r.noi_dung||'');
      if(!nd&&r.quy_dinh) nd=escapeHtml(r.quy_dinh);
      html+='<div class="td-row cap'+cap+'">'
        +'<div class="td-stt">'+escapeHtml(r.stt||'')+'</div>'
        +'<div class="'+ndClass+'">'+nd+'</div>'
        +'<div class="td-ref">'+escapeHtml(r.khoan_dieu||'')+'</div>'
        +'</div>';
    }
  }
  return html;
}

function goToLibrary(libKey,idx){
  var tabBtns=document.querySelectorAll('.tab-btn');
  showTab('tab3',tabBtns[1]);
  var libBtns=document.querySelectorAll('.lib-tab-btn');
  if(libKey==='ht'){ switchLibTab('ht',libBtns[1]); }
  else { switchLibTab('kt',libBtns[0]); }
  setTimeout(function(){
    var header=document.querySelector('[data-idx="'+idx+'"][data-key="'+libKey+'"]');
    if(header){
      if(!header.classList.contains('open')) toggleLibCard(header);
      header.scrollIntoView({behavior:'smooth',block:'start'});
    }
  },100);
}

function hideThamDuyet(){
  var s=document.getElementById('td-section');
  if(s) s.style.display='none';
}

function toggleTdPanel(header){
  header.classList.toggle('open');
  var body=header.nextElementSibling;
  if(body) body.classList.toggle('open');
}
