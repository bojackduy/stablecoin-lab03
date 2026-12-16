---
title: "Seminar Lab 03 — Stablecoins: hỏi gì, trả lời gì"
subtitle: "Blockchain và ứng dụng — seminar 17/12/2026"
---

> Tài liệu này sắp xếp các câu hỏi nhóm đã nêu trong chat (16/12) theo thứ tự logic, trả lời từng câu và bổ sung câu hỏi mới. Mỗi câu = 1–2 slide. Dòng **[DEMO]** cho biết lúc nào chuyển sang máy demo (xem `DEMO.md`).
>
> Số liệu thị trường lấy ngày 16/12/2026. Nguồn ở cuối mỗi phần. Mục nào chưa kiểm chứng được ghi rõ.

# Mạch trình bày

| Phần | Câu hỏi | Ý chính |
|:--|:--|:--|
| 1. Khái niệm | Q1–Q3 | Stablecoin là gì, có mấy loại, collateral là gì |
| 2. Tự xây một stablecoin | Q4–Q7 | MyUSD: mint, giữ peg, oracle, khi nào sập **[DEMO]** |
| 3. USDT/USDC ngoài đời | Q8–Q11 | Đọc contract, cung tăng giảm, Ethereum sập, đợt "AI phá chữ ký" |
| 4. Pháp lý và Việt Nam | Q12–Q15 | Ai được phát hành, Euro, mua ở đâu cho rẻ, VNDC |
| Kết luận | | 3 bài học |

# Phần 1 — Khái niệm

## Q1. Stablecoin là gì? Vì sao crypto cần một đồng "ổn định"?

- Stablecoin là token giữ giá ổn định so với một tài sản tham chiếu, thường là 1 USD.
- ETH, BTC dao động mạnh. Ví dụ: BTC giảm từ khoảng 59.000 USD xuống 40.833 USD trong 3–5/12/2026. Người dùng cần một đơn vị ổn định để định giá, thanh toán, vay và giữ tiền trên chuỗi mà không phải rút về ngân hàng.
- Quy mô ngày 16/12/2026: tổng stablecoin khoảng **278 tỷ USD**; USDT khoảng 172 tỷ USD; USDC khoảng 69 tỷ USD (DefiLlama).

## Q2. Có những loại stablecoin nào?

| Loại | Ví dụ | Cái gì giữ giá 1 USD | Ai phải tin ai |
|:--|:--|:--|:--|
| Bảo chứng bằng tiền pháp định (fiat-backed) | USDT, USDC, EURC | Tổ chức phát hành giữ tiền mặt hoặc trái phiếu chính phủ; người dùng đổi được 1:1 | Tin tổ chức phát hành, ngân hàng giữ tiền và kiểm toán |
| Thế chấp crypto vượt mức (over-collateralized) | DAI/USDS, LUSD/BOLD, RAI, **MyUSD (demo)** | Khóa ETH trị giá lớn hơn khoản nợ; có lãi suất và thanh lý | Tin code, oracle và người thanh lý |
| Thuật toán (algorithmic) | UST (sụp tháng 5/2022) | Cơ chế đốt/đúc với một token khác (LUNA) | Tin rằng thị trường không hoảng loạn |
| Tổng hợp/delta-neutral | USDe | Giữ crypto và short phái sinh để cân bằng | Tin sàn phái sinh và funding rate |

## Q3. Collateral (tài sản thế chấp) là gì? Vì sao phải thế chấp trên 100%?

- Collateral là tài sản người vay khóa lại để đảm bảo khoản nợ. Nếu không trả nợ, người khác lấy tài sản đó để bù.
- ETH có thể giảm 20–40% trong vài ngày. Vì vậy MyUSD yêu cầu **150%**: khóa 1.500 USD ETH chỉ được mint tối đa 1.000 MyUSD.
- Hệ số thực tế: Sky/Maker ETH-A 145%; Liquity v1 110%; Liquity v2 110% với ETH (Sky info, Liquity docs).
- Tỷ lệ cao thì an toàn hơn nhưng tốn vốn hơn. Tỷ lệ thấp thì hiệu quả vốn hơn nhưng phải thanh lý nhanh hơn.

# Phần 2 — Tự xây một stablecoin

## Q4. Mình có tự xây stablecoin được không?

