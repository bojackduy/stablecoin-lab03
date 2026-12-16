---
title: "Kịch bản demo — MyUSD Stablecoin"
subtitle: "Seminar Lab 03, 17/12/2026 — khoảng 7 phút"
---

> Người demo chạy máy và đọc các dòng **"Nói"**. Phần câu hỏi lý thuyết nằm trong `Seminar-QA.md`; mỗi mục **[DEMO n]** ở đó tương ứng với một bước dưới đây.

# 0. Chuẩn bị (tối nay hoặc 30 phút trước giờ trình bày)

Mở **3 cửa sổ terminal** tại thư mục `challenge-stablecoins`:

```sh
# Terminal 1 — blockchain local (để chạy suốt buổi)
yarn chain

# Terminal 2 — frontend (để chạy suốt buổi)
yarn start

# Terminal 3 — lệnh demo
yarn demo:reset        # deploy + tạo 3 vị thế Alice 300%, Bob 200%, Carol 160%
```

Sau đó:

1. Mở trình duyệt **thường** (không dùng tab tự động hóa) tại <http://localhost:3000/dashboard>.
   - Ở chế độ dev, **lần đầu mở mất khoảng 1 phút** để biên dịch. Mở trước một lần rồi để sẵn.
   - Bảng phải hiện 4 dòng 160% / 200% / 300% / 1000% và `1 MyUSD = $1.00000`.
   - Nếu bảng trống: tải lại trang (Cmd+Shift+R) hoặc mở cửa sổ ẩn danh.
2. Phóng to font Terminal 3 (Cmd +) cho cả lớp đọc được bảng.
3. Kiểm tra nhanh:
   - `yarn demo:status`: bảng 4 dòng, tất cả `safe`.
   - `yarn test:ext`: 9 test `PASS`.
   - `yarn demo:live 1`: in được số USDC/USDT. Lệnh này cần Internet; nếu mất mạng thì mở file `evidence/06-live-mainnet.log`.

**Reset giữa các lần tập:** Ctrl+C ở Terminal 1, chạy lại `yarn chain`, rồi ở Terminal 3 chạy `yarn demo:reset`. Tải lại trang web.

# 1. MyUSD hoạt động thế nào (1 phút) — [DEMO 1]

Màn hình: Dashboard.

- **Nói:** "Đây là stablecoin MyUSD nhóm tự xây. Có 3 người đã khóa 10 ETH mỗi người và mint MyUSD: Alice an toàn 300%, Bob 200%, Carol 160%, sát ngưỡng 150%. Dòng 1000% là vị thế của giao thức cung cấp thanh khoản cho DEX. Góc phải: 1 MyUSD = 1 đô."
- Tùy chọn, nếu còn thời gian:
  1. Bấm **Faucet** (góc dưới) để nhận ETH cho ví burner.
  2. Rê chuột vào icon thứ nhất bên phải để **nạp 1 ETH**.
  3. Rê vào icon thứ hai để **mint 1000 MyUSD**.
  4. Một dòng mới xuất hiện trong bảng.
- **Nói:** "Nếu mint quá 1/1,5 giá trị ETH, giao dịch bị từ chối vì `_validatePosition`."

# 2. ETH giảm 15% → thanh lý (2 phút) — [DEMO 2]

Terminal 3:

```sh
yarn demo:crash 1700
```

Đọc output theo thứ tự:

1. `[feed] ETH/USD 2,000.00 -> 1,700.00` và `1 MyUSD now trades at $0.8500`
   - **Nói:** "Giá ETH thật giảm, nhưng DEX chưa biết. Lúc này MyUSD trên DEX tạm chỉ còn 85 cent."
2. `[arb] ... 1 MyUSD = $1.0000`
   - **Nói:** "Bot arbitrage bán ETH vào DEX, kéo giá về đúng. MyUSD lại về 1 đô."
3. `[bot] LIQUIDATED Carol: repaid 12,500.00 MyUSD, seized 8.09 ETH ... profit 1,249.90`
   - **Nói:** "Carol còn 136%, dưới 150%. Bot thanh lý trả nợ 12.500 MyUSD thay Carol, nhận ETH trị giá nợ cộng 10% thưởng. Carol vẫn giữ 12.500 MyUSD đã mint và 1,91 ETH dư. Hệ thống vẫn đủ bảo chứng."

Chuyển sang Dashboard: Carol có ratio N/A, Bob 170%, Alice 255%. Price Graph có một vết lõm về 0,85 rồi hồi về 1.

