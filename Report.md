---
title: "Lab 03 — Stablecoins"
subtitle: "Blockchain và ứng dụng — Báo cáo nhóm: tìm hiểu và demo mở rộng challenge #7 (Speedrun Ethereum)"
---

**Nhóm:** [Điền mã nhóm]
**Thành viên:** [Họ tên — MSSV — phần việc thực tế của từng thành viên]

| Thành viên | MSSV | Phần việc (theo trao đổi nhóm ngày 16/12) |
|:--|:--|:--|
| Khoa | [điền] | Đặt bộ câu hỏi nghiên cứu, khung nội dung seminar |
| Chí Quốc | [điền] | Soạn câu trả lời, slide |
| Duy | [điền] | Xây dựng và demo MyUSD, phần mở rộng, báo cáo kỹ thuật |
| Khánh | [điền] | [điền] |

# 1. Mục tiêu và cách tái hiện

Bài lab yêu cầu tìm hiểu một challenge trong số 4, 6, 7, 8 của Speedrun Ethereum, viết báo cáo và làm demo mở rộng. Nhóm chọn **challenge 7 — Stablecoins** và đặt ba mục tiêu:

1. Hoàn thành `MyUSDEngine`, lõi của một stablecoin thế chấp bằng ETH (mô hình "single-collateral Dai"). Phải qua toàn bộ test chấm điểm.
2. Mở rộng những chỗ bài lab đơn giản hóa so với thực tế: giá ETH biến động, oracle bị thao túng, nợ xấu, và stablecoin bảo chứng bằng tiền pháp định (USDT/USDC).
3. Trả lời các câu hỏi nhóm tự đặt ra về stablecoin ngoài đời (xem `Seminar-QA.md`).

| Thành phần | Vị trí | Nội dung |
|:--|:--|:--|
| Mã nguồn | `challenge-stablecoins/` (Scaffold-ETH 2 + Foundry) | Contract, test, script demo, frontend |
| Nhánh `challenge-only` | cùng repo | Chỉ sửa `MyUSDEngine.sol`, dùng để nộp Speedrun Ethereum |
| Bằng chứng chạy | `evidence/` | Log terminal, ảnh giao diện, log dữ liệu mainnet |
| Kịch bản demo | `DEMO.md` | Lệnh và lời thuyết minh |
| Hỏi–đáp seminar | `Seminar-QA.md` | 15 câu hỏi và nguồn |

Cách chạy: `yarn chain`, `yarn start`, `yarn demo:reset` rồi mở <http://localhost:3000/dashboard>. Chạy test bằng `yarn test`. Chi tiết ở `README.md`.

# 2. Stablecoin là gì và giữ giá bằng cách nào

Stablecoin là token giữ giá ổn định quanh một tài sản tham chiếu, thường là 1 USD. Ngày 16/12/2026 tổng giá trị stablecoin khoảng 278 tỷ USD; USDT chiếm khoảng 172 tỷ, USDC khoảng 69 tỷ (DefiLlama). Điểm khác nhau giữa các loại là **cái gì bảo đảm lời hứa 1 token = 1 USD**:

| Loại | Ví dụ | Cơ chế | Rủi ro chính |
|:--|:--|:--|:--|
| Bảo chứng tiền pháp định | USDT, USDC | Tổ chức phát hành giữ tiền mặt và tín phiếu; mint khi khách nạp, burn khi khách rút | Tổ chức phát hành, ngân hàng giữ tiền, pháp lý; có quyền đóng băng |
| Thế chấp crypto vượt mức | DAI/USDS, LUSD, RAI, MyUSD | Khóa ETH có giá trị lớn hơn nợ; lãi suất và thanh lý | Oracle, giá tài sản thế chấp rơi nhanh, hợp đồng có lỗi |
| Thuật toán | UST (2022) | Đốt/đúc với token thứ hai | Vòng xoáy mất niềm tin |
| Delta-neutral | USDe | Giữ crypto và short phái sinh | Sàn phái sinh, funding âm |

