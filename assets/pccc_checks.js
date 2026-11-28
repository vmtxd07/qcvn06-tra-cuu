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

const CHECKS = {
  r_loi_ra_so: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    var p=nhomPrefix(inp.nhom), hang=normalizeHang(inp), warns=[];
    if(inp.so_nguoi>=50) warns.push('Gian phong co >=50 nguoi -> toi thieu 2 loi ra thoat nan');
    if(inp.tang_ham>0 && inp.so_nguoi>15) warns.push('Gian phong tang ham co >15 nguoi -> toi thieu 2 loi ra [SD1]');
    if(inp.dien_tich>1000 && inp.so_tang>=2) warns.push('Tang >=2 dien tich >1000 m2 hoac >50 nguoi -> toi thieu 2 loi ra');
    if(p==='F5'){
      if((hang==='A'||hang==='B') && inp.so_nguoi>5)
        warns.push('F5 hang '+hang+' co >5 nguoi -> toi thieu 2 loi ra (3.2.5f)');
      else if(isHangC(hang) && (inp.so_nguoi>25 || inp.dien_tich>1000))
        warns.push('F5 hang '+hang+' co >25 nguoi hoac DT >1000 m2 -> toi thieu 2 loi ra (3.2.5f)');
    }
    if(warns.length) return {type:'req', msg: warns.join('; ')};
    if(inp.so_nguoi>=25) return {type:'warn', msg:'25-49 nguoi/tang - kiem tra dieu kien 1 loi ra (3.2.6)'};
    return {type:'ok', msg:'Chua vuot nguong bat buoc 2 loi ra thoat nan'};
  },
  r_ban_thang: function(inp){
    var cc=inp.chieu_cao, nn=inp.so_nguoi, nhom=inp.nhom, p=nhomPrefix(nhom), msgs=[];
    if(nhom==='F1.1'){
      msgs.push(nn>15 ? 'F1.1 >15 nguoi/tang -> Ban thang >= 1,2 m' : 'F1.1 <=15 nguoi/tang -> Ban thang >= 1,0 m [SD1]');
    } else if(['F1.2','F1.3'].indexOf(nhom)>=0 || p==='F2' || p==='F3' || p==='F4'){
      if(cc>28) msgs.push('PCCC >28 m -> Ban thang >= 1,2 m');
      else if(cc<=15 && nn<=15) msgs.push('PCCC <=15 m va <=15 nguoi/tang -> Ban thang >= 0,7 m [SD1]');
      else msgs.push('Ban thang >= 0,9 m (truong hop con lai)');
    }
    if(msgs.length) return {type:'info', msg: msgs.join('; ')};
    return {type:'info', msg:'Chieu rong ban thang: xem 3.4.1 theo nhom nha va chieu cao PCCC'};
  },
  r_hanh_lang: function(inp){
    var cc=inp.chieu_cao, nhom=inp.nhom, p=nhomPrefix(nhom);
    var nhomF4 = (nhom==='F4.1');
    var isF123 = (nhom==='F1.1'||nhom==='F1.2'||nhom==='F1.3');
    var isF23  = (p==='F2'||p==='F3');
    if(cc>28 && (isF123||isF23||nhomF4))
      return {type:'info', msg:'PCCC >28 m -> Hanh lang >= 1,2 m'};
    if(p==='F1'||p==='F2'||p==='F3'||p==='F4')
      return {type:'info', msg:'Nhom F1-F4 (PCCC <=28 m) -> Hanh lang >= 1,0 m'};
    return {type:'info', msg:'Chieu rong hanh lang toi thieu 0,9 m (truong hop con lai)'};
  },
  r_buong_thang: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    var p=nhomPrefix(inp.nhom), hang=normalizeHang(inp);
    if(p==='F5'){
      if(hang==='A' || hang==='B')
        return {type:'req', msg:'F5 hang '+hang+' -> Bat buoc dung buong thang khong nhiem khoi (N1 hoac N2/N3 co ap suat duong thuong xuyen theo 3.4.13 [SD1])'};
      if(isHangC(hang) || hang==='E'){
        if(inp.chieu_cao>28)
          return {type:'req', msg:'F5 hang '+hang+', PCCC >28 m -> Bat buoc dung buong thang khong nhiem khoi (H1/H2/H3), tru truong hop khong co nguoi lam viec thuong xuyen (3.4.13 [SD1])'};
        return {type:'info', msg:'F5 hang '+hang+', PCCC <=28 m - co the dung buong thang thong thuong (L1, L2, L3)'};
      }
      if(inp.chieu_cao>28)
        return {type:'req', msg:'F5 hang D, PCCC >28 m -> Bat buoc dung buong thang khong nhiem khoi (H1/H2/H3; co the dung N2/N3 hoac L1 co khoang dem theo 3.4.13c)'};
      return {type:'info', msg:'F5 hang D, PCCC <=28 m - co the dung buong thang thong thuong (L1, L2, L3)'};
    }
    if(inp.chieu_cao>28)
      return {type:'req', msg:'PCCC >28 m -> Bat buoc dung buong thang khong nhiem khoi (H1 hoac H2 hoac H3)'};
    return {type:'info', msg:'PCCC <=28 m - co the dung buong thang thong thuong (L1, L2, L3)'};
  },
  r_tang_lanh_nan: function(inp){
    if(inp.chieu_cao>100)
      return {type:'req', msg:'PCCC >100 m -> Can bo tri tang lanh nan (gian lanh nan)'};
    return {type:'ok', msg:'PCCC <=100 m - khong bat buoc tang lanh nan'};
  },
  r_ngan_cach_f13: function(inp){
    if(inp.nhom!=='F1.3') return null;
    var bac=inp.bac;
    if(bac==='I'||bac==='II'||bac==='III')
      return {type:'req', msg:'Nha F1.3, bac I-III -> Ngan cach GHCL >= EI 45'};
    if(bac==='IV')
      return {type:'req', msg:'Nha F1.3, bac IV -> Ngan cach GHCL >= EI 15'};
    return {type:'req', msg:'Nha F1.3 -> Phai ngan cach voi cac cong nang khac (GHCL theo bac chiu lua - dieu 4.5)'};
  },
  r_dai_ngan_chay: function(inp){
    if(inp.cctn==='co')
      return {type:'ok', msg:'Co chua chay tu dong -> Duoc mien dai ngan chay phuong dung (4.32.2 [SD1])'};
    return {type:'req', msg:'Khong co CCTN -> Mat ngoai nha phai co dai ngan chay phuong dung >= 1,2 m (bac I,II) hoac >= 0,9 m (bac III)'};
  },
  r_dai_ngang: function(inp){
    if(inp.cctn==='co')
      return {type:'ok', msg:'Co chua chay tu dong -> Duoc mien dai ngan chay ngang (4.33.4 [SD1])'};
    if(inp.so_tang<=3 || inp.chieu_cao<15)
      return {type:'ok', msg:'Nha <=3 tang hoac PCCC <15 m -> Duoc mien dai ngan chay ngang (4.33.4 [SD1])'};
    return {type:'req', msg:'Mat ngoai nha phai co dai ngan chay ngang >= 1,0 m (bac I,II) hoac >= 0,8 m (bac III) giua cac khoang chay'};
  },
  r_hong_nuoc: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    var nhom=inp.nhom, p=nhomPrefix(nhom), hang=normalizeHang(inp), cc=inp.chieu_cao, st=inp.so_tang, dt=inp.dien_tich;
    var warns=[];
    if(nhom==='F1.3' && st>6) warns.push('F1.3 cao >6 tang');
    if((nhom==='F1.1'||nhom==='F1.2') && (st>2||dt>500)) warns.push('F1.1/F1.2 cao >2 tang hoac DT >500 m2');
    if((p==='F2'||p==='F3'||p==='F4') && (st>2||(inp.tang_ham>0&&dt>500))) warns.push('F2/F3/F4 cao >2 tang hoac tang ham DT >500 m2');
    var isABC = (hang==='A'||hang==='B'||isHangC(hang));
    if(p==='F5' && isABC && dt>300) warns.push('F5 hang '+hang+' DT >300 m2/tang');
    if(cc>15) warns.push('PCCC >15 m');
    if(warns.length) return {type:'req', msg:'Bat buoc trang bi he thong hong nuoc chua chay trong nha: '+warns.join('; ')};
    if(p==='F5') return {type:'ok', msg:'F5 hang '+hang+': chua vuot nguong da nhap (PCCC <=15 m'+(isABC?', DT <=300 m2/tang':'')+') - kiem tra day du Bang 11/12'};
    return {type:'ok', msg:'Chua xac dinh yeu cau hong nuoc trong nha tu thong tin da nhap - kiem tra day du Bang 11'};
  },
  r_cctn: function(inp){
    var nhom=inp.nhom, p=nhomPrefix(nhom), cc=inp.chieu_cao, dt=inp.dien_tich;
    var warns=[];
    if(cc>28 && (p==='F1'||p==='F2'||p==='F3'||p==='F4')) warns.push('PCCC >28 m, nhom '+p);
    if((p==='F2'||p==='F3') && dt>3500) warns.push('F2/F3 DT >3500 m2');
    if(warns.length){
      if(inp.cctn==='co')   return {type:'ok',   msg:'Da co CCTN - dap ung yeu cau ('+warns.join('; ')+')'};
      if(inp.cctn==='khong') return {type:'req',  msg:'BAT BUOC chua chay tu dong: '+warns.join('; ')+'. Hien chua co!'};
      return                        {type:'warn', msg:'Co the bat buoc CCTN: '+warns.join('; ')+' - can xac nhan'};
    }
    if(inp.cctn==='co') return {type:'ok', msg:'Da co CCTN (khong bat buoc theo thong tin da nhap)'};
    return {type:'info', msg:'Chua xac dinh bat buoc CCTN - kiem tra day du Bang 12'};
  },
  r_thang_may_cc: function(inp){
    if(inp.chieu_cao>28)
      return {type:'req', msg:'PCCC >28 m -> BAT BUOC trang bi thang may chua chay'};
    return {type:'ok', msg:'PCCC <=28 m - khong bat buoc thang may chua chay'};
  },
  r_bai_do_xe: function(inp){
    var cc=inp.chieu_cao, p=nhomPrefix(inp.nhom);
    if(cc<=15 && (p==='F1'||p==='F2'||p==='F3'||p==='F4'))
      return {type:'info', msg:'F1-F4, PCCC <=15 m - Chi can duong tiep can den diem bat ky <=60 m'};
    if(cc>15)
      return {type:'req', msg:'PCCC >15 m -> Can bo tri bai do xe chua chay theo yeu cau 6.2 (kich thuoc theo Bang 14)'};
    return {type:'info', msg:'Kiem tra yeu cau duong/bai do xe chua chay theo 6.2 va Bang 14'};
  },
  r_loi_vao_cao: function(inp){
    if(inp.chieu_cao>15)
      return {type:'req', msg:'Can bo tri loi vao tu tren cao: cu moi 20 m chieu dai nha >= 1 lo cua (>=0,75 m x 1,5 m)'};
    return {type:'info', msg:'Kiem tra yeu cau loi vao tu tren cao theo 6.3 neu co bai do xe chua chay'};
  },
  r_khe_hor: function(inp){
    if(inp.chieu_cao>75)
      return {type:'req', msg:'PCCC >75 m -> Ap dung quy dinh ve khe ho ve thang (6.12 [SD1], nguong giam tu 100 m xuong 75 m)'};
    return {type:'ok', msg:'PCCC <=75 m - khong ap dung quy dinh khe ho ve thang'};
  },

  // ===== NHOM MOI: NGAN KHOI =====
  r_hut_xa_khoi: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    var cc=inp.chieu_cao, p=nhomPrefix(inp.nhom), nhom=inp.nhom, hang=normalizeHang(inp), bac=inp.bac||'';
    var warns=[];
    // D.2a: hanh lang nha o/cong cong/hon hop PCCC >28m
    var isCivil = (p==='F1'||p==='F2'||p==='F3'||p==='F4');
    if(cc>28 && isCivil) warns.push('Hanh lang/san PCCC >28 m (D.2a [SD1])');
    // D.2b: tang ham co nguoi lam viec thuong xuyen
    if(inp.tang_ham>0) warns.push('Tang ham co nguoi lam viec: phai hut xa khoi hanh lang (D.2b)');
    // D.2c: hanh lang >15m khong thong gio - nha cong cong, hon hop, sx hang A/B/C
    if(inp.so_tang>=2 && isCivil) warns.push('Nha cong cong >=2 tang: hanh lang dai >15 m khong TG tu nhien -> bat buoc hut xa khoi (D.2c)');
    if(inp.so_tang>=2 && p==='F5' && (hang==='A'||hang==='B'||isHangC(hang)))
      warns.push('F5 hang '+hang+' >=2 tang: hanh lang dai >15 m khong TG tu nhien -> bat buoc hut xa khoi (D.2c)');
    // D.2f: gian phong sx/kho hang A,B,C1-C3 bac I-IV va C4,D,E bac IV co nguoi lam viec thuong xuyen
    if(p==='F5'){
      if((hang==='A'||hang==='B'||isHangC123(hang)) && ['I','II','III','IV'].indexOf(bac)>=0)
        warns.push('Gian phong F5 hang '+hang+' bac '+bac+' co nguoi lam viec thuong xuyen (D.2f)');
      else if((hang==='C4'||hang==='D'||hang==='E') && bac==='IV')
        warns.push('Gian phong F5 hang '+hang+' bac IV co nguoi lam viec thuong xuyen (D.2f)');
    }
    // D.2e: sanh thong tang (handled in r_sanh_thong_tang)
    // D.2h: gara kin (F5.2)
    if(nhom==='F5.2' && inp.tang_ham>0) warns.push('Gara ngam (F5.2 tang ham): bat buoc hut xa khoi (D.2h)');
    if(p==='F5' && hang==='C'){
      if(warns.length) return {type:'req', msg:'BAT BUOC he thong hut xa khoi: '+warns.join('; ')+'. '+LEGACY_C_MSG+' de xac dinh D.2f'};
      return {type:'warn', msg:LEGACY_C_MSG+' (D.2f phan biet C1-C3 bac I-IV va C4 chi bac IV)'};
    }
    if(warns.length) return {type:'req', msg:'BAT BUOC he thong hut xa khoi: '+warns.join('; ')};
    if(p==='F5'){
      if(hang==='C4'||hang==='D'||hang==='E'){
        if(!bac) return {type:'info', msg:'F5 hang '+hang+': bat buoc theo D.2f neu nha bac IV co nguoi lam viec thuong xuyen (kiem tra D.2g, D.2h, D.3)'};
        return {type:'ok', msg:'F5 hang '+hang+', bac '+bac+': chua thuoc truong hop bat buoc theo D.2c/D.2f (kiem tra D.2g, D.2h va D.3)'};
      }
      if(bac==='V') return {type:'ok', msg:'F5 hang '+hang+', bac V: chua thuoc truong hop bat buoc theo D.2c/D.2f (kiem tra D.2g, D.2h va D.3)'};
      return {type:'info', msg:'F5 hang '+hang+': kiem tra bac chiu lua (I-IV) va dieu kien cu the theo D.2c, D.2f, D.2g, D.3'};
    }
    return {type:'info', msg:'Chua xac dinh bat buoc hut xa khoi - kiem tra day du D.2 va D.3 theo dat dieu kien thuc te'};
  },

  r_khoang_dem: function(inp){
    var miss = missingHangResult(inp);
    if(miss) return miss;
    var cc=inp.chieu_cao, nhom=inp.nhom, p=nhomPrefix(nhom), hang=normalizeHang(inp);
    var warns=[];
    // PCCC >28m -> buong thang H -> co khoang dem
    if(cc>28) warns.push('PCCC >28 m -> buong thang H1/H2/H3: phai co khoang dem ngan chay bao ve chong khoi (D.10c/d)');
    if(p==='F5' && (hang==='A'||hang==='B') && cc<=28)
      warns.push('F5 hang '+hang+' -> buong thang khong nhiem khoi (3.4.13 [SD1]): phai co khoang dem ngan chay bao ve chong khoi (D.10c/d)');
    // Tang ham -> khoang dem cua thang may
    if(inp.tang_ham>0) warns.push('Co tang ham: khoang dem ngan chay (sanh thang may) tren loi ra tu thang may vao tang ham (D.10m)');
    // F5.2 gara ngam
    if(nhom==='F5.2' && inp.tang_ham>0) warns.push('Gara ngam: khoang dem ngan chay tu thang may vao gian giu xe (D.10e)');
    // Nha chung cu PCCC >75m: khoang dem N2 tai tang co chay
    if(nhom==='F1.3' && cc>75) warns.push('F1.3 PCCC >75 m: khoang dem tai tang co chay cua buong thang N2 (D.10h)');
    // Nha hon hop PCCC >28m
    if(cc>28) warns.push('Nha cong cong PCCC >28 m: kiem tra khoang dem buong thang N2 theo D.10h neu PCCC >50 m');
    if(warns.length) return {type:'req', msg:'Kiem tra yeu cau khoang dem ngan chay: '+warns.join('; ')};
    return {type:'ok', msg:'Chua xac dinh bat buoc khoang dem ngan chay - kiem tra D.10 theo cac truong hop cu the'};
  },

  // ===== NHOM MOI: SANH THONG TANG =====
  r_sanh_thong_tang: function(inp){
    // Chi tra cuu khi nguoi dung nhap co sanh thong tang (inp.sanh_thong_tang)
    if(!inp.sanh_thong_tang || inp.sanh_thong_tang==='khong') return null;
    var msgs=[];
    msgs.push('Ket cau bao quanh gian phong/hanh lang tiep gian sanh: GHCL >= EI(EIW) 60 hoac kinh cuong luc >=6mm + sprinkler (4.35b)');
    msgs.push('Tai lo mo dan vao sanh: rem/man ngan khoi GHCL >= E 45 (tu dong ha khi co chay) (4.35c)');
    msgs.push('BAT BUOC he thong hut xa khoi tu sanh thong tang (D.2e)');
    msgs.push('Tam lay sang mai sanh: vat lieu khong chay hoac Ch1 khong tao giot nong chay (4.35f)');
    msgs.push('Sprinkler duoi san/ban cong/cau thang: cach nhau 1,5-2 m, cach mep lo <= 0,5 m (4.35g)');
    return {type:'req', msg:'Nha co sanh thong tang - phai thuc hien: '+msgs.join('; ')};
  },

  // ===== NHOM MOI: YEU CAU DIEU KIEN CONG NANG =====
  r_benh_vien_cao: function(inp){
    if(inp.nhom!=='F1.1') return null;
    if(inp.chieu_cao<=28) return {type:'ok', msg:'Benh vien F1.1 PCCC <=28 m - Khong bat buoc dieu kien bo sung H.2.9.1'};
    if(inp.chieu_cao>50) return {type:'req', msg:'BAT BUOC: Benh vien F1.1 PCCC >50 m: VUOT QUA GIOI HAN TOI DA (toi da 50 m theo H.2.9.1 [SD1])'};
    return {type:'req', msg:'Benh vien F1.1 PCCC >28 m (toi da 50 m): phai dong thoi dap ung 9 dieu kien bo sung theo H.2.9.1 [SD1]: (1) Bac I; (2) bao chay+chua chay TU; (3) cuu nan qua loi vao tren cao; (4) ban thang >=1,35 m; (5) VL hoan thien <=CV1; (6) cua thoat nan >=1,2 m / <=72 nguoi; (7) >=2 thang may CC/thoat nan; (8) hong nuoc moi tang; (9) vung an toan A.3.2.2 (2,8 m2/BN)'};
  },

  r_nha_tre: function(inp){
    if(inp.nhom!=='F1.1') return null;
    // Chỉ cảnh báo khi có thể là nhà trẻ (F1.1) - không thể phân biệt chắc chắn với bệnh viện
    if(inp.so_tang>3) return {type:'req', msg:'F1.1 co the la nha tre/mam non: H.2.4.3 gioi han toi da 3 tang (chi tren 3 tang voi cac cong nang khac). Kiem tra: co phai nha tre/mam non khong?'};
    if(inp.so_tang===3) return {type:'warn', msg:'F1.1 tang 3 (neu la nha tre/mam non): tang 3 chi cho lop lon, phong nhac/the chat/choi/phuc vu. Phong >50 m2 phai co loi ra thoat nan truc tiep vao buong thang bo (H.2.4.4 [SD1])'};
    return {type:'info', msg:'F1.1: neu la nha tre/mam non <=3 tang - kiem tra phan loai lop tre va yeu cau H.2.4.3'};
  },

  r_vung_an_toan: function(inp){
    if(inp.chieu_cao<=100) return {type:'ok', msg:'PCCC <=100 m - khong bat buoc vung an toan (A.3.2.2 [SD1]) theo nha cao tang'};
    var msgs=[];
    msgs.push('Loi chon la vung an toan (thay cho gian lanh nan): phai chon loai 1, 2 hoac 3');
    if(inp.nhom==='F1.3') msgs.push('F1.3 duoc phep dung vung an toan loai 4 (buong thang bo)');
    else msgs.push('Khong phai F1.3: KHONG duoc dung loai 4 (buong thang bo), chi dung loai 1/2/3');
    msgs.push('Vung an toan bo tri moi tang hoac cach toi da 5 tang, dinh muc dien tich theo so nguoi di chuyen han che');
    msgs.push('Moi vung an toan: chieu sang su co + truyen thanh chi dan + lien lac 2 chieu voi phong truc');
    return {type:'req', msg:'PCCC >100 m -> neu chon vung an toan theo A.3.2.2 [SD1]: '+msgs.join('; ')};
  },

  r_vat_lieu_hoan_thien: function(inp){
    var cc=inp.chieu_cao, nhom=inp.nhom, st=inp.so_tang, p=nhomPrefix(nhom);
    // Nhom F1.1, F2.1, F2.2, F3.3, F3.4, F3.5, F4.1: khong phu thuoc chieu cao
    var nhomNghiem = ['F1.1','F2.1','F2.2','F3.3','F3.4','F3.5','F4.1'].indexOf(nhom)>=0;
    if(nhomNghiem){
      // Nha cao tang: khong chay
      if(cc>28) return {type:'req', msg:'Nhom '+nhom+' (bat ke chieu cao): tien sanh/buong thang CV0, hanh lang CV1. PCCC >28 m (Phu luc A - A.3.1.13 [SD1]): tat ca VL hoan thien tren duong thoat nan, sanh thang may PHAI la VL khong chay'};
      return {type:'req', msg:'Nhom '+nhom+': VL hoan thien tien sanh/buong thang CV0, hanh lang CV1 (bat ke chieu cao - Bang 3.3.4)'};
    }
    // Cac nhom con lai
    if(cc>50 || st>17) return {type:'req', msg:'Nhom '+p+' PCCC >50 m (>17 tang): tien sanh/buong thang CV0, hanh lang CV1'};
    if(cc>28 || st>9)  return {type:'req', msg:'Nhom '+p+' PCCC >28 m (>9 tang): tien sanh/buong thang CV1, hanh lang CV2'};
    return {type:'info', msg:'Nhom '+p+' PCCC <=28 m (<=9 tang): tien sanh/buong thang CV2, hanh lang CV3 (Bang 3.3.4)'};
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
