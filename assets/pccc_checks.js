/* Khoi tao trang thai du lieu va 21 quy tac CHECKS theo QCVN 06:2022/BXD */
var QCVN_DATA=null,RULES_META=[],TD_DATA={kien_truc:[],he_thong:[]},_dataReady=false;

function nhomPrefix(nhom){return nhom ? nhom.substring(0,2) : '';}

var MISSING_HANG_MSG = 'Chua du du lieu: chon hang nguy hiem chay';
var LEGACY_C_MSG = 'Chon chi tiet C1-C4';
function normalizeHang(inp){
  var h = inp && inp.hang ? String(inp.hang).trim().toUpperCase() : '';
  return ['A','B','C1','C2','C3','C4','C','D','E'].indexOf(h) >= 0 ? h : '';
}
function isHangC123(h){ return h==='C1'||h==='C2'||h==='C3'; }
function isHangC(h){ return isHangC123(h)||h==='C4'||h==='C'; }
function missingHangResult(inp){
  if(nhomPrefix(inp && inp.nhom)==='F5' && !normalizeHang(inp)){
    return {type:'warn', msg:MISSING_HANG_MSG};
  }
  return null;
}

// ===== DIEU KIEN DUNG CHUNG =====
// 3.4.13: 'req' = phai co buong thang khong nhiem khoi; 'dk' = F5 C, E chi khi co nguoi lam viec thuong xuyen.
function canThangKhongNhiemKhoi(inp){
  var p=nhomPrefix(inp.nhom), hang=normalizeHang(inp);
  if(p==='F5' && (hang==='A'||hang==='B')) return 'req';
  if(!(inp.chieu_cao>28)) return '';
  return p==='F5' && (isHangC(hang)||hang==='E') ? 'dk' : 'req';
}
// 6.13: F1.3 >50 m, cac nhom khac >28 m (chua xet chieu sau ham >9 m).
function canThangMayChuaChay(inp){ return inp.chieu_cao>(inp.nhom==='F1.3' ? 50 : 28); }
// A.2.20, A.3.2.1: >100 m; chi tu >120 m neu co ca bao chay tu dong va chua chay tu dong.
function canLanhNan(inp){
  if(!(inp.chieu_cao>100)) return '';
  return inp.chieu_cao<=120 && inp.cctn!=='khong' ? 'dk' : 'req';
}
// H.2.9.1, H.2.10.1, H.2.11.1: co so y te PCCC >28 m hoac >9 tang. chac=false: nhom F1.2 con gom khach san, ky tuc xa.
function yTeCao(inp){
  if(!(inp.chieu_cao>28 || inp.so_tang>9)) return null;
  if(inp.nhom==='F1.1') return {ten:'benh vien', dieu:'H.2.9.1', chac:true};
  if(inp.nhom==='F3.4') return {ten:'nha kham da khoa ngoai tru', dieu:'H.2.10.1', chac:true};
  if(inp.nhom==='F1.2') return {ten:'nha ngu cua co so dieu duong', dieu:'H.2.11.1, H.2.9.1', chac:false};
  return null;
}
// 3.2.6.2 a), d): 'duoc' = dien tich, so nguoi, chieu cao nam trong gioi han xet 1 loi ra moi tang.
function xetMotLoiRa(inp){
  var nhom=inp.nhom, p=nhomPrefix(nhom), cc=inp.chieu_cao, dt=inp.dien_tich, nn=inp.so_nguoi;
  if(nhom==='F1.1' || !(nhom==='F1.2'||p==='F2'||p==='F3'||p==='F4') || inp.bac==='V' || cc>25) return 'khong';
  if(cc>21 && inp.cctn==='khong') return 'khong'; // 3.2.6.2a.3 bat buoc co ca bao chay va chua chay tu dong
  if(!(dt>0)) return 'thieu';
  if(nhom==='F4.1' && cc<=15 && dt<=500) return 'duoc';
  var g = cc<=15 ? [300,20] : cc<=21 ? [200,20] : [150,15];
  if(dt>g[0]) return 'khong';
  if(!(nn>0)) return 'thieu';
  return nn<=g[1] ? 'duoc' : 'khong';
}
// Bang 12 (PCCC den 50 m): [<=150 000 m3, >150 000 m3]
function luuLuongBang12(bac,hang){
  var abc = hang==='A'||hang==='B'||isHangC(hang), c=isHangC(hang);
  if(bac==='I'||bac==='II') return abc ? ['2 x 2,5','3 x 2,5'] : ['1 x 2,5','1 x 2,5'];
  if(bac==='III') return abc ? ['2 x 2,5','3 x 2,5'] : ['1 x 2,5','2 x 2,5'];
  if(bac==='IV') return c ? ['2 x 2,5 (S0, S1) hoac 3 x 2,5 (S2, S3)','2 x 5 (S0, S1) hoac 4 x 2,5 (S2, S3)'] : abc ? ['2 x 2,5','3 x 2,5'] : ['1 x 2,5','2 x 2,5'];
  if(bac==='V' && !(hang==='A'||hang==='B')) return c ? ['2 x 2,5','2 x 5'] : ['1 x 2,5','2 x 2,5'];
  return null;
}