**Collateral** là tài sản người vay khóa lại để bảo đảm khoản nợ. Vì ETH dao động mạnh, khoản nợ phải nhỏ hơn giá trị tài sản thế chấp một khoảng an toàn. MyUSD dùng 150%. Sky/Maker dùng 145% cho ETH-A; Liquity dùng 110% nhưng thanh lý ngay lập tức.

# 3. Thiết kế hệ thống MyUSD

## 3.1 Kiến trúc

![Kiến trúc hệ thống MyUSD và phần mở rộng (màu vàng)](figures/architecture.png){width=95%}

| Hợp đồng | Vai trò | Ai viết |
|:--|:--|:--|
| `MyUSDEngine` | Quản lý thế chấp, mint/burn, lãi, thanh lý | **Nhóm** |
| `MyUSD` | ERC-20; chỉ Engine mint/burn được; số dư của contract staking là "ảo" | Challenge |
| `DEX` | AMM x·y=k không phí, cặp ETH/MyUSD | Challenge |
| `Oracle` | `getETHMyUSDPrice()` lấy giá tức thời của DEX; `getETHUSDPrice()` cố định | Challenge (nhóm thêm hàm demo) |
| `MyUSDStaking` | Gửi MyUSD nhận lãi tiết kiệm, cũng tính theo cổ phần | Challenge |
| `RateController` | Ai cũng gọi được, để đặt lãi vay và lãi tiết kiệm | Challenge |

Luồng chính:

1. `addCollateral` nhận ETH.
2. `mintMyUSD` tạo nợ, với điều kiện tỷ lệ ≥ 150%.
3. Người dùng tiêu MyUSD, ví dụ bán trên DEX để mua thêm ETH (đòn bẩy).
4. `repayUpTo` đốt MyUSD để trả nợ.
5. `withdrawCollateral` rút ETH, với điều kiện vị thế vẫn an toàn.

Nếu tỷ lệ xuống dưới 150%, bất kỳ ai cũng gọi được `liquidate`.

## 3.2 Lãi theo cổ phần nợ (debt shares)

Cộng lãi cho từng người vay mỗi giây thì tốn gas không giới hạn. Engine lưu cho mỗi người **số cổ phần nợ** $s_u$. Toàn hệ thống lưu một **tỷ giá nợ** $r$ (MyUSD trên mỗi cổ phần) và thời điểm cập nhật $t_0$:

$$\text{nợ}_u = s_u \cdot r(t), \qquad r(t) = r(t_0) + \frac{\big(S \cdot r(t_0)\big)\cdot b \cdot (t - t_0)}{\text{SECONDS\_PER\_YEAR}\cdot 10000 \cdot S}$$

Trong đó $S$ là tổng cổ phần và $b$ là lãi vay theo điểm cơ bản (125 = 1,25%/năm). Khi mint $m$ MyUSD, người dùng nhận $m / r(t)$ cổ phần, nên không phải trả lãi phát sinh trước đó. Mỗi lần mint, trả nợ, thanh lý hay đổi lãi suất, hệ thống **chốt lãi** (`_accrueInterest`): ghi $r(t)$ và $t_0 = t$. Nhờ vậy lãi được nhập gốc tại mỗi thao tác (mục 4.2). Aave và Compound dùng cùng cách này.

## 3.3 Sức khỏe vị thế và thanh lý

$$\text{ratio}_u = \frac{\text{collateral}_u \cdot P_{\text{ETH/MyUSD}}}{\text{nợ}_u} \qquad \text{an toàn} \iff \text{ratio}_u \ge 150\%$$

Khi thanh lý:

1. Người thanh lý đốt đúng số MyUSD bằng nợ của người bị thanh lý.
2. Họ nhận lượng ETH có giá trị bằng khoản nợ, cộng **10% thưởng**: $\text{ETH}_{\text{liq}} = \min\!\big(1{,}1 \cdot \text{nợ} / P,\ \text{collateral}\big)$.
3. Người bị thanh lý giữ phần ETH còn lại và số MyUSD đã mint.