**Được, và nhóm đã làm: MyUSD.** Đây là mô hình "single-collateral Dai", là challenge 7 của Speedrun Ethereum.

| Hợp đồng | Vai trò |
|:--|:--|
| `MyUSDEngine` | Nhận ETH thế chấp, mint/burn MyUSD, tính lãi, thanh lý (**phần nhóm viết**) |
| `MyUSD` | Token ERC-20; chỉ Engine được mint/burn |
| `DEX` | Pool ETH/MyUSD kiểu x·y=k, cho biết giá thị trường của MyUSD |
| `Oracle` | Giá ETH/MyUSD (lấy từ DEX) và ETH/USD |
| `MyUSDStaking` | Gửi MyUSD để nhận lãi tiết kiệm |
| `RateController` | Đặt lãi vay và lãi tiết kiệm |

Luồng: nạp ETH → mint MyUSD (tỷ lệ ≥ 150%) → dùng MyUSD → trả nợ (`repayUpTo`) → rút ETH.

**[DEMO 1]** Dashboard: 3 người dùng Alice 300%, Bob 200%, Carol 160%; giá 1 MyUSD = 1,00000 USD.

## Q5. Làm sao giữ giá đúng 1 USD?

MyUSD không "neo cứng". Giá là một **trạng thái cân bằng** giữa người bán và người mua MyUSD.

| Đòn bẩy | Tác động |
|:--|:--|
| **Lãi vay (borrow rate)** cao | Mint MyUSD đắt hơn, người vay trả nợ: cung giảm, giá lên |
| **Lãi tiết kiệm (savings rate)** cao | Người dùng mua MyUSD để gửi: cầu tăng, giá lên |
| **Arbitrage** | MyUSD < 1 USD thì mua rẻ để trả nợ; > 1 USD thì mint để bán |

- Ràng buộc: **lãi vay ≥ lãi tiết kiệm**. Tiền lãi trả cho người gửi đến từ người vay. Code kiểm tra điều này trong `setBorrowRate`.
- Lãi tính theo **cổ phần nợ (debt shares)**. Hệ thống chỉ cập nhật một tỷ giá chung, không cập nhật từng người, nên tiết kiệm gas. Aave và Compound dùng cùng ý tưởng.

## Q6. Trong lab, giá ETH/USD cố định từ lúc deploy. Thực tế thì sao?

- Thực tế giá ETH thay đổi từng giây. Hợp đồng không tự biết giá thế giới. Nó cần **oracle** đưa giá từ bên ngoài vào chuỗi.
  - Sky/Maker: nhiều nguồn giá, qua Oracle Security Module trễ 1 giờ để kịp phản ứng nếu giá bị sai.
  - Liquity, RAI: Chainlink cộng cơ chế dự phòng.
- Lab dùng **giá tức thời của DEX (spot price)** làm oracle. Cách này nguy hiểm: người có vốn lớn có thể đẩy giá trong một giao dịch.
- Phần mở rộng của nhóm:
  1. Cho giá ETH/USD thay đổi được (`Oracle.setETHUSDPrice`).
  2. Bot arbitrage kéo giá DEX theo giá thật.
  3. Bot thanh lý quét mọi vị thế.
  4. `FeedOracle`: oracle kiểu Chainlink, từ chối giá cũ.

**[DEMO 2]** `yarn demo:crash 1700` (ETH giảm 15%):

| Bước | Kết quả |
|:--|:--|
| Giá feed đổi | 1 MyUSD tạm còn 0,85 USD trên DEX vì DEX chưa cập nhật |
| Arbitrage | MyUSD về 1,00 USD |
| Carol (160%) | Bị thanh lý; người thanh lý trả 12.500 MyUSD, nhận 8,09 ETH (13.750 USD), **lãi 10%** |
| Carol sau thanh lý | Vẫn giữ 1,91 ETH dư và 12.500 MyUSD đã mint |

**[DEMO 3]** Test C/D, tấn công oracle:

| Trường hợp | Kẻ tấn công làm gì | Kết quả |
|:--|:--|:--|
| C: oracle = giá DEX | Bán 125 ETH vào pool để ép giá ETH −21%, thanh lý một "cá voi" đang an toàn (171%), rồi mua lại | **Lãi 19,4 ETH** |
| D: oracle = `FeedOracle` | Làm y hệt | `liquidate` bị từ chối (`Engine__NotLiquidatable`), lãi 0 |