# 3. ETH rơi thêm 44% trong một bước → nợ xấu (1,5 phút) — [DEMO 4]

```sh
yarn demo:crash 950
```

- `[bot] LIQUIDATED Alice ...`
  - **Nói:** "Alice từ 300% còn khoảng 142%. Vẫn thanh lý được và người thanh lý vẫn có lãi."
- `[bot] Bob BAD DEBT: collateral worth 9,500.00 < debt 10,000.00 -> skip (would lose 500.00)`
  - **Nói:** "Bob còn 95%. ETH của Bob giờ chỉ đáng 9.500 đô mà nợ 10.000. Không ai muốn thanh lý vì sẽ lỗ 500. Đó là **nợ xấu**: 500 MyUSD đang lưu hành mà không có gì bảo chứng. MakerDAO gặp đúng chuyện này ngày 12/3/2020 và phải in token quản trị MKR để bù."

Dashboard: dòng Bob màu đỏ, 95%, nút **Liquidate** sáng; Price Graph lõm sâu về 0,56 rồi hồi.

# 4. Oracle bị thao túng và cách sửa (1 phút) — [DEMO 3]

```sh
yarn test:ext
```

Chỉ đọc hai khối `== C.` và `== D.`:

- **C** — `Attacker dumped 125.08 ETH; DEX price now 1578.59`, `Liquidated the whale`, `profit 19393 finney`
  - **Nói:** "Oracle của bài lab đọc giá tức thời trên DEX. Kẻ tấn công bán 125 ETH để ép giá, thanh lý một người đang an toàn, mua lại, và lãi 19,4 ETH."
- **D** — `liquidate() reverted: Engine__NotLiquidatable`, `Attacker result: 0`
  - **Nói:** "Cùng tấn công đó, nhưng engine dùng `FeedOracle` kiểu Chainlink, định giá theo nguồn ngoài và từ chối giá cũ, nên tấn công thất bại. Ngoài đời Maker và Liquity làm như vậy."

# 5. USDT/USDC khác gì MyUSD (1 phút) — [DEMO 5] [DEMO 6]

Vẫn trong output `yarn test:ext`, khối `== E.`:

- **Nói:** "FiatUSD là bản thu nhỏ của USDC/USDT: chỉ minter của công ty được mint, khách rút tiền thì burn. Công ty có thể **blacklist**, **xóa tiền của hacker**, và **dừng toàn bộ chuyển khoản**. MyUSD không ai có quyền đó."

Rồi chạy:

```sh
yarn demo:live 1
```

- **Nói:** "Đây là dữ liệu thật trên Ethereum lúc này: tổng USDC, tổng USDT, ai đang giữ quyền mint, blacklist, pause, và số lần mint/burn trong một giờ qua. Cung USDC lên xuống liên tục, đúng như câu hỏi số 9."

# 6. Nếu có sự cố

| Sự cố | Cách xử lý |
|:--|:--|
| Trang web không hiện dữ liệu | Tải lại trang; nếu vẫn lỗi thì trình bày bằng output terminal (đủ số liệu) và ảnh `evidence/ui-*.png` |
| `yarn demo:crash` báo lỗi deploy | Chain đã bị khởi động lại: chạy `yarn demo:reset` |
| Muốn làm lại từ đầu | Ctrl+C Terminal 1 → `yarn chain` → `yarn demo:reset` |
| Mất Internet | `yarn demo:live` không chạy; mở `evidence/06-live-mainnet.log` |
| Không chạy được gì | Chiếu ảnh và log trong thư mục `evidence/` (số liệu giống hệt) |

# 7. Bảng số liệu tham khảo (từ lần chạy thử 16/12)

| Bước | Kết quả |
|:--|:--|
| Seed | Alice 6.666,67 MyUSD (300%), Bob 10.000 (200%), Carol 12.500 (160%) |
| Crash 1700 | MyUSD tạm 0,85 USD; Carol bị thanh lý: trả 12.500, nhận 8,09 ETH (13.749,90), lãi 1.249,90 |
| Crash 950 | MyUSD tạm 0,5588 USD; Alice bị thanh lý: lãi 666,62; Bob nợ xấu 500 |
| Test C | Lãi tấn công 19,393 ETH |
| Test D | Lãi tấn công 0 |
| Mainnet | USDC khoảng 46,4 tỷ, USDT khoảng 80,3 tỷ trên Ethereum; USDC 8h: +403,7 triệu / −160,3 triệu |