Phần thưởng tạo ra một thị trường người thanh lý, những người tự canh hệ thống mà không cần cơ quan trung tâm.

## 3.4 Hai đòn bẩy giữ giá

| Khi MyUSD < 1 USD | Khi MyUSD > 1 USD |
|:--|:--|
| Tăng lãi vay: mint đắt hơn, người vay mua MyUSD để trả nợ, cung giảm | Giảm lãi vay: khuyến khích mint và bán |
| Tăng lãi tiết kiệm: người dùng mua MyUSD để gửi | Giảm lãi tiết kiệm |

Ràng buộc **lãi vay ≥ lãi tiết kiệm**. Mọi MyUSD đều do người vay tạo ra và đang chịu lãi vay, nên lãi trả cho người gửi không thể vượt số lãi thu được. Engine kiểm tra ràng buộc này trong `setBorrowRate`, Staking kiểm tra trong `setSavingsRate`. Script `yarn simulate` và `yarn interest-rate-controller` cho thấy giá dao động quanh 1 USD khi hai đòn bẩy được điều chỉnh liên tục: peg là một **cân bằng động**.

# 4. Hiện thực và kiểm thử

## 4.1 Các hàm đã viết

| Checkpoint | Hàm | Điểm cần chú ý |
|:--|:--|:--|
| 2 | `addCollateral`, `calculateCollateralValue` | Từ chối 0 ETH; giá trị = wei × giá / 1e18 |
| 3 | `_getCurrentExchangeRate`, `_accrueInterest`, `_getMyUSDToShares` | Không có nợ hoặc lãi suất 0 thì trả về tỷ giá cũ |
| 4 | `getCurrentDebtValue`, `calculatePositionRatio`, `_validatePosition`, `mintMyUSD` | Ghi cổ phần trước, kiểm tra 150%; nếu không đạt thì cả giao dịch hoàn tác |
| 5, 9 | `setBorrowRate` | Kiểm tra lãi vay ≥ lãi tiết kiệm, chốt lãi rồi mới đổi |
| 6 | `repayUpTo`, `withdrawCollateral` | Cho trả dư (lãi chạy trong lúc giao dịch chờ); kiểm tra trạng thái **sau** khi rút; dùng `call` và kiểm tra kết quả |
| 7 | `isLiquidatable`, `liquidate` | Giới hạn phần ETH thưởng không vượt tài sản thế chấp |

## 4.2 Hai lỗi nhóm phát hiện trong lời giải mẫu

**(1) `isLiquidatable` revert với người không có nợ.** Khi nợ bằng 0, `calculatePositionRatio` trả `type(uint256).max`. Lời giải mẫu nhân giá trị này với 100, gây tràn số, và Solidity 0.8 revert. Giao diện mẫu không gọi hàm này nên không lộ lỗi. Nhưng một bot thanh lý quét mọi địa chỉ sẽ bị dừng ngay ở người đầu tiên đã trả hết nợ. Test `test_F` **thất bại trước khi sửa** (`panic: arithmetic underflow or overflow (0x11)`) và đạt sau khi sửa: trả `false` khi tỷ lệ là vô cực.

**(2) Lãi phải được chốt trước mỗi thao tác.** Lời giải mẫu chỉ gọi `_accrueInterest` khi đổi lãi suất. Ví dụ: Bob vay 100 MyUSD với lãi 10%/năm; sau 1 năm Alice vay; sau 2 năm:

| Cách tính | Nợ của Bob |
|:--|:--|
| Không chốt lãi khi Alice vay | 120 (lãi đơn từ đầu) |
| Chốt lãi tại mỗi thao tác (theo `AGENTS.md` của dự án) | 121 |

Test `test_G` thất bại với bản cũ (`120 != 121`) và đạt với bản mới (120,99).

## 4.3 Kết quả kiểm thử