## Q7. Khi nào một stablecoin "sập"?

Khi tài sản đảm bảo mất giá **nhanh hơn** tốc độ thanh lý, khoản nợ lớn hơn tài sản. Phần chênh lệch là **nợ xấu (bad debt)**: có MyUSD đang lưu hành mà không có gì bảo chứng.

**[DEMO 4]** `yarn demo:crash 950` (ETH giảm thêm 44% trong một bước):

| Người dùng | Kết quả |
|:--|:--|
| Alice | Bị thanh lý, có lãi cho người thanh lý |
| Bob | Tài sản 9.500 USD < nợ 10.000 USD. Bot **từ chối** thanh lý vì sẽ lỗ 500 USD: **nợ xấu 500 USD** |

Lịch sử:

| Thời điểm | Sự kiện | Cơ chế hỏng |
|:--|:--|:--|
| 12/3/2020 | DAI "Black Thursday": đấu giá thanh lý với giá 0, khoảng 8,3 triệu USD ETH bị lấy gần như miễn phí; nợ xấu khoảng 5,7 triệu DAI; Maker phải in MKR bán để bù | Mạng nghẽn, giá rơi nhanh hơn thanh lý |
| 5/2022 | UST: từ khoảng 18,7 tỷ USD vốn hóa về khoảng 0,15–0,25 USD; LUNA mất trên 99,9% | Mô hình thuật toán, vòng xoáy tử thần |
| 10–13/3/2023 | USDC còn khoảng 0,87 USD vì 3,3 tỷ USD dự trữ (khoảng 8%) kẹt ở ngân hàng SVB | Rủi ro ngân hàng của đồng fiat-backed |
| 10–11/10/2025 | USDe còn 0,65 USD trên Binance trong ngày thanh lý 19 tỷ USD; trên chuỗi vẫn khoảng 0,99 USD | Sàn tự lấy giá từ sổ lệnh của mình (oracle cục bộ) |
| 11/2025 | xUSD (Stream Finance) giảm 77% sau khoản lỗ 93 triệu USD của quỹ bên ngoài | Rủi ro bên quản lý tài sản |

# Phần 3 — USDT/USDC ngoài đời

## Q8. Đọc smart contract USDT/USDC thấy gì?

- Bên trong contract **không có giá, không có tài sản thế chấp**.
- Contract chỉ là sổ cái ERC-20 kèm **quyền quản trị** của tổ chức phát hành. Giá giữ 1 USD nhờ lời hứa "đổi 1 token lấy 1 USD" ở ngoài chuỗi.

| Chức năng | USDT (`TetherToken`) | USDC (`FiatTokenV2_2` sau proxy) | FiatUSD (demo của nhóm) |
|:--|:--|:--|:--|
| Phát hành | `issue` (owner) | `mint` bởi minter, giới hạn bởi `minterAllowance` | `mint` + allowance |
| Thu hồi | `redeem` | `burn` | `burn` |
| Chặn địa chỉ | `addBlackList` | `blacklist` | `blacklist` |
| Xóa số dư bị chặn | `destroyBlackFunds` | không có | `destroyBlackFunds` |
| Dừng toàn bộ chuyển khoản | `pause` | `pause` | `pause` |
| Nâng cấp logic | `deprecate` (chuyển tiếp sang contract mới) | proxy `upgradeTo` | không có |

**[DEMO 5]** Test E: Alice gửi 1.000 USD thì có 1.000 fUSD; Bob rút 400 USD thì cung giảm còn 600; hacker bị blacklist, 100 fUSD bị đóng băng rồi bị xóa; issuer có thể dừng toàn bộ chuyển khoản. Đây là quyền mà MyUSD **không có**.

## Q9. Số USDC trên Ethereum có giảm không?

**Có.** Cung tăng khi tổ chức phát hành mint (khách nạp USD). Cung giảm khi họ burn (khách rút USD), hoặc khi token chuyển sang chain khác bằng Circle CCTP: burn ở chain nguồn, mint ở chain đích.

**[DEMO 6]** `yarn demo:live` đọc trực tiếp mainnet ngày 16/12/2026:

