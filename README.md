# Game Community MVC

Starter project: Node.js + Express + Pug + MongoDB/Mongoose.

## 1. Cài đặt

```bash
npm install
```

Sao chép `.env.example` thành `.env`, sau đó điền `MONGODB_URI`, `JWT_SECRET` (ít nhất 32 ký tự) và thông tin admin ban đầu. Để bật tải ảnh đại diện, điền thêm thông tin Cloudinary.

## 2. Khởi tạo database mới

```bash
npm run db:init
```

Script kết nối database ghi trong `MONGODB_URI`, tạo collections/indexes từ các models và tạo admin nếu email đó chưa tồn tại. Script không xóa dữ liệu cũ.

MongoDB tạo database/collection khi có thao tác ghi; script khởi tạo sẽ tạo collections và indexes.

## 3. Chạy server

```bash
npm run dev
```

Mở http://localhost:3000

## 4. Xóa database cũ (NGUY HIỂM)

Chỉ làm nếu thật sự muốn xóa toàn bộ database. Sao lưu trước. Điền đồng thời:
- `OLD_DATABASE_NAME=<đúng tên database>`
- `CONFIRM_DROP_OLD_DATABASE=DROP:<đúng tên database>`

URI trong `MONGODB_URI` phải trỏ đúng database có tên trên. Sau đó chạy:

```bash
npm run db:reset-old
```

Lệnh này xóa vĩnh viễn database được chỉ định. Không chạy `db:reset-old` nếu chưa xác nhận đúng tên database và dữ liệu.

## Lưu ý

Quản trị viên đăng nhập có dashboard tổng quan tại `/admin`, gồm thống kê nội dung và báo cáo mới, cùng thao tác nhanh để tạm ẩn hoặc xóa bài viết. Tài khoản được tìm kiếm, đổi vai trò và khóa/mở khóa tại `/admin/users`. Trang `/forum/admin` quản lý danh sách bài viết, lịch sử báo cáo và bình luận; admin có thể tạm ẩn/hiện hoặc xóa vĩnh viễn nội dung.

Người dùng có thể chỉnh sửa tên hiển thị, phần giới thiệu và ảnh đại diện tại `/user/profile`. Tải ảnh yêu cầu cấu hình Cloudinary trong `.env`; avatar hỗ trợ JPG, PNG, WEBP tối đa 2 MB.

Diễn đàn tại `/forum` hỗ trợ đăng bài, tối đa 4 ảnh mỗi bài, bình luận theo thread (trả lời nằm dưới bình luận gốc), thích, lưu bài yêu thích và báo cáo bài viết. Tài khoản admin có trang kiểm duyệt tại `/forum/admin`; người dùng xem bài đã đăng và đã lưu tại `/forum/me`. Tải ảnh bài viết cũng yêu cầu cấu hình Cloudinary. Sau khi cập nhật model, chạy `npm run db:init` để tạo collections và indexes mới; lệnh này không xóa dữ liệu.

Socket.IO phát tín hiệu khi bài viết, lượt thích, bình luận hoặc báo cáo thay đổi; trình duyệt tải lại vùng nội dung qua HTTP nên quyền truy cập vẫn được kiểm tra bởi route hiện tại. Cấu hình này chạy với một tiến trình Node.js; khi chạy nhiều instance cần thêm Socket.IO adapter tương ứng.

Chạy `npm run db:seed` để thêm dữ liệu game GOTY 2026. Script ưu tiên lấy metadata và ảnh bìa từ RAWG nếu `RAWG_API_KEY` hợp lệ; nếu không có kết quả, script dùng bộ dữ liệu dự phòng 6 game để test giao diện.

Trang **Đánh giá game** tại `/games` hiển thị danh sách game, trang chi tiết và biểu mẫu đánh giá theo 5 tiêu chí: Gameplay, Đồ họa, Cốt truyện, Âm thanh và Tối ưu hiệu năng. Có thể lọc theo thể loại, điểm tổng tối thiểu, điểm từng loại tối thiểu và sắp xếp theo điểm hoặc ngày phát hành. Mỗi tài khoản có thể cập nhật một đánh giá cho mỗi game, thích đánh giá người khác, bình luận và báo cáo đánh giá. Admin quản lý đánh giá và báo cáo tại `/admin/reviews`; ẩn/khôi phục/xóa đánh giá sẽ tự cập nhật điểm trung bình của game.

Toàn bộ khu vực quản trị dùng sidebar bên trái thống nhất: `/admin`, `/admin/users`, `/forum/admin` và `/admin/reviews`.

Admin có thể quản lý nội dung và ảnh game/chủ đề tại `/admin/games`. Các chủ đề công khai được xem tại `/topics/:slug`, ví dụ `/topics/goty-2026`; game có thể xuất hiện trong nhiều chủ đề và người dùng đánh giá riêng theo từng chủ đề. Script `npm run db:seed` tạo các chủ đề mẫu GOTY/Best RPG/Best Art/Best Music/Best New IP và cập nhật ảnh game bằng Wikimedia khi có thumbnail.

Danh sách diễn đàn và đánh giá game hiển thị tối đa 20 mục mỗi trang. Diễn đàn dùng lưới 4 cột desktop, thao tác like/lưu/bình luận/báo cáo bằng icon và cập nhật realtime qua Socket.IO; trang bài xem toàn bộ nội dung và bình luận, form bình luận chỉ mở khi bấm icon. Khu vực admin dùng sidebar, icon thao tác gọn và AJAX thay vì reload toàn trang. Script `npm run db:seed` tạo 20 game GOTY 2006–2025, 20 tài khoản demo `user1` đến `user20`, mỗi tài khoản có mật khẩu tương ứng (`user1` đến `user20`), đánh giá mẫu, bài diễn đàn và bình luận.

Trang chủ có hero carousel game tự xoay, lưới game nổi bật có ảnh và điểm cộng đồng, danh sách 5 bài diễn đàn mới nhất, navbar tối và footer nhiều cột theo chủ đề xanh biển–đen.

Các trang lỗi đã được thống nhất giao diện xanh biển–đen. Trong môi trường development có thể xem trực tiếp: `/__test/errors/400`, `/__test/errors/403`, `/__test/errors/404`, `/__test/errors/500`.

Không đưa lên production trước khi bổ sung CSRF protection, rate limiting và kiểm thử bảo mật.
