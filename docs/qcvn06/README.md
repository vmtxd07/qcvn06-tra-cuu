# Thư viện QCVN 06:2022/BXD + Sửa đổi 1:2023

Thư viện này được sinh từ `app_data.json` và đối chiếu số trang với PDF nguồn. Mỗi mục có ID ổn định, quan hệ cha-con và liên kết đến tệp Markdown tương ứng.

## Chỉ mục

| Phần | Entries | Đã map trang | Markdown |
|---|---:|---:|---|
| PHẦN 1 – QUY ĐỊNH CHUNG | 259 | 237 | [Mở](./01-phan-1.md) |
| PHẦN 2 – PHÂN LOẠI KỸ THUẬT VỀ CHÁY | 207 | 201 | [Mở](./02-phan-2.md) |
| PHẦN 3 – BẢO ĐẢM AN TOÀN CHO NGƯỜI | 265 | 261 | [Mở](./03-phan-3.md) |
| PHẦN 4 – NGĂN CHẶN CHÁY LAN | 96 | 95 | [Mở](./04-phan-4.md) |
| PHẦN 5 – CẤP NƯỚC CHỮA CHÁY | 178 | 169 | [Mở](./05-phan-5.md) |
| PHẦN 6 – CHỮA CHÁY VÀ CỨU NẠN | 125 | 125 | [Mở](./06-phan-6.md) |
| PHẦN 7 – TỔ CHỨC THỰC HIỆN | 7 | 6 | [Mở](./07-phan-7.md) |
| PHỤ LỤC A – QUY ĐỊNH BỔ SUNG ĐỐI VỚI MỘT SỐ NHÓM NHÀ CỤ THỂ | 266 | 244 | [Mở](./08-phu-luc-a.md) |
| PHỤ LỤC B – PHÂN LOẠI VẬT LIỆU XÂY DỰNG THEO ĐẶC TÍNH KỸ THUẬT VỀ CHÁY | 34 | 28 | [Mở](./09-phu-luc-b.md) |
| PHỤ LỤC C – HẠNG NGUY HIỂM CHÁY VÀ CHÁY NỔ | 72 | 72 | [Mở](./10-phu-luc-c.md) |
| PHỤ LỤC D – BẢO VỆ CHỐNG KHÓI | 166 | 166 | [Mở](./11-phu-luc-d.md) |
| PHỤ LỤC E – KHOẢNG CÁCH PHÒNG CHÁY CHỐNG CHÁY | 31 | 26 | [Mở](./12-phu-luc-e.md) |
| PHỤ LỤC F – GIỚI HẠN CHỊU LỬA DANH ĐỊNH MỘT SỐ CẤU KIỆN | 31 | 23 | [Mở](./13-phu-luc-f.md) |
| PHỤ LỤC G – KHOẢNG CÁCH ĐẾN LỐI RA THOÁT NẠN VÀ CHIỀU RỘNG LỐI RA THOÁT NẠN | 59 | 47 | [Mở](./14-phu-luc-g.md) |
| PHỤ LỤC H – BẬC CHỊU LỬA VÀ CÁC YÊU CẦU BẢO ĐẢM AN TOÀN CHÁY | 142 | 124 | [Mở](./15-phu-luc-h.md) |
| PHỤ LỤC I – CÁC HÌNH MINH HỌA (Tham khảo) | 41 | 41 | [Mở](./16-phu-luc-i.md) |
| THƯ MỤC TÀI LIỆU THAM KHẢO [SĐ1] | 18 | 18 | [Mở](./17-tai-lieu-tham-khao.md) |

## Cách truy xuất

- Theo ID: tra `data/qcvn06/entry_map.json`.
- Theo điều khoản: chuẩn hóa số điều khoản rồi tra `data/qcvn06/clause_index.json`.
- Theo nội dung: dùng `app_data.json` hoặc các tệp Markdown.
- `page` là số trang vật lý của PDF nguồn; `null` nghĩa là chưa đối chiếu chắc chắn và không được tự suy đoán.

Nội dung tra cứu chỉ phục vụ tham khảo; khi áp dụng phải đối chiếu văn bản pháp lý chính thức.
