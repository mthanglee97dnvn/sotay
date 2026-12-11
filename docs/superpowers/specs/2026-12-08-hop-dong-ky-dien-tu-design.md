# Hợp đồng ký điện tử — thiết kế

## Mục đích
Anh Thắng và vợ đang soạn hợp đồng trong Sổ Tay ra file .docx rồi gửi khách. Mục tiêu là thay bằng một **link hợp đồng** gửi cho khách:
- khách mở trên điện thoại, không cần cài app hay đăng nhập;
- đọc hợp đồng trình bày đẹp, ký bằng ngón tay;
- hai bên giữ **cùng một bản PDF có đủ hai chữ ký**.

Ưu tiên hàng đầu là khách mở dễ và ký nhanh.

## Mục tiêu
- Từ "Soạn hợp đồng" hiện có, bấm **Gửi link ký**. App tạo link, copy sẵn tin nhắn để anh dán vào Zalo hoặc Facebook của khách.
- Trang ký cho khách:
  - giao diện tối theo DESIGN.md;
  - nội dung giống mẫu hợp đồng gốc;
  - khách gõ họ tên, tick "Tôi đã đọc và đồng ý", ký vào khung, rồi bấm Gửi.
- Sau khi khách ký:
  - trang khách hiện "Đã ký" và nút **Tải hợp đồng (PDF)**;
  - trong Sổ Tay, hồ sơ cặp hiện "Đã ký lúc …" và nút tải cùng file PDF đó.
- **Chữ ký studio:** anh ký mẫu một lần trong app, chữ ký này tự gắn vào mọi hợp đồng gửi đi.
- **File PDF:**
  - 2 trang như mẫu gốc;
  - cuối có hai ô chữ ký "Đại diện studio" và "Khách hàng";
  - một dòng nhỏ ghi giờ khách ký, họ tên khách gõ và mã hợp đồng để đối chiếu.
- Nút tải .docx vẫn giữ để in.

## Không làm
- Không dùng OTP/SMS (anh đã chọn). Không dùng chữ ký số có chứng thư.
- Không cho khách sửa nội dung, không có thương lượng trong app.
- Không gửi email hay Zalo tự động. Anh tự dán link.

## Điều không được xảy ra
- Hợp đồng đã ký bị đổi nội dung mà không ai biết.
- Khách mở link mà thấy lỗi hoặc trang trắng.
- PDF bị vỡ dấu tiếng Việt.

## Ràng buộc
- App vẫn miễn phí hoàn toàn: không Cloud Functions, không SMS, không gói Firebase trả phí.
- Bám theo mẫu phiếu khách sẵn có (`form.html`, collection `invites/{token}`, rules cho khách cập nhật hạn chế).
- Trang ký cho khách ≤ 80KB gzip. Phần tạo PDF (thư viện và font) chỉ tải khi bấm "Tải PDF".
- Mọi chuyển động đều tắt khi máy bật giảm chuyển động.

## Các cách đã cân nhắc
1. **Ký trong Sổ Tay, không OTP.** Anh chọn cách này. Miễn phí, khách ở trong giao diện studio, mở link là ký được.
2. Ký trong Sổ Tay, có OTP SMS. Chắc chắn hơn về danh tính người ký, nhưng tốn phí SMS, phải lên gói Firebase trả phí, khách phải chờ tin nhắn.
3. Dịch vụ hợp đồng điện tử có chứng thư số (VNPT, Viettel, MISA). Pháp lý chắc nhất, nhưng tốn phí mỗi hợp đồng, khách phải xác thực bên ngoài, không theo giao diện studio.

## Cách làm (phần em tự quyết, anh sửa được)
- **Dữ liệu:** collection mới `contracts/{token}`, token ngẫu nhiên 32 ký tự giống phiếu khách. Gồm:
  - `org`, `weddingId`;
  - `content`: toàn bộ chữ của hợp đồng đã chốt, lấy từ `contractText`;
  - `hash`: mã SHA-256 của content;
  - `studioSig`: ảnh PNG;
  - `status`: `sent` → `signed` hoặc `void`;
  - `sentAt`;
  - khi khách ký: `clientName`, `clientSig` (ảnh PNG), `signedAt` (giờ máy chủ), `ua` (loại máy).
- **Quy tắc Firestore:**
  - ai có link thì đọc được;
  - khách chỉ được ghi đúng các trường ký, và chỉ khi `status == 'sent'`;
  - `signedAt` phải đúng giờ máy chủ;
  - đã `signed` thì không ai sửa được, studio chỉ được chuyển sang `void`.
- **Soạn lại hợp đồng:** bản cũ chuyển thành `void`. Trang khách mở link cũ thấy dòng "Hợp đồng này đã được thay bằng bản mới".
- **Trang khách:** `hop-dong.html`, trang mới cùng kiểu `form.html`.
- **Tạo PDF:**
  - làm ngay trên máy (pdf-lib, chỉ tải khi bấm nút);
  - font Tinos (cùng kích thước với Times New Roman, được dùng miễn phí), chỉ giữ phần chữ tiếng Việt cho nhẹ;
  - bố cục giống bản .docx v3;
  - studio và khách tạo từ cùng dữ liệu nên ra cùng một file.
- **Ảnh chữ ký:** nét vẽ trên khung, lưu PNG nền trong suốt (vài chục KB, đủ chỗ trong một document). Có nút "Ký lại".
- **Tin nhắn gửi khách:** "Chào bạn! Mình gửi hai bạn hợp đồng chụp ảnh, bạn đọc kỹ rồi ký giúp mình ngay trên điện thoại nhé 🥰 <link>".

## Để người làm tự quyết
Kích thước khung ký, độ dày nét, chữ trên các nút, cách hiện mã hợp đồng trong PDF.

## Còn mở (không chặn việc làm)
- Ngày giao ảnh: hợp đồng ghi 7 ngày, app đang ghi 10 ngày.
- Các gói chụp khác ngoài "Trọn gói ngày cưới nâng cao".