| Coin | `totalSupply` trên Ethereum | 8 giờ gần nhất |
|:--|:--|:--|
| USDC | 46,4 tỷ | 1.355 lần mint (+403,7 triệu), 736 lần burn (−160,3 triệu), ròng +243 triệu |
| USDT | 80,3 tỷ | Không mint/burn trong 8 giờ đó |

Ghi chú: DefiLlama báo phần "đang lưu hành" của USDT trên Ethereum chỉ khoảng 65 tỷ USD. DefiLlama loại phần token còn nằm trong kho của Tether. Trong 30 ngày, tổng USDT giảm khoảng 3,1 tỷ USD.

## Q10. Giả sử Ethereum sập (không đủ người chạy mạng) thì USDC xử lý thế nào?

- USDC và USDT chạy trên nhiều chain. Trên Ethereum, USDC khoảng 43 tỷ USD; Solana khoảng 6 tỷ; Base khoảng 4 tỷ; Arbitrum khoảng 2 tỷ (DefiLlama).
- Với đồng fiat-backed, **tổ chức phát hành quyết định bản nào là thật**. Khi The Merge năm 2022 có nguy cơ tách chain:
  - Circle tuyên bố chỉ công nhận USDC trên chain Proof-of-Stake.
  - Tether cũng vậy.
  - Bản USDC trên chain còn lại không đổi ra USD được.
- Nếu Ethereum dừng hẳn, tổ chức phát hành có thể dựa vào trạng thái cuối cùng để cấp lại token ở chain khác hoặc trả USD. Đây là quyết định của một công ty, không phải của code.
- Với đồng thế chấp crypto (DAI): tài sản thế chấp nằm *trên* Ethereum, nên Ethereum hỏng thì tài sản thế chấp cũng hỏng. Maker thiết kế **Emergency Shutdown**:
  1. Đóng băng giá.
  2. Chủ vault rút phần thế chấp dư.
  3. Người giữ DAI đổi DAI lấy tài sản thế chấp theo giá mục tiêu 1 USD; có thể bị cắt giảm nếu thiếu.

## Q11. Đợt "AI phá chữ ký" (12/2026) có làm USDT/USDC bị bán tháo không?

Diễn biến:

| Ngày | Sự kiện |
|:--|:--|
| 7/10 | Justin Drake (Ethereum Foundation) cảnh báo AI có thể phá ECDSA trước cả máy tính lượng tử |
| 2/12 | NSA kêu gọi chuyển ngay sang mật mã hậu lượng tử, sau phát hiện của các công ty AI, nhưng nói "không có mối đe dọa tức thời diện rộng" |
| 3–5/12 | BTC từ khoảng 59.000 USD xuống 40.833 USD; ngày 4/12 thanh lý 3,67 tỷ USD |

Với stablecoin:

- Không có nguồn uy tín nào ghi nhận chữ ký bị giả, tiền bị trộm hay USDT/USDC mất peg. Cung USDT giảm nhẹ, tức là có người rút về USD.
- Nếu ECDSA thật sự bị phá:
  - Khóa **admin** của tổ chức phát hành (owner, minter) là điểm yếu nhất: ai có khóa minter thì mint được tiền giả.
  - USDC giới hạn thiệt hại bằng `minterAllowance`. Test E2 cho thấy một khóa minter bị lộ chỉ mint được tối đa phần allowance, sau đó issuer gỡ minter, blacklist và xóa số tiền giả.
- Ví và hợp đồng sẽ phải chuyển sang chữ ký hậu lượng tử.

# Phần 4 — Pháp lý, mua bán và Việt Nam

## Q12. Những chủ thể nào có thể làm stablecoin?

- **Về kỹ thuật:** ai cũng có thể. Nhóm đã deploy MyUSD và FiatUSD trong vài phút.
- **Về pháp lý:** muốn làm *stablecoin thanh toán* cho công chúng thì phải có giấy phép:
  - Mỹ, **GENIUS Act** (ký 18/7/2025):
    - Chỉ "permitted payment stablecoin issuer" được phát hành: công ty con của ngân hàng, tổ chức được OCC duyệt, hoặc tổ chức được bang duyệt.
    - Dự trữ tối thiểu 1:1 bằng tiền mặt hoặc tín phiếu ngắn hạn, công bố hằng tháng.
    - **Cấm trả lãi** cho người chỉ giữ coin.
  - EU, **MiCA:** stablecoin một đồng tiền là EMT, phải có giấy phép tổ chức tiền điện tử. Binance ngừng cặp USDT cho người dùng EEA từ 31/3/2025.
