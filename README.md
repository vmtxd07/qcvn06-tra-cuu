# QCVN 06:2022/BXD – Tra cứu An toàn cháy

Công cụ tra cứu nhanh **QCVN 06:2022/BXD** tích hợp **Sửa đổi 1:2023** (TT 09/2023/TT-BXD).

**Tác giả:** Võ Đỗ Hùng

**[Dùng ngay trên trình duyệt](https://hvdo42.github.io/qcvn06-tra-cuu/)**

---

## Tuyên bố miễn trách nhiệm

> Công cụ này chỉ phục vụ mục đích **tra cứu nhanh và tham khảo cá nhân**.
>
> - **Không thể thay thế** văn bản pháp luật chính thức.
> - **Không sử dụng làm căn cứ** khi thẩm định hồ sơ phòng cháy chữa cháy.
> - Luôn đối chiếu với văn bản gốc do cơ quan có thẩm quyền ban hành.
> - Nội dung có thể chưa cập nhật đầy đủ mọi sửa đổi.

---

## Tính năng

| Tab | Chức năng |
|-----|-----------|
| **Tra cứu theo dự án** | Nhập thông số nhà → hiển thị yêu cầu PCCC áp dụng (thang máy CC, CCTN, buồng thang, lối ra thoát nạn...) |
| **Tìm kiếm tự do** | Full-text search toàn bộ QCVN 06, lọc theo Phần 1–7 và Phụ lục A–I, đánh dấu `[SĐ1]`, trang PDF và liên kết trực tiếp |
| **Thư viện thẩm duyệt** | Danh mục nội dung cần đối chiếu khi thẩm duyệt PCCC, theo loại công trình |
| **Thư viện dữ liệu** | 1.997 entries được xuất thành Markdown, mapping cha-con, chỉ mục điều khoản và số trang đối chiếu |

---

## Cách dùng

**Dùng online:** Truy cập link ở trên (điện thoại / máy tính đều được).

**Dùng offline (không cần mạng):**

```powershell
git clone https://github.com/vmtxd07/qcvn06-tra-cuu.git
cd qcvn06-tra-cuu
py -m http.server 8000
```

Sau đó mở `http://localhost:8000`. Cần chạy web server cục bộ vì trình duyệt
thường không cho `index.html` đọc `app_data.json` trực tiếp qua `file://`.

## Thư viện Markdown và mapping

Thư viện được tổ chức theo 17 phần: Phần 1–7, Phụ lục A–I và tài liệu tham
khảo. Mỗi entry giữ nguyên ID `e_*` đang dùng trong `app_data.json`.

| Thành phần | Công dụng |
|---|---|
| `docs/qcvn06/*.md` | Nội dung dễ đọc, chia theo từng phần/phụ lục |
| `data/qcvn06/manifest.json` | Danh mục file, số entries và phạm vi trang |
| `data/qcvn06/entry_map.json` | Mapping ID → điều khoản, parent, trang PDF, Markdown |
| `data/qcvn06/clause_index.json` | Mapping điều khoản → danh sách entry ID |
| `data/qcvn06/build_report.json` | Báo cáo mức độ đối chiếu và các mục chưa map chắc chắn |

Ví dụ truy xuất điều khoản `5.1.4.2`:

1. Chuẩn hóa thành khóa `5 1 4 2`.
2. Tra `data/qcvn06/clause_index.json` để lấy ID.
3. Tra ID trong `data/qcvn06/entry_map.json` hoặc `app_data.json`.

`page: null` có nghĩa là chưa đối chiếu chắc chắn với PDF nguồn. Không tự suy
đoán số trang cho các mục này.

### Tái tạo thư viện

```powershell
py scripts/build_qcvn_library.py `
  --app-data app_data.json `
  --pdf "D:\TaiLieu\QCVN_06_2022_BXD_SD1_2023.pdf" `
  --bookmark-report "D:\TaiLieu\qcvn06_bookmarks.csv" `
  --output-root .

py -m unittest -v tests/test_qcvn_library.py
```

PDF nguồn không được commit vào repository. Công cụ chỉ ghi hash SHA-256, số
trang và dữ liệu mapping phục vụ kiểm tra.

---

## Góp ý và báo lỗi

- **Báo lỗi nội dung / chính tả:** Tạo Issue mới, ghi rõ số điều khoản, nội dung hiện tại, nội dung đúng
- **Đề xuất tính năng:** Tạo Issue mới

---

## Nguồn pháp lý

- **QCVN 06:2022/BXD** – Thông tư 06/2022/TT-BXD ngày 30/11/2022, hiệu lực 16/01/2023
- **Sửa đổi 1:2023** – Thông tư 09/2023/TT-BXD ngày 16/10/2023, hiệu lực 01/12/2023

---

## Files trong repo GitHub Pages

| File | Mục đích |
|------|----------|
| `index.html` | App web (66KB) — phải kèm `app_data.json` |
| `app_data.json` | Dữ liệu nội dung tra cứu hiện hữu |
| `data/qcvn06/entry_map.json` | Lớp canonical clause, parent, trang và anchor được ghép khi tải app |
| `docs/qcvn06/` | Thư viện Markdown theo từng phần/phụ lục |
| `data/qcvn06/` | Manifest, entry map, clause index và báo cáo QA |
| `scripts/build_qcvn_library.py` | Tái tạo Markdown/mapping từ dữ liệu và PDF |
| `tests/test_qcvn_library.py` | Kiểm tra toàn vẹn 1.997 entries và liên kết |

*Phiên bản nội dung: QCVN 06:2022/BXD + Sửa đổi 1:2023*