| Bộ test | Số test | Kết quả |
|:--|:--|:--|
| `MyUSDEngine.t.sol` (test chấm điểm của challenge) | 44 | **44/44 PASS** |
| `Extension.t.sol` (nhóm viết, mục 5) | 9 | **9/9 PASS** |
| Nhánh `challenge-only` (chỉ sửa Engine), chạy trong bản xuất riêng | 44 | **44/44 PASS** |

Log đầy đủ: `evidence/05-all-tests.log`, `evidence/04-extension-tests.log`. Frontend: `yarn next:check-types` không lỗi; `lint` có 0 lỗi (còn cảnh báo cũ của template).

# 5. Phần mở rộng

Bài lab đơn giản hóa bốn chỗ so với thực tế. Mỗi phần mở rộng xử lý một chỗ:

| Bài lab giả định | Thực tế | Phần mở rộng |
|:--|:--|:--|
| ETH/USD cố định từ lúc deploy | Giá đổi liên tục | 5.1, 5.2: giá động, bot arbitrage và bot thanh lý, nợ xấu |
| Oracle = giá tức thời DEX | Oracle nhiều nguồn, có trễ | 5.3: tấn công oracle và `FeedOracle` |
| Chỉ có stablecoin thế chấp crypto | USDT/USDC chiếm khoảng 87% thị trường | 5.4: `FiatUSD` |
| Không có dữ liệu thật | Có thể đọc mainnet | 5.5: `yarn demo:live` |

## 5.1 Giá ETH giảm → arbitrage → thanh lý

Phần thay đổi:

- `Oracle.setETHUSDPrice()`: giống `RateController`, ai cũng gọi được, chỉ dùng cho demo.
- Script `yarn demo:crash <giá>` làm ba việc:
  1. Đổi giá ETH/USD.
  2. **Arbitrage**: bán ETH vào DEX đến khi giá DEX bằng giá mới, theo $x' = \sqrt{k / P_{\text{mới}}}$.
  3. **Thanh lý**: quét mọi vị thế và thanh lý vị thế dưới 150% nếu có lãi.
- Biểu đồ giá trên frontend được sửa để dùng giá ETH/USD *tại thời điểm* của từng sự kiện (hook `useEthUsdHistory`), thay vì giá hiện tại.

![Trình tự một cú sụt giá: feed → arbitrage → thanh lý](figures/crash-sequence.png){width=95%}

Kết quả chạy thật trên chain local (`evidence/02-crash-1700.log`). Ba vị thế 10 ETH: Alice 300%, Bob 200%, Carol 160%. ETH giảm từ 2.000 xuống 1.700 USD:

| Bước | Quan sát |
|:--|:--|
| Giá feed đổi, DEX chưa cập nhật | 1 MyUSD trên DEX còn **0,85 USD**, mất peg tạm thời |
| Arbitrage bán 846.523 ETH | 1 MyUSD = **1,0000 USD** |
| Carol 136% < 150% | Bị thanh lý: người thanh lý đốt 12.500 MyUSD, nhận 8,09 ETH = 13.749,90 MyUSD, **lãi 1.249,90 (10%)** |
| Sau thanh lý | Carol giữ 1,91 ETH và 12.500 MyUSD; Bob 170%, Alice 255% vẫn an toàn |

![Dashboard trước khi giá giảm: 160% / 200% / 300%, 1 MyUSD = 1 USD](evidence/ui-01-dashboard-before-crash.png){width=80%}

## 5.2 Giá rơi quá nhanh → nợ xấu

Tiếp tục cho ETH rơi 1.700 → 950 USD (−44%) trong một bước (`evidence/03-crash-950.log`):

| Người dùng | Tỷ lệ | Bot làm gì |
|:--|:--|:--|
| Alice | 142% | Thanh lý, lãi 666,62 MyUSD |
| Bob | **95%** | **Bỏ qua**: tài sản 9.500 < nợ 10.000, thanh lý sẽ lỗ 500 |