- Vì vậy ngoài đời có ba nhóm phát hành chính:
  1. Công ty fintech có giấy phép: Circle, Paxos, Tether qua cấu trúc nước ngoài.
  2. Ngân hàng: SG-Forge phát hành EURCV.
  3. Giao thức DeFi phát hành đồng thế chấp crypto: Sky, Liquity. Đồng thế chấp crypto có được xem là "payment stablecoin" hay không là câu hỏi pháp lý còn mở *(chưa kiểm chứng)*.

## Q13. "Tiền của một quốc gia thì dễ, còn đồng Euro thì sao?"

- Euro vẫn là **một** đồng tiền, do một ngân hàng trung ương (ECB) quản lý. Làm stablecoin Euro về kỹ thuật giống hệt USD: giữ dự trữ EUR rồi phát hành 1:1.
- Khó khăn thật là pháp lý và cầu thị trường, không phải kỹ thuật:
  - MiCA yêu cầu giấy phép và phần lớn dự trữ gửi ở ngân hàng châu Âu.
  - Thị trường crypto định giá bằng USD.
- Quy mô ngày 16/12/2026: **khoảng 0,8 tỷ EUR** stablecoin Euro so với khoảng 278 tỷ USD stablecoin USD. Lớn nhất:

  | Coin | Quy mô | Tổ chức phát hành |
  |:--|:--|:--|
  | EURC | khoảng 484 triệu EUR | Circle |
  | EURCV | khoảng 169 triệu EUR | SG-Forge |
  | EURe | khoảng 25 triệu EUR | Monerium |

- Với MyUSD, đổi sang "MyEUR" chỉ cần oracle ETH/EUR thay vì ETH/USD. Phần còn lại giữ nguyên.

## Q14. Mua stablecoin ở đâu, làm sao tốn ít tiền?

| Cách | Ai dùng | Chi phí |
|:--|:--|:--|
| P2P trên sàn (Binance, OKX, Bybit): chuyển khoản VND cho người bán | Cá nhân ở VN | Chênh lệch so với giá Vietcombank: −0,3% ngày 16/12/2026; trung bình 30 ngày +1,07%; lên +2,25% ngày 5/12 khi thị trường hoảng loạn |
| Sàn tập trung (CEX) hoặc DEX: đổi crypto khác sang stablecoin | Đã có crypto | Phí giao dịch và trượt giá |
| Mint/redeem trực tiếp | **Chỉ tổ chức**: Tether tối thiểu 100.000 USD, phí 0,1%, xác minh 150 USD; Circle Mint chỉ cho doanh nghiệp | Rẻ nhất nhưng không dành cho cá nhân |

Mẹo giảm phí:

- Mua lúc thị trường bình thường; tránh lúc hoảng loạn vì chênh lệch P2P tăng.
- Chọn mạng phí thấp để rút. Ngày 1/12/2026:

  | Mạng | Phí một lần chuyển USDT/USDC |
  |:--|:--|
  | Solana | khoảng 0,0004 USD |
  | Base | khoảng 0,0005 USD |
  | Arbitrum | khoảng 0,0015 USD |
  | TRON (khi không thuê energy) | khoảng 1,97 USD, **đắt nhất** |

- Không để stablecoin lâu trên sàn vì rủi ro sàn.

## Q15. Việt Nam có VNDC chưa?

