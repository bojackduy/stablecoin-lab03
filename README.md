# Lab 03 — Stablecoins

Đồ án nhóm Lab 03 môn Blockchain và ứng dụng (CQ2023/22): tìm hiểu và demo mở rộng **challenge #7 — Stablecoins** của Speedrun Ethereum. Seminar trình bày ngày **17/12/2026**. Hạn nộp bài trên Moodle: **31/12/2026, 23:00**.

## Thư mục này có gì

| File / thư mục | Nội dung | Ai dùng |
|:--|:--|:--|
| [`Seminar-QA.md`](Seminar-QA.md) / `.pdf` | 16 câu hỏi của nhóm sắp theo thứ tự logic, câu trả lời có nguồn, câu hỏi phản biện | Chí Quốc, cả nhóm (nội dung slide) |
| [`Slides.pptx`](Slides.pptx) / [`Slides.pdf`](Slides.pdf) | 25 slide 16:9 theo mạch Q&A (gồm Q16 về DAI và 2 slide hỏi đáp dự phòng): biểu đồ gốc, ảnh demo, ghi chú thuyết trình (speaker notes) tiếng Việt | Trình chiếu; mở bằng PowerPoint/Keynote/Google Slides hoặc import vào Canva |
| [`DEMO.md`](DEMO.md) / `.pdf` | Kịch bản demo khoảng 7 phút: lệnh, lời nói, xử lý sự cố | Người demo |
| [`Report.md`](Report.md) / [`Report.pdf`](Report.pdf) | Báo cáo nhóm 11 trang (giới hạn 20) | Nộp Moodle |
| [`challenge-stablecoins/`](challenge-stablecoins) | Mã nguồn: Scaffold-ETH 2 + Foundry | Demo, nộp |
| `evidence/` | Log terminal, ảnh giao diện, dữ liệu mainnet | Bằng chứng |
| `figures/` | Sơ đồ kiến trúc và trình tự (nguồn `.mmd`) | Báo cáo, slide |
| `tools/build-pdf.sh` | Dựng lại PDF: `tools/build-pdf.sh Report.md` | |
| `tools/pptx/` | Dựng lại slide: `cd tools/pptx && npm install && node build.js` | |

## Mã nguồn

Repo git riêng tại `challenge-stablecoins/` có hai nhánh:

- `main`: challenge + phần mở rộng.
- `challenge-only`: chỉ sửa `MyUSDEngine.sol`, đúng yêu cầu của challenge, để nộp lên speedrunethereum.com nếu muốn.

| Phần | File |
|:--|:--|
| Lời giải challenge (checkpoint 2–9) | `packages/foundry/contracts/MyUSDEngine.sol` |
| Giá ETH/USD thay đổi được (demo) | `Oracle.sol`: `setETHUSDPrice` |
| Oracle kiểu Chainlink | `contracts/FeedOracle.sol` |
| Stablecoin kiểu USDC/USDT | `contracts/FiatUSD.sol` (deploy kèm, xem ở `/debug`) |
| Test mở rộng A–G | `test/Extension.t.sol` |
| Script demo | `scripts-js/ext/{seed,crash,status,liveStablecoins}.js` |
| Biểu đồ dùng giá lịch sử | `nextjs/hooks/useEthUsdHistory.ts`, `PriceGraph.tsx`, `SupplyGraph.tsx` |

Chạy (cần Node ≥ 22, Yarn, Foundry):

```sh
cd challenge-stablecoins
yarn install                        # lần đầu
yarn chain                          # terminal 1
yarn start                          # terminal 2 → http://localhost:3000/dashboard
yarn demo:reset                     # terminal 3: deploy + 3 vị thế mẫu
yarn demo:crash 1700                # ETH -15% → arbitrage → thanh lý Carol
yarn demo:crash 950                 # ETH -44% → thanh lý Alice, Bob thành nợ xấu
yarn test                           # 53 test
yarn test:ext                       # test mở rộng, có log
yarn demo:live 8                    # đọc USDC/USDT thật trên Ethereum (cần Internet)
```

Clone repo kèm thư viện Foundry: `git clone --recurse-submodules <url>` (hoặc `git submodule update --init` sau khi clone).

## Đã kiểm chứng (16/12/2026)

| Kiểm tra | Kết quả | Bằng chứng |
|:--|:--|:--|
| Test chấm điểm challenge | 44/44 PASS (cả `main` lẫn `challenge-only`) | `evidence/05-all-tests.log` |
| Test mở rộng | 9/9 PASS | `evidence/04-extension-tests.log` |
| Lỗi `isLiquidatable` (tràn số khi không có nợ) | Test F: FAIL trước khi sửa, PASS sau khi sửa | Report §4.2 |
| Lãi nhập gốc tại mỗi thao tác | Test G: 120 trước khi sửa, 121 sau khi sửa | Report §4.2 |
| Demo end-to-end trên chain local + giao diện thật | Seed → crash 1700 → crash 950 | `evidence/01..03-*.log`, `evidence/ui-*.png` |
| Dữ liệu mainnet | USDC 46,4 tỷ, USDT 80,3 tỷ trên Ethereum | `evidence/06-live-mainnet.log` |
| Frontend | `check-types` OK, `lint` 0 lỗi | |

## Nhóm còn phải làm

1. **Điền họ tên, MSSV, mã nhóm và phân công thực tế** vào đầu `Report.md`, rồi chạy `tools/build-pdf.sh Report.md`.
2. **Phần cá nhân của Lab 03** (mỗi người): hoàn thành challenge 0–5 trên speedrunethereum.com, đẩy lên GitHub cá nhân, nộp `MSSV.pdf` (link repo + ảnh chụp submission). Thư mục này **không** làm phần đó.
3. Nộp Moodle: gom báo cáo cá nhân + báo cáo nhóm thành `MSSV1_MSSV2_….zip`.
4. Tùy chọn:
   - Deploy lên Sepolia (`yarn deploy --network sepolia`); cần ví và ETH testnet, chỉ người dùng tự làm được.
   - Chỉnh slide trong Canva.