500 MyUSD của Bob đang lưu hành mà không có gì bảo chứng. Đó là **nợ xấu**. Test `test_B` cho kết quả tương tự: giảm 40% trong một bước tạo nợ xấu 1.009,28 MyUSD, và ai cố thanh lý cũng lỗ đúng số đó.

Đây là cơ chế của sự kiện MakerDAO "Black Thursday" (12/3/2020). Mạng nghẽn khiến thanh lý chậm hơn tốc độ giảm giá; khoảng 8,3 triệu USD ETH bị đấu giá với giá 0, nợ xấu khoảng 5,7 triệu DAI. Maker phải đúc thêm MKR để bán bù.

![Dashboard sau hai cú sụt: Bob 95% (đỏ); biểu đồ giá có hai lần mất peg tạm thời rồi hồi phục về 1](evidence/ui-03-dashboard-after-950.png){width=80%}

## 5.3 Tấn công oracle giá tức thời và cách phòng

`Oracle` của bài lab định giá ETH bằng giá tức thời của DEX. Giá này có thể bị đẩy trong một giao dịch nếu người tấn công có đủ vốn hoặc dùng flash loan.

| Bước | Test C — oracle = DEX | Test D — `FeedOracle` |
|:--|:--|:--|
| Cá voi vay 117.000 MyUSD với 100 ETH | 171%, an toàn | 171%, an toàn |
| Kẻ tấn công bán 125,08 ETH vào pool | Giá DEX 2.000 → 1.578,59 | Giá DEX cũng giảm, nhưng Engine không dùng giá DEX |
| Gọi `liquidate(whale)` | **Thành công**; nhận ETH theo giá bị ép + 10% | **Revert** `Engine__NotLiquidatable` |
| Mua lại ETH | | |
| Lãi của kẻ tấn công | **+19,39 ETH** | 0 |

`FeedOracle` mô phỏng cách thực tế:

- Giá đến từ nguồn bên ngoài (reporter kiểu Chainlink, có `latestRoundData`).
- Giá cũ hơn `heartbeat` bị từ chối (test `D2`).
- Tài sản thế chấp được định giá theo **giá mục tiêu** 1 MyUSD = 1 USD, như Maker.
- Ngoài đời còn thêm: nhiều nguồn giá lấy trung vị; độ trễ 1 giờ (Oracle Security Module của Maker); hoặc giá trung bình theo thời gian (TWAP).

## 5.4 FiatUSD — đọc lại hợp đồng USDT/USDC

Nhóm đọc mã nguồn đã xác minh của `TetherToken` (USDT) và `FiatTokenV2_2` (USDC). Kết luận: bên trong **không có giá và không có tài sản thế chấp**. Hợp đồng là một sổ cái ERC-20 cộng các quyền quản trị. `FiatUSD.sol` tái hiện các quyền đó:

| Quyền | USDT | USDC | FiatUSD |
|:--|:--|:--|:--|
| Phát hành | `issue` | `mint`, giới hạn `minterAllowance` | `mint` + allowance |
| Thu hồi khi khách rút | `redeem` | `burn` | `burn` |
| Chặn địa chỉ | `addBlackList` | `blacklist` | `blacklist` |
| Xóa tiền của địa chỉ bị chặn | `destroyBlackFunds` | không có | `destroyBlackFunds` |
| Dừng mọi chuyển khoản | `pause` | `pause` | `pause` |
| Nâng cấp | `deprecate` | proxy `upgradeTo` | không có |
| Bằng chứng dự trữ | Báo cáo quý (BDO) | Báo cáo tháng (Deloitte) | `publishAttestation` (chỉ là lời khai, chuỗi không kiểm chứng được) |

Test `E`:

1. Alice nạp 1.000 USD → 1.000 fUSD.
2. Bob rút 400 → cung còn 600.
3. Hacker bị chặn, 100 fUSD bị đóng băng rồi xóa → cung còn 500.
4. Issuer dừng toàn bộ chuyển khoản.