const CHECKS = {
  r_loi_ra_so: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    var nhom=inp.nhom, p=nhomPrefix(nhom), hang=normalizeHang(inp), nn=inp.so_nguoi, dt=inp.dien_tich, req=[], dk=[];
    var mot=xetMotLoiRa(inp);
    if(['F1.1','F1.2','F2.1','F2.2'].indexOf(nhom)>=0 || p==='F3' || p==='F4'){
      var chung='Nhom '+nhom+': moi tang phai co >=2 loi ra thoat nan (3.2.6.1a)';
      if(mot==='duoc') dk.push(chung+'; dien tich, so nguoi va chieu cao nam trong gioi han co the xet 1 loi ra neu dat du cac dieu kien con lai cua 3.2.6.2 va 3.2.7');
      else if(mot==='thieu') req.push(chung+'; nhap dien tich va so nguoi/tang de xet ngoai le 1 loi ra (3.2.6.2)');
      else req.push(chung);
    }
    if(nn>=50 && mot!=='duoc') req.push('Tang co >=50 nguoi -> >=2 loi ra (3.2.6.1b)');
    if(p==='F5'){
      if((hang==='A'||hang==='B') && nn>5) req.push('F5 hang '+hang+' co >5 nguoi/ca -> >=2 loi ra (3.2.5f, 3.2.6.1d)');
      if(isHangC(hang) && nn>25) req.push('F5 hang '+hang+' co >25 nguoi/ca -> >=2 loi ra (3.2.5f, 3.2.6.1d)');
      if(isHangC(hang) && !(dt>0 && dt<=1000)) dk.push((dt>0 ? '' : 'Chua nhap dien tich. ')+'Gian phong hang '+hang+' >1000 m2 -> gian phong do phai co >=2 loi ra (3.2.5f)');
    }
    if(nhom==='F1.3'){
      if(!(dt>0 && dt<=500)) dk.push((dt>0 ? '' : 'Chua nhap dien tich. ')+'Neu tong dien tich can ho tren tang >500 m2 -> >=2 loi ra (3.2.6.1c); tu tren 500 den 550 m2 xet ngoai le 3.2.6.2c');
      if(inp.chieu_cao>15) dk.push('Neu tang chi co 1 loi ra: moi can ho o do cao >15 m phai co them loi ra khan cap (3.2.6.1c)');
    }
    if(inp.tang_ham>0) dk.push('Tang ham >300 m2 hoac >15 nguoi -> >=2 loi ra (3.2.6.1e); gian phong ham >15 nguoi -> >=2 loi ra (3.2.5b)');
    if(req.length) return {type:'req', msg:req.concat(dk).join('; ')};
    if(!(nn>0)) dk.unshift('Chua nhap so nguoi/tang nen chua ket luan duoc so loi ra');
    if(dk.length) return {type:'warn', msg:dk.join('; ')};
    return {type:'ok', msg:'Chua vuot nguong bat buoc 2 loi ra theo so nguoi/tang; kiem tra them tung gian phong theo 3.2.5'};
  },
  r_ban_thang: function(inp){
    // 3.4.1: nguong theo so nguoi, khong co nguong PCCC 28 m.
    var cc=inp.chieu_cao, nn=inp.so_nguoi, nhom=inp.nhom, f11=nhom==='F1.1', yte=yTeCao(inp);
    var them='; khong nho hon chieu rong tinh toan va chieu rong cua thoat nan vao thang (3.4.1)';
    if(yte) them+='; '+yte.ten+' PCCC >28 m hoac >9 tang: >= '+(nhom==='F3.4' ? '1,0' : '1,35')+' m ('+yte.dieu+')';
    if(nhom==='F1.3' && cc>75) them+='; F1.3 PCCC >75 m: thang N1, N3 >= 1,2 m, N2 >= 1,05 m (A.3.1.8)';
    if(!(nn>0)) return {type:'warn', msg:'Chua nhap so nguoi/tang: '+(f11
      ? '>15 nguoi/tang qua thang -> >= 1,2 m; <=15 nguoi/tang -> >= 1,0 m'
      : 'tang bat ky (tru tang 1) >200 nguoi -> >= 1,2 m; PCCC <=15 m va <=15 nguoi/tang qua thang -> >= 0,7 m; con lai >= 0,9 m')+them};
    var m;
    if(f11) m = nn>15 ? 'F1.1, thang phuc vu >15 nguoi/tang -> Ban thang >= 1,2 m' : 'F1.1, <=15 nguoi/tang -> Ban thang >= 1,0 m';
    else if(nn>200 && (inp.so_tang>1 || inp.tang_ham>0)) m='Co tang >200 nguoi (khong tinh tang 1) -> Ban thang >= 1,2 m';
    else if(cc<=15 && nn<=15) m='PCCC <=15 m va <=15 nguoi/tang -> Ban thang >= 0,7 m, duoc nho hon chieu rong cua thoat nan cua thang';
    else m='Ban thang >= 0,9 m'+(cc<=15 ? ' (thang chi phuc vu <=15 nguoi/tang: >= 0,7 m)' : '');
    return {type:'info', msg:m+them};
  },
  r_hanh_lang: function(inp){
    // 3.3.6: nguong theo so nguoi thoat nan qua hanh lang chung, khong theo chieu cao PCCC.
    // so_nguoi la so nguoi/tang, luon >= so nguoi qua mot hanh lang.
    var f1=nhomPrefix(inp.nhom)==='F1', nguong=f1?15:50, nn=inp.so_nguoi;
    var ten=f1?'nhom F1':'nhom khac F1';
    var loiDi='; loi di den cho lam viec don le >= 0,7 m (3.3.6)';
    if(!(nn>0))
      return {type:'warn', msg:'Chua nhap so nguoi/tang: hanh lang chung thoat nan cho >'+nguong+' nguoi ('+ten+') >= 1,2 m, con lai >= 1,0 m'+loiDi};
    if(nn>nguong)
      return {type:'info', msg:'Hanh lang chung thoat nan cho >'+nguong+' nguoi ('+ten+') -> rong >= 1,2 m; hanh lang phuc vu <='+nguong+' nguoi >= 1,0 m'+loiDi};
    return {type:'info', msg:'Tang co <='+nguong+' nguoi ('+ten+') -> Hanh lang >= 1,0 m'+loiDi};
  },
  r_buong_thang: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    var p=nhomPrefix(inp.nhom), hang=normalizeHang(inp), cc=inp.chieu_cao, can=canThangKhongNhiemKhoi(inp);
    var ham = inp.tang_ham>=2 ? '. Tu 2 tang ham tro len: thoat nan tu ham cho phep dung N3, hoac N2 co khoang dem (3.4.13b)' : '';
    if(can){
      var m;
      if(hang==='A'||hang==='B') m='F5 hang '+hang+' (moi chieu cao) -> Phai co buong thang khong nhiem khoi N1; cho phep thay bang N2/N3 co ap suat duong thuong xuyen (3.4.13c)';
      else if(p==='F5' && isHangC(hang)) m='F5 hang '+hang+', PCCC >28 m -> Phai co buong thang khong nhiem khoi N1; cho phep thay bang N2/N3 co ap suat duong khi chay (3.4.13c), tru nha khong co nguoi lam viec thuong xuyen';
      else if(p==='F5') m='F5 hang '+hang+', PCCC >28 m -> Phai co buong thang khong nhiem khoi N1; cho phep thay bang N2/N3 co ap suat duong khi chay, hoac L1 phan khoang moi 20 m chieu cao (3.4.13c)'+(hang==='E' ? ', tru nha khong co nguoi lam viec thuong xuyen' : '');
      else m='PCCC >28 m -> Phai co buong thang khong nhiem khoi, trong do phai co N1 (3.4.13); N1 duoc thay bang thang va khoang dem cung co ap suat duong, cap khi doc lap (2.4.3.3)'
        +(inp.nhom==='F1.3' && cc<=50 ? '; F1.3 den 50 m, can ho <=500 m2/tang: xet thay N1 bang N2 theo 3.2.6.2c' : '');
      return {type:'req', msg:m+ham};
    }
    var l2 = p!=='F5' && cc<=12 && ['','I','II','III'].indexOf(inp.bac||'')>=0
      ? '; L2 chi dung den 9 m (12 m neu lo lay sang tu mo khi chay, tru co so y te noi tru), bac I-III, S0-S1 (3.4.12)' : '';
    return {type:'info', msg:(p==='F5' ? 'F5 hang '+hang+', ' : '')+'PCCC <=28 m - duoc dung buong thang L1 hoac cau thang bo loai 3 (3.4.11)'+l2+ham};
  },
  r_tang_lanh_nan: function(inp){
    var can=canLanhNan(inp);
    if(!can) return {type:'ok', msg:'PCCC <=100 m - khong bat buoc khu vuc lanh nan tam thoi theo A.2.20, A.3.2.1'+(inp.chieu_cao>28 && yTeCao(inp) ? '; co so y te PCCC >28 m: xem quy tac Vung an toan' : '')};
    var cach='tang/gian lanh nan (A.3.2.1), vung an toan (A.3.2.2) hoac ket hop';
    if(can==='dk') return {type:'warn', msg:'PCCC tren 100 den 120 m: phai co khu vuc lanh nan tam thoi, tru khi nha co CA bao chay tu dong va chua chay tu dong. Neu can: '+cach};
    return {type:'req', msg:'PCCC '+(inp.chieu_cao>120 ? '>120 m' : '>100 m, khong co chua chay tu dong')+' -> Phai co khu vuc lanh nan tam thoi: '+cach
      +(inp.chieu_cao>150 ? '. PCCC >150 m: vuot pham vi QCVN 06, phai bo sung yeu cau rieng (1.1.3)' : '')};
  },
  r_ngan_cach_f13: function(inp){
    if(inp.nhom!=='F1.3') return null;
    if(inp.chieu_cao>75)
      return {type:'req', msg:'F1.3 PCCC >75 m -> Phan cong nang khac ngan voi can ho bang tuong ngan chay dac REI 150 va san ngan chay loai 1 (REI 150), loi ra thoat nan rieng (A.3.1.10)'};
    var bac=inp.bac, chung;
    if(bac==='I'||bac==='II'||bac==='III') chung='bac '+bac+': bo phan ngan chay >= EI 45';
    else if(bac==='IV') chung='bac IV: bo phan ngan chay >= EI 15';
    else if(bac==='V') chung='bac V: 4.5 khong neu gia tri toi thieu';
    else chung='bo phan ngan chay >= EI 45 (bac I-III) hoac >= EI 15 (bac IV)';
    var san = bac==='I' ? 'san ngan chay loai 2 (REI 60)' : 'san ngan chay loai 3 (REI 45)'+(bac ? '' : ', bac I: loai 2 (REI 60)');
    return {type:'req', msg:'F1.3 voi cong nang khac, '+chung+'; rieng phong cong cong voi phong o: vach ngan chay loai 1 (EI 45) va '+san+' (4.5)'};
  },
  r_dai_ngan_chay: function(inp){
    if(inp.cctn==='co')
      return {type:'ok', msg:'Co chua chay tu dong -> Duoc khong ap dung 4.32.1 (4.32.2)'};
    var yc='tuong ngan chay loai 1 vuon ra >= 30 cm khoi tuong ngoai K1-K3, hoac giap dai tuong dung rong >= 1,2 m, E 60, K0 (khong can neu tuong ngoai K0); tuong ngan chay loai 2, vach loai 1 va loai 2: dai dung rong >= 1 m (4.32.1)';
    if(inp.cctn!=='khong') return {type:'warn', msg:'Chua ro co chua chay tu dong. Neu khong co, tai cho tuong/vach ngan chay gap tuong ngoai: '+yc};
    return {type:'req', msg:'Tai cho tuong/vach ngan chay gap tuong ngoai: '+yc};
  },
  r_dai_ngang: function(inp){
    if(inp.cctn==='co')
      return {type:'ok', msg:'Co chua chay tu dong -> Duoc khong ap dung 4.33 (4.33.4)'};
    if(inp.so_tang<=3 || inp.chieu_cao<15)
      return {type:'ok', msg:'Nha <=3 tang hoac PCCC <15 m -> Duoc khong ap dung 4.33 (4.33.4)'};
    var yc='dai ngan chay giua cac tang theo mot trong cac cach: tuong dac khong chay cao >= 1,0 m; o vang khong chay vuon >= 0,6 m; hoac kinh cuong luc >= 6 mm co sprinkler (4.33.1)';
    if(inp.cctn!=='khong') return {type:'warn', msg:'Chua ro co chua chay tu dong. Neu khong co, phai co '+yc};
    return {type:'req', msg:'Phai co '+yc+'. Ga ra noi dang ho duoc mien (4.33.4)'};
  },
  r_hong_nuoc: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    // 5.2.1 khong dat nguong mien theo so tang hay dien tich; Bang 11, 12 chi xac dinh so tia va luu luong.
    var nhom=inp.nhom, p=nhomPrefix(nhom), hang=normalizeHang(inp), cc=inp.chieu_cao, st=inp.so_tang, dau='Phai co hong nuoc chua chay trong nha (5.2.1). ';
    if(p==='F5'){
      if(cc>50 && (hang==='A'||hang==='B'||isHangC(hang)))
        return {type:'req', msg:dau+'F5 hang '+hang+', PCCC >50 m: 4 tia x 5 L/s (5.2.2)'};
      if(!inp.bac) return {type:'req', msg:dau+'F5 hang '+hang+': chon bac chiu lua de tra so tia va luu luong theo Bang 12'};
      var q=luuLuongBang12(inp.bac,hang);
      if(!q) return {type:'warn', msg:dau+'F5 hang '+hang+', bac '+inp.bac+': Bang 12 khong co dong tuong ung, kiem tra lai bac chiu lua'};
      return {type:'req', msg:dau+'F5 hang '+hang+', bac '+inp.bac+' (Bang 12): '+q[0]+' L/s khi khoi tich <=150 000 m3; '+q[1]+' L/s khi >150 000 m3'};
    }
    if(nhom==='F1.4' && st<7 && cc<25 && !(inp.tang_ham>1))
      return {type:'info', msg:'Nha o rieng le <7 tang, PCCC <25 m, khong qua 1 tang ham va khoi tich <5000 m3: ngoai pham vi bat buoc cua QCVN 06 (1.1.2). Neu khoi tich >=5000 m3: ap dung 5.2.1, Bang 11'};
    if(nhom==='F1.3'||nhom==='F1.4'){
      if(st>25) return {type:'req', msg:dau+'Nha o >25 tang: Bang 11 khong co dong tuong ung, phai xac dinh luu luong rieng'};
      return {type:'req', msg:dau+'Nha o '+(st<=16 ? '<=16 tang: 1 tia x 2,5 L/s khi hanh lang chung <=10 m, 2 tia khi >10 m' : '17-25 tang: 2 tia x 2,5 L/s khi hanh lang chung <=10 m, 3 tia khi >10 m')+' (Bang 11)'};
    }
    var m = st<=10 ? '<=10 tang: 1 tia x 2,5 L/s khi khoi tich <=25 000 m3, 2 tia khi >25 000 m3' : '>10 tang: 2 tia x 2,5 L/s khi khoi tich <=25 000 m3, 3 tia khi >25 000 m3';
    if(nhom==='F2.1'||nhom==='F2.3') m+='; phong co san khau, rap, phong nghe nhin: 2 tia x 2,5 L/s (<=300 cho) hoac 2 tia x 5 L/s (>300 cho)';
    if(cc>50) m+='; phan nha o PCCC >50 m: 4 tia x 2,5 L/s (5.2.2)';
    return {type:'req', msg:dau+m+' (Bang 11)'};
  },
  r_cctn: function(inp){
    // 4.31 dan sang tai lieu chuan; QCVN 06 khong dat nguong chung theo chieu cao hay dien tich.
    var nhom=inp.nhom, cc=inp.chieu_cao, yte=yTeCao(inp), chac=!yte||yte.chac, yc=[];
    if(yte) yc.push((yte.chac ? '' : 'neu la ')+yte.ten+' PCCC >28 m hoac >9 tang: toan nha ('+yte.dieu+')');
    if(nhom==='F1.3' && cc>75) yc.push('F1.3 PCCC >75 m: sprinkler o cac phong khong phai can ho va phia tren cua vao can ho (A.3.1.16)');
    var chung='Pham vi trang bi theo tai lieu chuan, vi du TCVN 3890 (4.31)';
    if(inp.cctn==='co') return {type:'ok', msg:'Da co chua chay tu dong'+(yc.length ? ', QCVN 06 yeu cau: '+yc.join('; ') : '')+'. '+chung};
    if(yc.length) return {type:inp.cctn==='khong' && chac ? 'req' : 'warn', msg:'QCVN 06 yeu cau chua chay tu dong: '+yc.join('; ')+(inp.cctn==='khong' ? '. Hien chua co' : ' - can xac nhan')+'. '+chung};
    return {type:'info', msg:'QCVN 06 khong dat nguong chung bat buoc chua chay tu dong. '+chung};
  },
  r_thang_may_cc: function(inp){
    var ng=inp.nhom==='F1.3' ? 50 : 28, yte=yTeCao(inp);
    var hai=yte ? (yte.chac ? '' : 'neu la ')+yte.ten+' PCCC >28 m hoac >9 tang: >=2 thang may chua chay, hoac 1 thang chua chay va 1 thang may thoat nan ('+yte.dieu+')' : '';
    if(canThangMayChuaChay(inp))
      return {type:'req', msg:'PCCC >'+ng+' m -> Moi khoang chay phai co >=1 thang may chua chay (6.13)'+(hai ? '; '+hai : '')};
    var ham=inp.tang_ham>=2 ? 'PCCC <='+ng+' m, nhung neu san ham duoi cung sau >9 m so voi loi ra thoat nan ra ngoai -> phai co thang may chua chay (6.13)' : '';
    if(hai) return {type:yte.chac ? 'req' : 'warn', msg:hai.charAt(0).toUpperCase()+hai.slice(1)+(ham ? '. '+ham : '')};
    if(ham) return {type:'warn', msg:ham};
    return {type:'ok', msg:'PCCC <='+ng+' m - khong bat buoc thang may chua chay, tru khi san ham duoi cung sau >9 m (6.13)'};
  },
  r_bai_do_xe: function(inp){
    var cc=inp.chieu_cao, nhom=inp.nhom, p=nhomPrefix(nhom), hang=normalizeHang(inp), nn=inp.so_nguoi;
    if(p==='F5'){
      if((hang==='A'||hang==='B') && inp.dien_tich>0 && inp.dien_tich*(inp.so_tang+(inp.tang_ham||0))<=300)
        return {type:'info', msg:'F5 hang '+hang+', tong dien tich san <=300 m2 - chi can duong tiep can <=60 m hoac phuong an chua chay phu hop (6.2.2.3c)'};
    } else if(cc<=15)
      return {type:'info', msg:'F1-F4, PCCC <=15 m - khong yeu cau bai do; can duong xe chua chay tiep can den diem bat ky tren hinh chieu bang <=60 m, hoac phuong an chua chay phu hop (6.2.2.1)'};
    if(cc>15 && cc<=28 && nn>0 && nn<=50)
      return {type:'warn', msg:'PCCC >15 den 28 m, <=50 nguoi/tang: khong yeu cau bai do neu duong xe chua chay cach hong tiep nuoc vao nha <=18 m; neu khong dat thi phai co bai do (Bang 14, chu thich 1)'};
    if(p==='F5'){
      var f5='Phai co bai do xe chua chay, chieu dai theo khoi tich nha (Bang 16)'+(cc>15 ? ', rong >= 6 m (Bang 14)' : '');
      if(cc<=15 && hang!=='A' && hang!=='B')
        return {type:'warn', msg:f5+'; '+(hang ? 'hang '+hang : 'hang C, D, E')+' co dien tich va chieu cao trong gioi han bac V cua Phu luc H thi chi can duong tiep can (6.2.2.3c)'};
      return {type:'req', msg:f5+' (6.2.2.3c)'};
    }
    if(nhom==='F1.3')
      return {type:'req', msg:'F1.3 PCCC >15 m -> Bai do rong >= 6 m, dai >= 15 m (Bang 14), tiep can it nhat toan bo 1 mat ngoai moi khoi nha, cach tuong 2-10 m; duong xe chua chay cach loi vao khoang dem thang <=18 m (6.2.2.2)'};
    return {type:'req', msg:'PCCC >15 m -> Bai do rong >= 6 m (Bang 14), dai theo Bang 15, bo tri tai moi vi tri co loi vao tu tren cao (6.2.2.3), cach 2-10 m (6.2.3)'};
  },
  r_loi_vao_cao: function(inp){
    var cc=inp.chieu_cao, nhom=inp.nhom, p=nhomPrefix(nhom);
    if(nhom==='F1.3') return {type:'ok', msg:'F1.3 - khong ap dung yeu cau loi vao tu tren cao (6.3.5)'};
    if(nhom==='F1.4') return {type:'info', msg:'F1.4 khong co trong danh muc nhom nha cua 6.3.5 - kiem tra phuong an tiep can chua chay'};
    var kt='moi doan (du hoac khong du) 20 m bai do >= 1 vi tri; lo rong >= 0,85 m, cao >= 1,0 m, mep duoi cach san <= 1,1 m, mep tren >= 1,8 m (6.3.4, 6.3.5)';
    // So loi vao tinh theo chieu dai bai do xe, nen muc do theo ket qua bai do.
    if(p==='F5') return {type:CHECKS.r_bai_do_xe(inp).type, msg:'F5, khi phai co bai do xe chua chay: bo tri loi vao tu tren cao phia tren bai do xe chua chay, len den PCCC 50 m; '+kt};
    if(cc<=15) return {type:'ok', msg:'F1-F4, PCCC <=15 m - khong yeu cau bai do nen khong yeu cau loi vao tu tren cao (6.2.2.1, 6.3.5)'};
    if(cc<=50) return {type:'req', msg:'PCCC >15 den 50 m -> Loi vao tu tren cao o tat ca cac tang tru tang 1, doi dien bai do; '+kt+'. Co the dung phuong an tiep can khac phu hop'};
    return {type:'req', msg:'PCCC >50 m -> Phai co loi vao tu tren cao theo chieu dai bai do; '+kt+'. Yeu cau "tat ca cac tang" cua 6.3.5 chi neu cho nha den 50 m'};
  },
  r_khe_hor: function(inp){
    // 75 mm la chieu rong khe ho, khong phai chieu cao nha.
    if(inp.so_tang<=1 && !(inp.tang_ham>0)) return {type:'ok', msg:'Nha 1 tang, khong co tang ham - khong co ban thang giua cac tang'};
    return {type:'req', msg:'Khe ho giua cac ban thang va giua cac lan can tay vin >= 75 mm (moi chieu cao nha); neu khong bao dam: moi tang >= 1 hong kho cap nuoc chua chay. Khong ap dung cho cau thang loai 3 (6.12)'};
  },

  // ===== NHOM MOI: NGAN KHOI =====
  r_hut_xa_khoi: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    var cc=inp.chieu_cao, nhom=inp.nhom, p=nhomPrefix(nhom), hang=normalizeHang(inp), bac=inp.bac||'', st=inp.so_tang;
    var chac=[], dk=[]; // chac: du du lieu de ket luan; dk: phu thuoc dieu kien khong co trong form
    var abc = hang==='A'||hang==='B'||isHangC(hang);
    var congCong = p!=='F5' && nhom!=='F1.3' && nhom!=='F1.4';
    var thang = canThangKhongNhiemKhoi(inp);
    if(p!=='F5' && cc>28) chac.push('hanh lang (tru hanh lang ben) va sanh, PCCC >28 m (D.2a, D.2d)');
    else if(thang==='req') chac.push('hanh lang chung va sanh chung cua nha co buong thang khong nhiem khoi (D.2d)');
    else if(thang==='dk') dk.push('hanh lang chung va sanh chung neu co buong thang khong nhiem khoi (D.2d)');
    if(inp.sanh_thong_tang==='co') chac.push('sanh thong tang va hanh lang thuong mai bao quanh (D.2e)');
    var ke='; gian luu tru dang ke khong phu thuoc co nguoi hay khong';
    if(p==='F5' && !bac && abc && hang!=='C')
      dk.push('gian phong san xuat, kho hang '+hang+' co nguoi lam viec thuong xuyen, nha '+(hang==='C4' ? 'bac IV' : 'bac I-IV')+' (D.2f)'+ke+' - chon bac chiu lua de ket luan');
    if(p==='F5' && ['I','II','III','IV'].indexOf(bac)>=0 && (hang==='A'||hang==='B'||isHangC123(hang)||(hang==='C4'&&bac==='IV')))
      (inp.so_nguoi>0 ? chac : dk).push('gian phong san xuat, kho hang '+hang+', bac '+bac+' co nguoi lam viec thuong xuyen (D.2f)'+ke);
    if(inp.tang_ham>0) dk.push('hanh lang tang ham thong voi phong co nguoi lam viec thuong xuyen (D.2b)');
    if(st>=2 && (congCong || (p==='F5'&&abc)) && !(p==='F4'&&st<=6&&inp.cctn==='co'))
      dk.push('hanh lang dai >15 m khong thong gio tu nhien (D.2c'+(p==='F4'&&st<=6 ? '; mien neu co dau bao chay khoi hoac chua chay tu dong' : '')+')');
    if(nhom==='F5.2') dk.push('ga ra kin, ngam hoac noi (D.2h)');
    if(congCong) dk.push('gian phong khong thong gio tu nhien: >=50 m2 dong nguoi, gian thuong mai >50 m2, phong doc/trien lam >=50 m2 (D.2g)');
    var mien='. Xet mien tru theo D.3';
    var m=(chac.length ? 'Phai thoat khoi tu: '+chac.join('; ') : '')
      +(dk.length ? (chac.length ? '. ' : '')+'Phai thoat khoi neu co: '+dk.join('; ') : '');
    if(hang==='C'){
      if(chac.length) return {type:'req', msg:m+mien+'. '+LEGACY_C_MSG+' de xac dinh D.2f'};
      return {type:'warn', msg:LEGACY_C_MSG+' (D.2f phan biet C1-C3 bac I-IV va C4 chi bac IV)'+(m ? '. '+m : '')};
    }
    if(chac.length) return {type:'req', msg:m+mien};
    if(dk.length) return {type:'warn', msg:m+mien};
    return {type:'ok', msg:'Chua thuoc truong hop phai thoat khoi theo thong tin da nhap - kiem tra them D.2g va D.3'};
  },

  r_khoang_dem: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    var cc=inp.chieu_cao, nhom=inp.nhom, p=nhomPrefix(nhom), hang=normalizeHang(inp), yte=yTeCao(inp), chac=[], dk=[];
    if(hang==='A'||hang==='B') chac.push('cua gian phong hang '+hang+' sang hanh lang, buong thang, sanh thang may, phong hang khac: khoang dem luon co ap suat duong (4.19, 3.4.11)');
    if(inp.tang_ham>0) chac.push('truoc loi vao thang may o tang ham: khoang dem ngan chay loai 1 co ap suat duong khi chay (4.28, D.10m)');
    var sanhCC='sanh thang may chua chay: khoang dem >= 4 m2, >= 6 m2 neu ket hop sanh buong thang khong nhiem khoi (6.13, D.10b)';
    if(canThangMayChuaChay(inp) || (yte && yte.chac)) chac.push(sanhCC);
    else if(yte) dk.push('neu la '+yte.ten+' ('+yte.dieu+'): '+sanhCC);
    if(inp.tang_ham>0 && inp.sanh_thong_tang==='co') chac.push('loi vao sanh thong tang tu tang ham, nua ham: khoang dem co ap suat duong khi chay (D.10g)');
    if(canThangKhongNhiemKhoi(inp)) dk.push('dung thang N3 hoac thay N1 theo 2.4.3.3: khoang dem co ap suat duong (D.10d); N3: >= 3 m2 (3.4.9)');
    if(cc>28 && p!=='F5'){
      var ng=nhom==='F1.3' ? 75 : 50;
      dk.push('khoang dem cua thang N2 tai tang co chay phai duoc cap khi: '+(cc>ng ? (nhom==='F1.3' ? 'chung cu' : 'nha cong cong')+' PCCC >'+ng+' m, ' : '')+'nha hon hop PCCC >28 m (D.10h)');
    }
    if(nhom==='F5.2') dk.push('ga ra kin: khoang dem ngan voi gian phong cong nang khac, voi duong doc kin (D.10j, D.10k) va o cua thang may vao ga ra ngam (D.10e, D.14.4)');
    var m=(chac.length ? 'Phai co khoang dem ngan chay: '+chac.join('; ') : '')+(dk.length ? (chac.length ? '. ' : '')+'Xet them: '+dk.join('; ') : '');
    if(chac.length) return {type:'req', msg:m};
    if(dk.length) return {type:'warn', msg:m};
    return {type:'ok', msg:'Chua thuoc truong hop bat buoc khoang dem ngan chay theo thong tin da nhap - kiem tra them D.10'};
  },

  // ===== NHOM MOI: SANH THONG TANG =====
  r_sanh_thong_tang: function(inp){
    // Chi tra cuu khi nguoi dung nhap co sanh thong tang (inp.sanh_thong_tang)
    if(!inp.sanh_thong_tang || inp.sanh_thong_tang==='khong') return null;
    var msgs=[];
    msgs.push('Sanh phai nam trong khoi tich cua mot khoang chay (4.35a)');
    msgs.push('Ket cau bao quanh gian phong/hanh lang tiep giap sanh: >= EI (EIW) 60, hoac kinh cuong luc >= 6 mm co sprinkler phia gian phong, cach nhau <= 2 m, cach vach <= 0,5 m (4.35b)');
    msgs.push('Lo mo dan vao sanh: rem/man ngan khoi >= E 45 tu ha khi chay, hoac man co dinh; day lop khoi cach san >= 2,5 m (4.35c)');
    msgs.push('Phai thoat khoi tu sanh thong tang (D.2e); co che tu nhien chi khi co luan cu tinh toan (4.35e)');
    msgs.push('Tam lay sang mai sanh: khong chay, kinh co cot an toan; cho phep vat lieu den Ch1 khong tao giot chay (4.35f)');
    msgs.push('Cho phep dat sprinkler duoi san/ban cong nho ra thay cho mai sanh: cach nhau 1,5-2 m, cach mep lo <= 0,5 m (4.35g)');
    return {type:'req', msg:'Nha co sanh thong tang - phai thuc hien: '+msgs.join('; ')};
  },

  // ===== NHOM MOI: YEU CAU DIEU KIEN CONG NANG =====
  r_benh_vien_cao: function(inp){
    if(inp.nhom!=='F1.1') return null;
    if(inp.chieu_cao<=28 && !(inp.so_tang>9)) return {type:'ok', msg:'Benh vien F1.1 PCCC <=28 m va <=9 tang - khong ap dung dieu kien bo sung H.2.9.1'};
    if(inp.chieu_cao>50) return {type:'req', msg:'Neu la benh vien: PCCC >50 m VUOT gioi han toi da 50 m cho cac cong nang chinh F1.1 (H.2.9.1)'};
    var thieu=[];
    if(inp.bac && inp.bac!=='I') thieu.push('bac chiu lua dang chon la '+inp.bac);
    if(inp.cctn==='khong') thieu.push('chua co chua chay tu dong');
    return {type:'req', msg:(thieu.length ? 'CHUA DAT neu la benh vien: '+thieu.join(', ')+'. ' : '')+'Benh vien F1.1 PCCC >28 m hoac >9 tang (toi da 50 m): phai dong thoi dap ung 9 dieu kien bo sung theo H.2.9.1: (1) Bac I; (2) bao chay+chua chay TU toan nha; (3) cuu nan, tiep can qua loi vao tren cao; (4) ban thang >=1,35 m; (5) VL hoan thien duong thoat nan khong nguy hiem hon CV1; (6) cua thoat nan >=1,2 m, <=72 nguoi/cua; (7) >=2 thang may CC, hoac 1 CC + 1 thoat nan, cho duoc giuong benh; (8) hong nuoc moi tang; (9) vung an toan A.3.2.2 (2,8 m2/benh nhan) o tang >28 m'};
  },

  r_nha_tre: function(inp){
    if(inp.nhom!=='F1.1') return null;
    // F1.1 gom ca benh vien nen chi canh bao theo dieu kien "neu la nha tre". Gioi han theo Bang H.5.
    var g={I:[3,9],II:[3,9],III:[2,6],IV:[1,3],V:[1,3]}[inp.bac] || [3,9];
    var ten=inp.bac ? 'bac '+inp.bac : 'bac I, II';
    if(inp.so_tang>g[0] || inp.chieu_cao>g[1])
      return {type:'req', msg:'Neu la nha tre/mam non: VUOT gioi han Bang H.5 ('+ten+': toi da '+g[0]+' tang, PCCC '+g[1]+' m)'};
    var chung='tre khiem khuyet the chat/tri tue toi da 2 tang, khiem thi toi da 1 tang (H.2.4.3)';
    if(inp.so_tang===3)
      return {type:'warn', msg:'Neu la nha tre/mam non 3 tang: lop be o tang 1; tang 3 chi cho lop lon, phong nhac/the chat, choi, phuc vu; phong >50 m2 phai co 1 loi ra vao thang bo thoat nan, truc tiep hoac qua hanh lang thoat nan (H.2.4.3, H.2.4.4); '+chung};
    return {type:'info', msg:'Neu la nha tre/mam non: kiem tra so cho theo Bang H.5; '+chung};
  },

  r_vung_an_toan: function(inp){
    var can=canLanhNan(inp), yte=inp.chieu_cao>28 ? yTeCao(inp) : null, yc='';
    if(yte) yc=(yte.chac ? '' : 'Neu la ')+yte.ten+' PCCC >28 m: moi tang o PCCC >28 m phai co vung an toan theo A.3.2.2, dinh muc '
      +(inp.nhom==='F3.4' ? '2,65 m2/benh nhan xe lan co nguoi ho tro, 0,75 m2/benh nhan dung cong cu ho tro, 0,5 m2/benh nhan tu di chuyen' : '2,8 m2/benh nhan')
      +'; hoac chia tang thanh >=2 khoang chay de lanh nan tam thoi ('+yte.dieu+')';
    yc=yc.charAt(0).toUpperCase()+yc.slice(1);
    if(!can){
      if(yte) return {type:yte.chac ? 'req' : 'warn', msg:yc};
      return {type:'ok', msg:'PCCC <=100 m - khong bat buoc vung an toan theo A.3.2'};
    }
    var msgs=[];
    if(inp.nhom==='F1.3') msgs.push('F1.3 duoc dung ca 4 loai, ke ca loai 4 (buong thang bo)');
    else msgs.push('Khong phai F1.3: chi dung loai 1, 2, 3 hoac ket hop, KHONG duoc dung loai 4 (buong thang bo)');
    msgs.push('bo tri moi tang (tru tang co loi ra ngoai truc tiep) hoac cach toi da 5 tang, tiep can duoc bang xe lan');
    msgs.push('dien tich theo so nguoi di chuyen han che; khong tinh duoc thi 0,3 m2/nguoi nhu gian lanh nan');
    msgs.push('chieu sang su co, truyen thanh chi dan, lien lac 2 chieu voi phong truc');
    return {type:can==='dk' && !(yte&&yte.chac) ? 'warn' : 'req', msg:(yc ? yc+'. ' : '')+(can==='dk' ? 'PCCC tren 100 den 120 m: khong bat buoc neu co CA bao chay va chua chay tu dong. ' : '')+'Neu chon vung an toan thay tang lanh nan (A.3.2.2): '+msgs.join('; ')};
  },

  r_vat_lieu_hoan_thien: function(inp){
    var cc=inp.chieu_cao, nhom=inp.nhom, st=inp.so_tang;
    if(nhom==='F1.4') return {type:'info', msg:'F1.4 khong co trong Bang B.8 - kiem tra theo tieu chuan nha o rieng le'};
    if((nhom==='F1.3' && cc>75) || (['F1.2','F4.2','F4.3'].indexOf(nhom)>=0 && cc>50))
      return {type:'req', msg:'Nhom '+nhom+' PCCC >'+(nhom==='F1.3' ? '75 m: hoan thien tran, tuong, san tren duong thoat nan, sanh thang may, sanh chung, tang ky thuat phai la vat lieu khong chay (A.3.1.13; khong dap ung duoc thi theo 3.5.10)' : '50 m: hoan thien tuong, tran va phu san tren duong thoat nan, tang ky thuat phai la vat lieu khong chay (A.2.25.2; khong dap ung duoc thi theo 3.5.10)')};
    // Bang B.8: [tuong+tran tien sanh, tuong+tran hanh lang, san tien sanh, san hanh lang]
    var muc, dk, yte=yTeCao(inp);
    if(['F1.1','F2.1','F2.2','F3.3','F3.4','F3.5','F4.1'].indexOf(nhom)>=0){ muc=0; dk='moi chieu cao'; }
    else if(cc>50 || st>17){ muc=0; dk='PCCC >50 m hoac >17 tang'; }
    else if(cc>28 || st>9){ muc=1; dk='PCCC >28 m hoac >9 tang'; }
    else { muc=2; dk='PCCC <=28 m va <=9 tang'; }
    return {type:'req', msg:'Nhom '+nhom+', '+dk+' (Bang B.8): tuong, tran tien sanh/buong thang/sanh thang may CV'+muc+', hanh lang chung/sanh cho CV'+(muc+1)+'; phu san tuong ung CV'+(muc+1)+' va CV'+(muc+2)
      +(nhom==='F3.3' ? '; gian phong cho: CV0 (3.5.9)' : '')
      +(yte ? '. '+(yte.chac ? 'Rieng ' : 'Neu la ')+yte.ten+' PCCC >28 m hoac >9 tang: moi vat lieu hoan thien tren duong thoat nan khong nguy hiem hon CV1, ke ca phu san ('+yte.dieu+')' : '')+'. Noi long, thay the: 3.5.10'};
  }
};

var RULES = [];
function _buildRules(){
  RULES = RULES_META.map(function(m){
    var rule = Object.assign({}, m);
    rule.check = CHECKS[m.id] || function(){ return null; };
    return rule;
  });
}