- **VNDC** ra đời năm 2018, quảng cáo "bảo chứng 1:1 bằng VND gửi ngân hàng". Ví VNDC Wallet đổi tên thành ONUS năm 2021.
- Đến 23/3/2026, Bộ Công an đã khởi tố Vương Lê Vĩnh Nhân (Eric Vuong) và 8 đồng phạm về tội chiếm đoạt tài sản qua mạng và rửa tiền. Cơ quan điều tra cho biết VNDC **không được ký quỹ** như quảng cáo (thông tin công bố 3/4/2026).
- Đây là ví dụ rõ nhất cho Q8: **đồng fiat-backed chỉ tốt bằng lời hứa của tổ chức phát hành**.
- **VNST** là một đồng VND khác, ra mắt năm 2023, đổi qua USDT. Theo nguồn thứ cấp, đến 8/2026 nó gần như không còn giao dịch.
- **Pháp lý Việt Nam:**
  - Luật Công nghiệp công nghệ số (71/2025/QH15), hiệu lực từ 1/1/2026, công nhận "tài sản số", gồm tài sản ảo và tài sản mã hóa.
  - Nghị quyết 05/2025/NQ-CP (9/9/2025) thí điểm thị trường tài sản mã hóa 5 năm:
    - Giao dịch bằng VND.
    - Tài sản mã hóa phát hành mới phải dựa trên tài sản thật, **không được dựa trên tiền pháp định hay chứng khoán**. Như vậy không phát hành stablecoin neo tiền pháp định theo thí điểm này.
    - Sàn cần vốn tối thiểu 10.000 tỷ đồng.
  - Đến cuối 11/2026 chưa có sàn nào được cấp phép; 5 doanh nghiệp đã qua vòng sơ bộ.

# Kết luận — 3 bài học

1. **Stablecoin là một lời hứa.** Câu hỏi đúng là "*ai* hoặc *cái gì* bảo đảm lời hứa đó?":
   - Tổ chức phát hành và ngân hàng (USDT, USDC, và bài học VNDC).
   - Code, oracle và người thanh lý (DAI, MyUSD).
2. **Giữ peg là quá trình chủ động.** Lãi vay, lãi tiết kiệm và arbitrage liên tục kéo giá về 1 USD. Oracle sai hoặc giá rơi quá nhanh thì sinh nợ xấu.
3. **Đánh đổi:** fiat-backed thì hiệu quả vốn nhưng tập trung, có thể bị đóng băng. Crypto-backed thì phi tập trung nhưng tốn vốn (150%) và phụ thuộc oracle.

# Câu hỏi phản biện có thể gặp (chuẩn bị trước)

| Câu hỏi | Trả lời ngắn |
|:--|:--|
| Vì sao lãi vay phải ≥ lãi tiết kiệm? | Mọi MyUSD đều do người vay tạo ra và đang chịu lãi vay. Lãi trả cho người gửi lấy từ đó. Nếu lãi tiết kiệm cao hơn thì hệ thống trả nhiều hơn số thu được và vỡ nợ. |
| Debt shares là gì, sao không cộng lãi cho từng người? | Mỗi người giữ "cổ phần nợ". Hệ thống chỉ tăng một tỷ giá chung, nên chi phí O(1) thay vì lặp qua mọi người dùng. |
| Vì sao người thanh lý được thưởng 10%? | Để luôn có người canh và thanh lý ngay, kể cả khi tốn gas. Thưởng quá thấp thì không ai làm; quá cao thì người bị thanh lý mất nhiều. |
| Người bị thanh lý có mất hết không? | Không. Họ giữ MyUSD đã mint và phần ETH dư sau khi trả nợ + 10%. Demo: Carol còn 1,91 ETH. |
| Nếu tất cả cùng trả nợ thì sao? | Bản challenge không trả đủ được, vì phần lãi không được ghi nhận ở đâu. Đây là đơn giản hóa có chủ ý của bài lab, được nêu trong README. |
| Nhóm có tìm thấy lỗi gì không? | Có hai điểm: (1) lời giải mẫu `isLiquidatable` bị **tràn số và revert** với người không có nợ (test F); (2) lãi phải được ghi nhận trước mỗi thao tác mint/repay/liquidate, nếu không lãi thành lãi đơn (test G: 120 thay vì 121). |
| Vì sao không dùng giá DEX làm oracle? | Giá tức thời đổi được bằng một giao dịch lớn hoặc flash loan. Test C: lãi 19,4 ETH. Nên dùng feed nhiều nguồn, có độ trễ hoặc TWAP. |

# Bổ sung (tối 16/12) — câu hỏi mới của nhóm

## Q16. Đồng DAI xử lý việc giá ETH/USD thay đổi liên tục như thế nào?

Câu hỏi này xuất phát từ README của bài lab: "*ETH/USD price is fixed at the time you deploy the contracts … just a shortcut … to simplify*".