Test `E2`: nếu **khóa minter bị lộ**, kẻ tấn công chỉ mint được tối đa phần allowance. Sau đó issuer gỡ minter, chặn và xóa toàn bộ tiền giả. Câu hỏi này liên quan đến đợt lo ngại "AI phá chữ ký ECDSA" tháng 12/2026: với đồng fiat-backed, khóa quản trị là điểm yếu nhất.

## 5.5 Dữ liệu thật trên Ethereum

`yarn demo:live` đọc trực tiếp hợp đồng USDC/USDT trên mainnet qua RPC công khai, chỉ đọc (`evidence/06-live-mainnet.log`, 16/12/2026):

| | USDC | USDT |
|:--|:--|:--|
| `totalSupply` trên Ethereum | 46,4 tỷ | 80,3 tỷ |
| Tạm dừng | không | không |
| 8 giờ gần nhất | 1.355 lần mint (+403,7 triệu), 736 lần burn (−160,3 triệu) | không mint/burn |
| Vai trò quản trị | owner, masterMinter, blacklister, pauser là 4 địa chỉ khác nhau | 1 owner |

Kết quả trả lời câu hỏi "số USDC trên Ethereum có giảm không": **có, liên tục**. Cung giảm khi khách rút USD hoặc khi chuyển USDC sang chain khác qua Circle CCTP (burn ở chain nguồn, mint ở chain đích).

# 6. Stablecoin ngoài đời thực

## 6.1 Những lần stablecoin mất giá

| Thời điểm | Coin | Mức thấp nhất | Nguyên nhân | Tương ứng trong demo |
|:--|:--|:--|:--|:--|
| 12/3/2020 | DAI | Nợ xấu khoảng 5,7 triệu | Thanh lý chậm, đấu giá giá 0 | 5.2 |
| 5/2022 | UST | khoảng 0,15–0,25 USD | Mô hình thuật toán sụp | |
| 3/2023 | USDC | khoảng 0,87 USD | 3,3 tỷ USD dự trữ kẹt ở SVB | 5.4 (rủi ro ngân hàng) |
| 10/2025 | USDe (trên Binance) | 0,65 USD | Sàn dùng giá sổ lệnh nội bộ | 5.3 (rủi ro oracle) |
| 11/2025 | xUSD | khoảng 0,26 USD | Quỹ quản lý tài sản lỗ 93 triệu | |

## 6.2 Pháp lý: ai được phát hành?

- **Mỹ — GENIUS Act** (18/7/2025):
  - Chỉ "permitted payment stablecoin issuer" (công ty con ngân hàng, tổ chức được OCC hoặc bang cấp phép) được phát hành stablecoin thanh toán.
  - Dự trữ ≥ 1:1 bằng tài sản thanh khoản cao, công bố hằng tháng.
  - Cấm trả lãi cho người chỉ giữ coin.
- **EU — MiCA:** stablecoin một đồng tiền là "e-money token" và cần giấy phép. Binance ngừng các cặp USDT cho người dùng EEA từ 31/3/2025. Stablecoin Euro (EURC, EURCV, EURe…) tổng chỉ khoảng 0,8 tỷ EUR. Rào cản là pháp lý và nhu cầu, không phải kỹ thuật.
- **Việt Nam:**
  - Luật Công nghiệp công nghệ số (hiệu lực 1/1/2026) công nhận tài sản số.
  - Nghị quyết 05/2025/NQ-CP thí điểm thị trường tài sản mã hóa: giao dịch bằng VND; tài sản mã hóa phát hành mới **không được dựa trên tiền pháp định**.
  - VNDC (2018) quảng cáo bảo chứng 1:1 bằng VND. Bộ Công an đã khởi tố những người sáng lập (3/2026) và cho biết VNDC **không được ký quỹ** như quảng cáo. Đây là minh họa trực tiếp cho rủi ro tổ chức phát hành ở mục 5.4.

