# Bằng chứng P0.1

- `*.jpg`: ảnh chụp từ Chrome. `sheet-*.jpg` là ảnh ghép, mỗi màn ba ảnh (đầu, khoảng 40%, khoảng 72%).
- `results/`: số liệu thô dạng JSON mà các báo cáo lấy số từ đó.
- `scripts/`: script đã dùng, để chạy lại hoặc đối chiếu. Cần `playwright-core` và Chrome cài sẵn; vài script có đường dẫn `E:/Two Paws` và cần `traces.json` do `traces.js` tạo ra. Không thuộc `npm test`.

Lưu ý khi đọc `results/online.json`: ca "Hoàn thành màn" ghi hỏng vì kịch bản bấm phím ban đầu sai; ca này đã chạy lại và đạt (`recon.json`).