**Vì sao bài lab cố định giá ETH/USD?** Nếu giá ETH cũng biến động, người học không tách được giá MyUSD thay đổi vì lãi suất hay vì ETH. Phần mở rộng của nhóm (`yarn demo:crash`) bỏ đơn giản hóa này. Ngoài đời, DAI (nay là Sky/USDS) xử lý giá ETH thay đổi qua một chuỗi bước:

| Bước | Cơ chế | Làm gì |
|:--|:--|:--|
| 1 | **Nhiều nguồn giá** (Medianizer) | Lấy trung vị của nhiều nguồn giá được cho phép. Một nguồn sai không kéo được giá. |
| 2 | **Oracle Security Module (OSM)** | Giá mới chỉ có hiệu lực sau **1 giờ**, nên có thời gian phát hiện oracle bị tấn công và dừng (`stop`) hoặc kích hoạt Emergency Shutdown. |
| 3 | **Vùng đệm** | Vault ETH-A phải giữ ≥ **145%** theo giá đã trễ 1 giờ. Vùng đệm phải đủ lớn để chịu biến động trong 1 giờ đó. |
| 4 | **Thanh lý — Liquidations 2.0** (MIP45) | Đấu giá kiểu Hà Lan: giá bắt đầu cao rồi giảm dần, người mua lấy trọn lô trong một block. Thay cho đấu giá kiểu Anh, cơ chế đã bị thắng với giá 0 trong Black Thursday 2020. |
| 5 | **Nếu vẫn thiếu** | Quỹ thặng dư bù trước. Còn thiếu thì đúc token quản trị (MKR, nay là SKY) bán lấy DAI để bù (debt auction). Đường cuối: Emergency Shutdown. |

**Peg Stability Module (PSM).** Người dùng đổi USDC ↔ DAI theo tỷ lệ 1:1 cố định, không cần vay. Arbitrage qua PSM giữ DAI rất sát 1 USD.

- Đổi lại, DAI gánh rủi ro của USDC: khi USDC mất peg do SVB (3/2023), DAI cũng rơi theo.
- Vì vậy câu "DAI phi tập trung" cần kèm điều kiện.

So với MyUSD:

| | MyUSD (bài lab) | DAI ngoài đời |
|:--|:--|:--|
| Nguồn giá | Giá tức thời 1 DEX | Trung vị nhiều nguồn + trễ 1 giờ |
| Thanh lý | Ai cũng gọi `liquidate`, nhận +10% | Đấu giá Hà Lan, có phạt thanh lý |
| Nợ xấu | Không xử lý (demo: Bob 500 USD) | Quỹ thặng dư → đúc MKR/SKY → Emergency Shutdown |
| Neo phụ | Không có | PSM đổi USDC 1:1 |

## Câu hỏi phản biện bổ sung

| Câu hỏi | Trả lời ngắn |
|:--|:--|
| Oracle trễ 1 giờ, nếu ETH rơi mạnh trong giờ đó thì sao? | Vault vẫn được định giá bằng giá cũ, nên vùng đệm 145–150% phải đủ để chịu 1 giờ biến động. Đánh đổi giữa chống tấn công oracle và tốc độ thanh lý. |
| Ngoài đời ai quyết định lãi suất? | Sky/Maker: người nắm token quản trị bỏ phiếu. Liquity v2: người vay tự đặt lãi, ai đặt thấp bị redeem trước. RAI: bộ điều khiển PI tự động. Bài lab: ai cũng gọi được `RateController`, chỉ để học. |
| Thanh lý toàn bộ hay một phần? | MyUSD thanh lý toàn bộ nợ. Aave thường chỉ cho thanh lý một phần mỗi lần (close factor). Đấu giá của Maker cho mua từng phần lô. Thanh lý một phần bớt khắc nghiệt với người vay. |
| Flash loan liên quan gì đến tấn công oracle? | Flash loan là khoản vay không thế chấp, trả trong cùng giao dịch. Ở test C kẻ tấn công dùng 300 ETH của mình; ngoài đời họ có thể vay. Vì vậy oracle không được dựa vào giá tức thời của một pool. |
| Phí gas và nghẽn mạng ảnh hưởng gì? | Black Thursday 2020: gas tăng vọt, bot của Maker không đặt giá kịp, có lô bị thắng với giá 0. Thanh lý chỉ an toàn khi mạng còn thông. |
| Nếu giá ETH tăng mạnh thì sao? | Vị thế an toàn hơn, người dùng mint thêm để đòn bẩy, cung MyUSD tăng và bị bán ra, giá xuống dưới 1 USD. Cần tăng lãi vay, đúng như `yarn simulate` cho thấy. |
| Stablecoin khác CBDC thế nào? | CBDC do ngân hàng trung ương phát hành, là nợ của ngân hàng trung ương. Stablecoin do công ty tư nhân hoặc giao thức phát hành. |
| Có stablecoin neo vàng không? | Có: PAXG (Paxos) và XAUT (Tether Gold), mỗi token tương ứng khoảng 1 ounce vàng. |
| Blacklist có trái tinh thần phi tập trung không? | Đó là đánh đổi pháp lý. Circle đã đóng băng USDC trong các địa chỉ Tornado Cash sau lệnh trừng phạt của OFAC (8/2022). MyUSD không ai đóng băng được, nhưng cũng không ai lấy lại được tiền bị hack. |
| Làm sao biết USDT đủ dự trữ? | Tether có báo cáo xác nhận (attestation) hằng quý của BDO, không phải kiểm toán đầy đủ. Circle công bố hằng tuần, có xác nhận hằng tháng. Chuỗi không kiểm chứng được tiền trong ngân hàng: vẫn phải tin. |
| DAI dùng USDC qua PSM thì còn phi tập trung không? | Chỉ một phần. PSM giữ peg tốt nhưng DAI phụ thuộc USDC; DAI mất peg theo USDC tháng 3/2023. |
| Nhóm có deploy lên mạng thật không? | Chưa. Toàn bộ demo chạy trên chain local (anvil) để tái hiện được. Script `yarn demo:live` chỉ *đọc* dữ liệu thật trên Ethereum mainnet. |