# 7. Đánh giá và hạn chế

| Hạng mục | Kết quả |
|:--|:--|
| Hoàn thành challenge | 44/44 test chấm điểm; giao diện hoạt động (ảnh mục 5) |
| Phần mở rộng | 9 test mới, 4 script demo, 2 hợp đồng mới, sửa 2 biểu đồ |
| Đóng góp sửa lỗi | 2 lỗi trong lời giải mẫu, có test chứng minh trước/sau |

**Hạn chế:**

1. `Oracle.setETHUSDPrice` không phân quyền, chỉ dùng cho demo local. Nhánh `challenge-only` giữ nguyên `Oracle.sol`.
2. `FeedOracle` có một reporter duy nhất, chưa có trung vị nhiều nguồn hay độ trễ.
3. Bot thanh lý chạy tuần tự trên chain local. Ngoài đời có cạnh tranh gas và MEV.
4. Hệ thống không xử lý nợ xấu. Maker dùng đấu giá nợ (in MKR) và Emergency Shutdown; Liquity dùng Stability Pool.
5. Chưa deploy lên testnet. Bài nộp chính là bản chạy local cùng bằng chứng.

**Hướng phát triển:** quỹ bảo hiểm hoặc Stability Pool để hấp thụ nợ xấu; nhiều loại tài sản thế chấp; oracle trung vị kèm độ trễ; deploy lên Sepolia.

# 8. Tài liệu tham khảo

1. Speedrun Ethereum — Challenge Stablecoins, <https://speedrunethereum.com/challenge/stablecoins>; mã nguồn <https://github.com/scaffold-eth/se-2-challenges/tree/challenge-stablecoins>.
2. MakerDAO Whitepaper (Oracle Security Module, Emergency Shutdown), <https://makerdao.com/en/whitepaper/>; Sky collateral, <https://info.skyeco.com/collateral/core>.
3. Liquity v1/v2 docs, <https://docs.liquity.org>.
4. Circle `stablecoin-evm` (FiatTokenV2_2), <https://github.com/circlefin/stablecoin-evm>; TetherToken verified source, <https://eth.blockscout.com/address/0xdAC17F958D2ee523a2206206994597C13D831ec7?tab=contract>.
5. DefiLlama Stablecoins, <https://defillama.com/stablecoins> (truy cập 16/12/2026).
6. GENIUS Act, Public Law 119-27, <https://www.congress.gov/119/plaws/publ27/PLAW-119publ27.htm>; ESMA statement on stablecoins (17/1/2025).
7. Black Thursday: Linum Labs (Medium, 2020). UST: NBER Working Paper w30256. USDC–SVB: Circle blog 11–12/3/2023. USDe: Ethena governance forum, CoinDesk 11/10/2025.
8. Bộ Công an, "Vụ án sàn giao dịch ONUS", 03/04/2026, <https://mps.gov.vn>; Nghị quyết 05/2025/NQ-CP, <https://ssc.gov.vn>.
9. ForkLog, "How AI Fears Triggered a Bitcoin Sell-Off", 12/12/2026.
10. Elaine Shi, *Foundations of Distributed Consensus and Blockchains* (tài liệu đọc thêm của môn học).

# Phụ lục A — Lệnh

| Lệnh | Tác dụng |
|:--|:--|
| `yarn chain` / `yarn start` | Chain local (anvil) / frontend |
| `yarn demo:reset` | Deploy và tạo 3 vị thế mẫu |
| `yarn demo:crash <giá>` | Đổi giá ETH/USD, arbitrage, thanh lý |
| `yarn demo:status` | Bảng vị thế và tỷ lệ toàn hệ thống |
| `yarn demo:live [giờ]` | Đọc USDC/USDT trên mainnet |
| `yarn test` / `yarn test:ext` | Toàn bộ test / test mở rộng có log |
| `yarn simulate`, `yarn interest-rate-controller` | Mô phỏng thị trường và bộ điều khiển lãi suất của challenge |