Nguồn bổ sung: Sky docs — OSM (`hop` = 1 giờ), <https://developers.sky.money/protocol/core/osm/>; MIP45 Liquidations 2.0, <https://mips.makerdao.com/mips/details/MIP45>; Maker governance manual — PSM, <https://github.com/makerdao/governance-manual/blob/main/module-index/module-psm.md>.

# Nguồn

- Quy mô stablecoin, cung theo chain: DefiLlama, <https://defillama.com/stablecoins> (16/12/2026); dữ liệu mainnet do `yarn demo:live` đọc trực tiếp (16/12/2026, file `evidence/06-live-mainnet.log`).
- USDT contract: <https://eth.blockscout.com/address/0xdAC17F958D2ee523a2206206994597C13D831ec7?tab=contract>; USDC: <https://github.com/circlefin/stablecoin-evm>.
- Báo cáo dự trữ: Tether Q3/2026 (BDO, 30/10/2026) <https://tether.io/news/>; Circle transparency <https://www.circle.com/transparency>.
- GENIUS Act, Public Law 119-27: <https://www.congress.gov/119/plaws/publ27/PLAW-119publ27.htm>. MiCA Art. 3 và tuyên bố ESMA 17/1/2025. Binance EEA: thông báo ngày 31/3/2025.
- Stablecoin Euro: <https://www.eurostablecoins.xyz/> (16/12/2026).
- VNDC/ONUS: Bộ Công an, 03/04/2026, <https://mps.gov.vn/bai-viet/bo-cong-an-cung-cap-thong-tin-ve-vu-an-san-giao-dich-onus-1775219791>. Nghị quyết 05/2025/NQ-CP: <https://ssc.gov.vn>. Tình trạng cấp phép sàn: CoinReporter 11/2026 (nguồn thứ cấp).
- Black Thursday: Linum Labs/Medium; UST: NBER w30256; USDC–SVB: Circle 11–12/3/2023; USDe: Ethena governance, CoinDesk 11/10/2025; xUSD: Decrypt 11/2025.
- The Merge: Tether 9/8/2022; Circle (The Block, 9/8/2022). Emergency Shutdown: Maker whitepaper.
- Đợt AI và mật mã: ForkLog "How AI Fears Triggered a Bitcoin Sell-Off" (12/12/2026); Axios 2/12/2026.
- Phí mạng và chênh lệch P2P: Cryptsy (1/12/2026), coinglee P2P premium index (16/12/2026); phí Tether <https://tether.to/en/fees/>.
- Hệ số thế chấp: Sky <https://info.skyeco.com/collateral/core>; Liquity docs.
