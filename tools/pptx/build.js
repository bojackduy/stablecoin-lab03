// Builds ../../Slides.pptx — the seminar deck for Lab 03 (Stablecoins).
//   cd tools/pptx && npm install && node build.js
// Structured deck: theme + layouts + sections; native charts; icons from react-icons.
const path = require("path");
const pptxgen = require("pptxgenjs");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const sharp = require("sharp");
const QRCode = require("qrcode");
const fa = require("react-icons/fa6");
const { applyTheme } = require("./apply_theme.js");

const ROOT = path.resolve(__dirname, "..", "..");
const OUT = path.join(ROOT, "Slides.pptx");
const REPO_URL = "https://github.com/bojackduy/stablecoin-lab03";

// ------------------------------------------------------------------ theme
const THEME = {
  name: "Midnight Peg",
  headFontFace: "Georgia",
  bodyFontFace: "Arial",
  colors: {
    dk1: "0B1724", // midnight ink
    lt1: "FFFFFF",
    dk2: "334155", // slate body text
    lt2: "EDF7F3", // mint mist (cards)
    accent1: "047857", // peg green
    accent2: "B45309", // amber — demo / collateral buffer
    accent3: "DC2626", // red — liquidation, bad debt, attack
    accent4: "4F46E5", // indigo — fiat issuers
    accent5: "94A3B8", // muted slate
    accent6: "34D399", // light green for dark slides
    hlink: "047857",
    folHlink: "4F46E5",
  },
};
const HEX = THEME.colors;
const W = 13.333;
const H = 7.5;
const M = 0.6; // side margin

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.author = "Nhóm Lab 03";
pres.title = "Stablecoins — Seminar Lab 03";
pres.subject = "MyUSD stablecoin, Speedrun Ethereum challenge 7";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

// ------------------------------------------------------------------ assets
const iconCache = new Map();
async function icon(Comp, hex = "FFFFFF") {
  const key = `${Comp.name}-${hex}`;
  if (!iconCache.has(key)) {
    const svg = renderToStaticMarkup(React.createElement(Comp, { color: `#${hex}`, size: 256 }));
    const buf = await sharp(Buffer.from(svg)).resize(256, 256).png().toBuffer();
    iconCache.set(key, "image/png;base64," + buf.toString("base64"));
  }
  return iconCache.get(key);
}

const imgMeta = new Map();
async function meta(file) {
  if (!imgMeta.has(file)) imgMeta.set(file, await sharp(file).metadata());
  return imgMeta.get(file);
}

/** Place an image inside a box, keeping its aspect ratio, centred. */
async function addImageFit(slide, file, x, y, w, h, opts = {}) {
  const m = await meta(file);
  const r = m.width / m.height;
  let iw = w;
  let ih = w / r;
  if (ih > h) {
    ih = h;
    iw = h * r;
  }
  const ix = x + (w - iw) / 2;
  const iy = opts.top ? y : y + (h - ih) / 2;
  slide.addImage({ path: file, x: ix, y: iy, w: iw, h: ih, altText: opts.alt || "", objectName: opts.name });
  return { x: ix, y: iy, w: iw, h: ih };
}

const shadow = () => ({ type: "outer", color: HEX.dk1, opacity: 0.12, blur: 6, offset: 2, angle: 90 });

async function iconCircle(slide, Comp, x, y, d, fill = C.accent1, glyph = "FFFFFF", name) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: "none" }, objectName: name ? `${name} circle` : undefined });
  const p = d * 0.25;
  slide.addImage({ data: await icon(Comp, glyph), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: "", objectName: name ? `${name} icon` : undefined });
}

function card(slide, x, y, w, h, opts = {}) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h,
    rectRadius: 0.12,
    fill: { color: opts.fill || C.background2, transparency: opts.transparency || 0 },
    line: opts.line ? { color: opts.line, width: 1.25 } : { type: "none" },
    shadow: opts.shadow ? shadow() : undefined,
    objectName: opts.name,
  });
}

function text(slide, t, opts) {
  slide.addText(t, { isTextBox: true, margin: 0, valign: "top", ...opts });
}

function chip(slide, label, x, y, w, fill, color = C.background1, h = 0.4, fontSize = 13) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: h / 2, fill: { color: fill }, line: { type: "none" } });
  text(slide, label, { x, y, w, h, fontSize, bold: true, color, align: "center", valign: "middle" });
}

// ------------------------------------------------------------------ layouts
const FOOT = "Stablecoins · Seminar Lab 03 · 17/12/2026";
pres.defineSlideMaster({
  title: "TITLE",
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M + 0.1, y: 1.45, w: 8.0, h: 2.25, fontSize: 56, bold: true, color: C.background1, align: "left", valign: "bottom", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: M + 0.1, y: 3.9, w: 7.2, h: 1.3, fontSize: 22, color: C.accent6, align: "left", valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: C.background1 },
  margin: [0.5, M, 0.6, M],
  objects: [
    { placeholder: { options: { name: "kicker", type: "body", x: M, y: 0.38, w: 9, h: 0.32, fontSize: 13, bold: true, color: C.accent1, charSpacing: 1, margin: 0 }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.72, w: W - 2 * M, h: 0.72, fontSize: 34, bold: true, color: C.text1, align: "left", valign: "top", margin: 0 }, text: "" } },
    { text: { text: FOOT, options: { x: M, y: H - 0.42, w: 6, h: 0.25, fontSize: 10, color: C.accent5, margin: 0 } } },
  ],
  slideNumber: { x: W - M - 0.6, y: H - 0.42, w: 0.6, h: 0.25, fontSize: 10, color: C.accent5, align: "right" },
});
pres.defineSlideMaster({
  title: "DARK",
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "kicker", type: "body", x: M, y: 0.38, w: 9, h: 0.32, fontSize: 13, bold: true, color: C.accent6, charSpacing: 1, margin: 0 }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.72, w: W - 2 * M, h: 0.72, fontSize: 34, bold: true, color: C.background1, align: "left", valign: "top", margin: 0 }, text: "" } },
    { text: { text: FOOT, options: { x: M, y: H - 0.42, w: 6, h: 0.25, fontSize: 10, color: C.accent5, margin: 0 } } },
  ],
  slideNumber: { x: W - M - 0.6, y: H - 0.42, w: 0.6, h: 0.25, fontSize: 10, color: C.accent5, align: "right" },
});

function content(section, kicker, title, master = "CONTENT") {
  const s = pres.addSlide({ masterName: master, sectionTitle: section });
  s.addText(kicker.toUpperCase(), { placeholder: "kicker" });
  s.addText(title, { placeholder: "title" });
  return s;
}

const chartText = { catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt", legendFontFace: "+mn-lt", titleFontFace: "+mn-lt" };

// ================================================================== slides
async function build() {
  const S1 = "Mở đầu";
  const S2 = "Phần 1 · Khái niệm";
  const S3 = "Phần 2 · Tự xây stablecoin";
  const S4 = "Phần 3 · USDT/USDC ngoài đời";
  const S5 = "Phần 4 · Pháp lý và Việt Nam";
  const S6 = "Kết luận";

  // ---------------------------------------------------------------- 1 title
  pres.addSection({ title: S1 });
  {
    const s = pres.addSlide({ masterName: "TITLE", sectionTitle: S1 });
    text(s, "SEMINAR LAB 03 · BLOCKCHAIN VÀ ỨNG DỤNG · 17/12/2026", { x: M + 0.1, y: 1.0, w: 8, h: 0.35, fontSize: 13, bold: true, color: C.accent6, charSpacing: 1 });
    s.addText("Stablecoins", { placeholder: "title" });
    s.addText("Tự xây một đồng 1 USD — và hiểu vì sao USDT, USDC, DAI giữ được giá", { placeholder: "body" });
    text(s, "Khoa · Chí Quốc · Khánh · Duy", { x: M + 0.1, y: 5.85, w: 6, h: 0.4, fontSize: 16, color: C.background1 });
    // peg ring motif
    const cx = 10.25, cy = 3.6, d = 3.7;
    s.addShape(pres.shapes.OVAL, { x: cx - d / 2, y: cy - d / 2, w: d, h: d, fill: { type: "none" }, line: { color: C.accent6, width: 5 }, objectName: "peg ring" });
    s.addShape(pres.shapes.OVAL, { x: cx - d / 2 - 0.35, y: cy - d / 2 - 0.35, w: d + 0.7, h: d + 0.7, fill: { type: "none" }, line: { color: C.accent6, width: 1, dashType: "dash", transparency: 50 }, objectName: "peg orbit" });
    text(s, "1,00", { x: cx - 1.6, y: cy - 0.85, w: 3.2, h: 1.1, fontSize: 66, bold: true, color: C.background1, align: "center", valign: "middle", fontFace: THEME.headFontFace });
    text(s, "USD", { x: cx - 1.6, y: cy + 0.3, w: 3.2, h: 0.45, fontSize: 20, bold: true, color: C.accent6, align: "center", charSpacing: 4 });
    chip(s, "ETH · 150%", cx - d / 2 - 0.55, cy + d / 2 - 0.35, 1.55, C.accent2);
    chip(s, "MyUSD", cx + d / 2 - 0.95, cy - d / 2 - 0.05, 1.25, C.accent1);
    s.addNotes(
      "Chào thầy và các bạn. Nhóm trình bày chủ đề Stablecoins, challenge số 7 của Speedrun Ethereum. " +
        "Nhóm không chỉ đọc lý thuyết mà tự xây một stablecoin tên MyUSD, cho giá ETH sụp để xem nó phản ứng thế nào, " +
        "rồi đem so với USDT, USDC ngoài đời. Bài đi theo 15 câu hỏi nhóm tự đặt ra.",
    );
  }

  // ---------------------------------------------------------------- 2 agenda
  {
    const s = content(S1, "Mạch trình bày", "15 câu hỏi nhóm tự đặt ra, chia 4 phần");
    const parts = [
      [fa.FaBookOpen, "Khái niệm", "Stablecoin là gì? Có mấy loại? Collateral là gì?", "Q1–Q3", false],
      [fa.FaHammer, "Tự xây stablecoin", "MyUSD chạy thế nào, giữ 1 USD ra sao, giá ETH sụp thì sao, khi nào thì sập?", "Q4–Q7", true],
      [fa.FaBuildingColumns, "USDT/USDC ngoài đời", "Đọc smart contract, cung tăng giảm, Ethereum sập, đợt “AI phá chữ ký”", "Q8–Q11", false],
      [fa.FaScaleBalanced, "Pháp lý và Việt Nam", "Ai được phát hành? Euro thì sao? Mua ở đâu cho rẻ? VNDC?", "Q12–Q15", false],
    ];
    const cw = 2.85, gap = 0.243, y = 1.85, ch = 4.55;
    for (let i = 0; i < parts.length; i++) {
      const [Ic, t, d, q, demo] = parts[i];
      const x = M + i * (cw + gap);
      card(s, x, y, cw, ch, { shadow: true, name: `part ${i + 1}` });
      await iconCircle(s, Ic, x + 0.3, y + 0.35, 0.85, demo ? C.accent2 : C.accent1);
      text(s, `0${i + 1}`, { x: x + cw - 1.0, y: y + 0.38, w: 0.7, h: 0.6, fontSize: 28, bold: true, color: C.accent5, align: "right", fontFace: THEME.headFontFace });
      text(s, t, { x: x + 0.3, y: y + 1.45, w: cw - 0.6, h: 0.75, fontSize: 20, bold: true, color: C.text1, fontFace: THEME.headFontFace });
      text(s, d, { x: x + 0.3, y: y + 2.25, w: cw - 0.6, h: 1.55, fontSize: 15, color: C.text2 });
      chip(s, q, x + 0.3, y + ch - 0.65, 1.15, C.text1);
      if (demo) chip(s, "DEMO", x + 1.6, y + ch - 0.65, 0.95, C.accent2);
    }
    s.addNotes("Bốn phần. Phần 2 có demo trực tiếp trên máy: nhóm sẽ cho giá ETH sụp hai lần và xem hệ thống phản ứng.");
  }

  // ---------------------------------------------------------------- 3 Q1
  pres.addSection({ title: S2 });
  {
    const s = content(S2, "Q1 · Khái niệm", "Stablecoin là gì, vì sao crypto cần nó?");
    const rows = [
      [fa.FaDollarSign, "Một token giữ giá ổn định", "Bám quanh một tài sản tham chiếu, thường là 1 USD."],
      [fa.FaChartLine, "Vì crypto dao động mạnh", "BTC giảm khoảng 30% chỉ trong 3–5/12/2026."],
      [fa.FaRightLeft, "Đơn vị ổn định trên chuỗi", "Định giá, thanh toán, cho vay, giữ tiền — không cần rút về ngân hàng."],
    ];
    for (let i = 0; i < rows.length; i++) {
      const [Ic, h, d] = rows[i];
      const y = 1.85 + i * 1.55;
      await iconCircle(s, Ic, M, y, 0.75);
      text(s, h, { x: M + 1.0, y: y - 0.02, w: 4.9, h: 0.4, fontSize: 19, bold: true, color: C.text1 });
      text(s, d, { x: M + 1.0, y: y + 0.42, w: 4.9, h: 0.75, fontSize: 15, color: C.text2 });
    }
    text(s, "278 tỷ USD", { x: 7.0, y: 1.6, w: 5.7, h: 0.95, fontSize: 54, bold: true, color: C.accent1, fontFace: THEME.headFontFace });
    text(s, "tổng giá trị stablecoin ngày 16/12/2026 (DefiLlama)", { x: 7.0, y: 2.55, w: 5.7, h: 0.35, fontSize: 13, color: C.text2 });
    s.addChart(pres.charts.DOUGHNUT, [{ name: "Vốn hóa", labels: ["USDT", "USDC", "Các đồng khác"], values: [172.2, 69.0, 37.2] }], {
      x: 7.0, y: 3.0, w: 5.7, h: 3.85, holeSize: 55,
      chartColors: [HEX.accent1, HEX.accent4, HEX.accent5],
      showLegend: true, legendPos: "r", legendFontSize: 14, legendColor: HEX.dk2,
      showValue: false, showPercent: true, dataLabelColor: "FFFFFF", dataLabelFontSize: 12, dataLabelFontBold: true,
      showTitle: false, ...chartText, objectName: "market share doughnut",
    });
    s.addNotes("USDT khoảng 172 tỷ, USDC khoảng 69 tỷ; hai đồng này chiếm khoảng 87% thị trường. Cả hai đều là loại bảo chứng bằng tiền pháp định — sẽ quay lại ở phần 3.");
  }

  // ---------------------------------------------------------------- 4 Q2
  {
    const s = content(S2, "Q2 · Khái niệm", "Bốn cách giữ lời hứa “1 token = 1 USD”");
    const types = [
      [fa.FaLandmark, "Bảo chứng tiền pháp định", "USDT, USDC, EURC", "Công ty giữ tiền mặt, tín phiếu; đổi 1:1", "Công ty phát hành, ngân hàng", C.accent4, false],
      [fa.FaEthereum, "Thế chấp crypto vượt mức", "DAI, LUSD, RAI, MyUSD", "Khóa ETH lớn hơn nợ; lãi suất + thanh lý", "Code, oracle, người thanh lý", C.accent1, true],
      [fa.FaGears, "Thuật toán", "UST (sập 5/2022)", "Đốt/đúc với một token thứ hai", "Niềm tin của thị trường", C.accent3, false],
      [fa.FaScaleUnbalancedFlip, "Delta-neutral", "USDe", "Giữ crypto + short phái sinh", "Sàn phái sinh, funding rate", C.accent2, false],
    ];
    const cw = 5.95, ch = 2.4;
    for (let i = 0; i < 4; i++) {
      const [Ic, t, ex, how, trust, col, ours] = types[i];
      const x = M + (i % 2) * (cw + 0.233), y = 1.7 + Math.floor(i / 2) * (ch + 0.3);
      card(s, x, y, cw, ch, { fill: ours ? C.accent1 : C.background2, transparency: ours ? 88 : 0, line: ours ? C.accent1 : undefined, name: `type ${t}` });
      await iconCircle(s, Ic, x + 0.3, y + 0.3, 0.8, col);
      text(s, t, { x: x + 1.3, y: y + 0.28, w: cw - 1.6, h: 0.42, fontSize: 19, bold: true, color: C.text1 });
      text(s, ex, { x: x + 1.3, y: y + 0.72, w: cw - 1.6, h: 0.35, fontSize: 14, bold: true, color: col });
      text(s, how, { x: x + 1.3, y: y + 1.15, w: cw - 1.6, h: 0.4, fontSize: 15, color: C.text2 });
      text(s, [{ text: "Phải tin: ", options: { bold: true, color: C.text1 } }, { text: trust, options: { color: C.text2 } }], { x: x + 1.3, y: y + 1.65, w: cw - 1.6, h: 0.4, fontSize: 15 });
      if (ours) chip(s, "NHÓM XÂY LOẠI NÀY", x + cw - 2.3, y + 0.72, 2.05, C.accent1, C.background1, 0.34, 11);
    }
    s.addNotes("Khác biệt cốt lõi giữa các loại là: ai, hoặc cái gì, bảo đảm lời hứa 1 USD. Nhóm xây loại thứ hai — thế chấp crypto, giống DAI phiên bản đầu.");
  }

  // ---------------------------------------------------------------- 5 Q3
  {
    const s = content(S2, "Q3 · Khái niệm", "Collateral: vì sao phải khóa 150%?");
    // diagram
    const base = 6.45, x1 = M + 0.4, bw = 1.7;
    const hEth = 4.2, hDebt = hEth / 1.5;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x1, y: base - hEth, w: bw, h: hEth, rectRadius: 0.08, fill: { color: C.accent1 }, line: { type: "none" }, objectName: "collateral bar" });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x1 + bw + 0.6, y: base - hDebt, w: bw, h: hDebt, rectRadius: 0.08, fill: { color: C.accent4 }, line: { type: "none" }, objectName: "debt bar" });
    text(s, "1.500 USD", { x: x1, y: base - hEth + 0.2, w: bw, h: 0.45, fontSize: 20, bold: true, color: C.background1, align: "center" });
    text(s, "ETH khóa lại", { x: x1, y: base - hEth + 0.65, w: bw, h: 0.35, fontSize: 14, color: C.background1, align: "center" });
    text(s, "1.000", { x: x1 + bw + 0.6, y: base - hDebt + 0.2, w: bw, h: 0.45, fontSize: 20, bold: true, color: C.background1, align: "center" });
    text(s, "MyUSD được mint", { x: x1 + bw + 0.6, y: base - hDebt + 0.65, w: bw, h: 0.35, fontSize: 14, color: C.background1, align: "center" });
    // buffer bracket
    const bx = x1 + 2 * bw + 0.75;
    s.addShape(pres.shapes.LINE, { x: bx, y: base - hEth, w: 0, h: hEth - hDebt, line: { color: C.accent2, width: 2.5 } });
    s.addShape(pres.shapes.LINE, { x: bx - 0.15, y: base - hEth, w: 0.15, h: 0, line: { color: C.accent2, width: 2.5 } });
    s.addShape(pres.shapes.LINE, { x: bx - 0.15, y: base - hDebt, w: 0.15, h: 0, line: { color: C.accent2, width: 2.5 } });
    text(s, "vùng đệm\n500 USD", { x: bx + 0.15, y: base - hEth + 0.25, w: 1.4, h: 0.8, fontSize: 14, bold: true, color: C.accent2 });
    // right side
    const rx = 7.3;
    text(s, "Collateral = tài sản khóa lại để bảo đảm khoản nợ. ETH có thể giảm 20–40% trong vài ngày, nên khoản nợ phải nhỏ hơn hẳn giá trị thế chấp.", { x: rx, y: 1.7, w: 5.4, h: 1.25, fontSize: 16, color: C.text2 });
    const stats = [["150%", "MyUSD (bài lab)", C.accent1], ["145%", "Sky/Maker, vault ETH-A", C.accent4], ["110%", "Liquity — thanh lý ngay", C.accent2]];
    stats.forEach(([v, l, col], i) => {
      const y = 3.15 + i * 1.0;
      card(s, rx, y, 5.4, 0.82, { name: `ratio ${v}` });
      text(s, v, { x: rx + 0.25, y: y + 0.1, w: 1.6, h: 0.62, fontSize: 28, bold: true, color: col, valign: "middle", fontFace: THEME.headFontFace });
      text(s, l, { x: rx + 1.9, y: y + 0.1, w: 3.3, h: 0.62, fontSize: 16, color: C.text1, valign: "middle" });
    });
    text(s, [{ text: "Dưới ngưỡng → ", options: { bold: true, color: C.accent3 } }, { text: "ai cũng được thanh lý vị thế và nhận thưởng 10%.", options: { color: C.text2 } }], { x: rx, y: 6.25, w: 5.4, h: 0.4, fontSize: 15 });
    s.addNotes("Tỷ lệ cao thì an toàn nhưng tốn vốn; tỷ lệ thấp thì hiệu quả vốn nhưng phải thanh lý cực nhanh. Liquity chấp nhận 110% vì thanh lý tức thì bằng Stability Pool.");
  }

  // ---------------------------------------------------------------- 6 Q4
  pres.addSection({ title: S3 });
  {
    const s = content(S3, "Q4 · Tự xây stablecoin", "Tự xây được không? Được — nhóm xây MyUSD");
    const steps = ["Nạp ETH làm thế chấp", "Mint MyUSD (tỷ lệ ≥ 150%)", "Dùng MyUSD: bán, gửi, thanh toán", "Trả nợ bằng repayUpTo", "Rút ETH về ví"];
    steps.forEach((t, i) => {
      const y = 1.75 + i * 0.98;
      s.addShape(pres.shapes.OVAL, { x: M, y, w: 0.55, h: 0.55, fill: { color: C.accent1 }, line: { type: "none" } });
      text(s, String(i + 1), { x: M, y, w: 0.55, h: 0.55, fontSize: 16, bold: true, color: C.background1, align: "center", valign: "middle" });
      text(s, t, { x: M + 0.75, y: y + 0.02, w: 3.0, h: 0.6, fontSize: 15, color: C.text1, valign: "middle" });
    });
    card(s, 4.55, 1.6, 8.18, 5.25, { fill: C.background1, line: "D6E4DE", name: "architecture frame" });
    await addImageFit(s, path.join(ROOT, "figures/architecture.png"), 4.7, 1.75, 7.9, 4.95, { alt: "Kiến trúc MyUSD: Engine, MyUSD, Oracle, DEX, Staking, RateController và phần mở rộng", name: "architecture diagram" });
    s.addNotes("Sáu hợp đồng. Nhóm viết MyUSDEngine — phần lõi: nhận thế chấp, mint, tính lãi, thanh lý. Phần màu vàng là phần mở rộng của nhóm: bot crash, FeedOracle kiểu Chainlink và FiatUSD kiểu USDC.");
  }

  // ---------------------------------------------------------------- 7 Q5
  {
    const s = content(S3, "Q5 · Giữ giá", "Giữ 1 USD là cân bằng động, không phải neo cứng");
    const levers = [
      [fa.FaPercent, "Lãi vay ↑", "Mint đắt hơn, người vay mua MyUSD để trả nợ → cung giảm → giá lên.", C.accent3],
      [fa.FaPiggyBank, "Lãi tiết kiệm ↑", "Người dùng mua MyUSD để gửi lấy lãi → cầu tăng → giá lên.", C.accent1],
      [fa.FaRightLeft, "Arbitrage", "Dưới 1 USD: mua rẻ để trả nợ. Trên 1 USD: mint rồi bán.", C.accent4],
    ];
    const cw = 3.85, gap = 0.29;
    for (let i = 0; i < 3; i++) {
      const [Ic, t, d, col] = levers[i];
      const x = M + i * (cw + gap), y = 1.75;
      card(s, x, y, cw, 2.9, { shadow: true, name: `lever ${i + 1}` });
      await iconCircle(s, Ic, x + 0.3, y + 0.3, 0.8, col);
      text(s, t, { x: x + 0.3, y: y + 1.3, w: cw - 0.6, h: 0.45, fontSize: 21, bold: true, color: C.text1 });
      text(s, d, { x: x + 0.3, y: y + 1.8, w: cw - 0.6, h: 0.95, fontSize: 15, color: C.text2 });
    }
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M, y: 4.95, w: W - 2 * M, h: 0.95, rectRadius: 0.12, fill: { color: C.text1 }, line: { type: "none" }, objectName: "constraint banner" });
    await iconCircle(s, fa.FaScaleBalanced, M + 0.25, 5.1, 0.65, C.accent6, HEX.dk1);
    text(s, [{ text: "Ràng buộc: lãi vay ≥ lãi tiết kiệm. ", options: { bold: true, color: C.accent6 } }, { text: "Mọi MyUSD đều do người vay tạo ra — lãi trả cho người gửi lấy từ chính họ.", options: { color: C.background1 } }], { x: M + 1.1, y: 5.05, w: 10.8, h: 0.75, fontSize: 16, valign: "middle" });
    text(s, [{ text: "Tính lãi theo debt shares: ", options: { bold: true, color: C.text1 } }, { text: "chỉ cập nhật một tỷ giá chung cho mọi người vay (O(1) gas) — Aave và Compound cũng làm vậy.", options: { color: C.text2 } }], { x: M, y: 6.15, w: W - 2 * M, h: 0.45, fontSize: 15 });
    s.addNotes("Peg không phải con số cứng mà là trạng thái cân bằng. Bộ điều khiển lãi suất của challenge (yarn interest-rate-controller) cho thấy giá dao động quanh 1 USD.");
  }

  // ---------------------------------------------------------------- 8 DEMO 1
  {
    const s = content(S3, "Demo 1 · trạng thái ban đầu", "3 người vay, 1 MyUSD = 1,00 USD", "DARK");
    chip(s, "DEMO", W - M - 1.1, 0.4, 1.1, C.accent2);
    await addImageFit(s, path.join(ROOT, "evidence/ui-01-dashboard-before-crash.png"), M, 1.6, 7.4, 5.25, { alt: "Dashboard MyUSD trước khi giá giảm", name: "dashboard before" });
    const rx = 8.55;
    text(s, "Mỗi người khóa 10 ETH (giá 2.000 USD)", { x: rx, y: 1.7, w: 4.2, h: 0.4, fontSize: 16, color: C.background1 });
    const who = [["Alice", "300%", C.accent1], ["Bob", "200%", C.accent1], ["Carol", "160%", C.accent2], ["Protocol LP", "1000%", C.accent5]];
    who.forEach(([n, r, col], i) => {
      const y = 2.35 + i * 0.85;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: rx, y, w: 4.2, h: 0.68, rectRadius: 0.1, fill: { color: C.background1, transparency: 92 }, line: { type: "none" } });
      text(s, n, { x: rx + 0.25, y, w: 2.2, h: 0.68, fontSize: 17, bold: true, color: C.background1, valign: "middle" });
      text(s, r, { x: rx + 2.3, y, w: 1.65, h: 0.68, fontSize: 22, bold: true, color: col, valign: "middle", align: "right", fontFace: THEME.headFontFace });
    });
    text(s, [{ text: "Carol sát ngưỡng 150%.", options: { bold: true, color: C.accent6, breakLine: true } }, { text: "yarn demo:reset", options: { color: C.accent5, fontFace: "Courier New" } }], { x: rx, y: 5.9, w: 4.2, h: 0.7, fontSize: 14, paraSpaceAfter: 4 });
    s.addNotes("Trên máy: mở http://localhost:3000/dashboard. Ba người đã khóa 10 ETH mỗi người. Dòng 1000% là vị thế của giao thức, cung cấp thanh khoản cho DEX.");
  }

  // ---------------------------------------------------------------- 9 Q6 crash chart
  {
    const s = content(S3, "Q6 · Giá ETH thay đổi thì sao? · Demo 2", "ETH giảm 15%: mất peg vài giây, rồi tự hồi");
    s.addChart(pres.charts.LINE, [{ name: "Giá 1 MyUSD (USD)", labels: ["Ban đầu", "ETH 1.700", "Arbitrage", "ETH 950", "Arbitrage"], values: [1.0, 0.85, 1.0, 0.5588, 1.0] }], {
      x: M, y: 1.6, w: 7.3, h: 5.2,
      chartColors: [HEX.accent1], lineSize: 3, lineDataSymbol: "circle", lineDataSymbolSize: 10,
      showValue: true, dataLabelPosition: "t", dataLabelFormatCode: "0.00", dataLabelColor: HEX.dk1, dataLabelFontSize: 13, dataLabelFontBold: true,
      valAxisMinVal: 0.4, valAxisMaxVal: 1.1, valAxisMajorUnit: 0.1, valAxisLabelFormatCode: "0.0", valAxisLabelColor: HEX.dk2, catAxisLabelColor: HEX.dk2, valAxisLabelFontSize: 12, catAxisLabelFontSize: 12,
      valGridLine: { color: "E2E8F0", size: 0.75 }, catGridLine: { style: "none" },
      showLegend: false, showTitle: true, title: "Giá 1 MyUSD trên DEX qua hai cú sụt (USD)", titleFontSize: 14, titleColor: HEX.dk1,
      ...chartText, objectName: "MyUSD price line",
    });
    const rx = 8.25;
    const steps = [
      ["Feed giá đổi 2.000 → 1.700", "DEX chưa biết: 1 MyUSD tạm còn 0,85 USD.", C.accent2],
      ["Arbitrage bán 846.523 ETH", "Giá DEX bằng giá thật: MyUSD về 1,00 USD.", C.accent4],
      ["Bot thanh lý Carol (136%)", "Trả 12.500 MyUSD, nhận 8,09 ETH (13.750 USD): lãi 10%.", C.accent3],
    ];
    steps.forEach(([h, d, col], i) => {
      const y = 1.75 + i * 1.6;
      s.addShape(pres.shapes.OVAL, { x: rx, y, w: 0.6, h: 0.6, fill: { color: col }, line: { type: "none" } });
      text(s, String(i + 1), { x: rx, y, w: 0.6, h: 0.6, fontSize: 18, bold: true, color: C.background1, align: "center", valign: "middle" });
      text(s, h, { x: rx + 0.8, y: y - 0.02, w: 3.7, h: 0.45, fontSize: 17, bold: true, color: C.text1 });
      text(s, d, { x: rx + 0.8, y: y + 0.45, w: 3.7, h: 0.85, fontSize: 15, color: C.text2 });
    });
    text(s, "Lệnh: yarn demo:crash 1700", { x: rx + 0.8, y: 6.45, w: 3.7, h: 0.3, fontSize: 13, color: C.accent5, fontFace: "Courier New" });
    s.addNotes(
      "Chạy yarn demo:crash 1700. Đọc ba dòng: feed, arb, bot. Nhấn mạnh: lab gốc cố định ETH/USD; nhóm cho nó thay đổi. " +
        "Thực tế giá đến từ oracle: Maker dùng nhiều nguồn và trễ 1 giờ, Liquity dùng Chainlink. Carol vẫn giữ 1,91 ETH dư và 12.500 MyUSD đã mint.",
    );
  }

  // ---------------------------------------------------------------- 10 sequence
  {
    const s = content(S3, "Q6 · Thanh lý từng bước", "Không cần ai điều phối: chỉ cần động cơ lợi nhuận");
    card(s, M, 1.6, W - 2 * M, 4.45, { fill: C.background1, line: "D6E4DE", name: "sequence frame" });
    await addImageFit(s, path.join(ROOT, "figures/crash-sequence.png"), M + 0.15, 1.7, W - 2 * M - 0.3, 4.25, { alt: "Trình tự: giá feed đổi, arbitrage, bot thanh lý Carol", name: "crash sequence" });
    await iconCircle(s, fa.FaCircleCheck, M, 6.3, 0.5, C.accent1);
    text(s, [{ text: "Carol vẫn giữ 1,91 ETH dư và 12.500 MyUSD đã mint. ", options: { bold: true, color: C.text1 } }, { text: "Thưởng 10% đủ để người lạ tự canh hệ thống.", options: { color: C.text2 } }], { x: M + 0.7, y: 6.3, w: 11.3, h: 0.5, fontSize: 16, valign: "middle" });
    s.addNotes("Arbitrageur và người thanh lý đều là người lạ, làm vì có lãi. Hệ thống sau thanh lý vẫn đủ bảo chứng.");
  }

  // ---------------------------------------------------------------- Q16 DAI (new question from Khoa)
  {
    const s = content(S3, "Q16 · DAI ngoài đời", "DAI xử lý giá ETH/USD thay đổi thế nào?");
    const steps = [
      [fa.FaTowerBroadcast, "Nhiều nguồn giá", "Medianizer lấy trung vị: một nguồn sai không kéo được giá.", C.accent4],
      [fa.FaHourglassHalf, "OSM trễ 1 giờ", "Giá mới có hiệu lực sau 1 giờ: kịp phát hiện oracle bị tấn công.", C.accent2],
      [fa.FaShieldHalved, "Vùng đệm 145%", "Vault ETH-A phải giữ ≥ 145% theo giá đã trễ.", C.accent1],
      [fa.FaGavel, "Đấu giá Hà Lan", "Liquidations 2.0: giá giảm dần, mua trọn lô trong một block.", C.accent3],
      [fa.FaLifeRing, "Nếu vẫn thiếu", "Quỹ thặng dư bù; còn thiếu thì đúc MKR/SKY bán bù.", C.text2],
    ];
    const cw = 2.2, gap = 0.283, y = 1.7, ch = 3.05;
    for (let i = 0; i < steps.length; i++) {
      const [Ic, t, d, col] = steps[i];
      const x = M + i * (cw + gap);
      card(s, x, y, cw, ch, { shadow: true, name: `dai step ${i + 1}` });
      await iconCircle(s, Ic, x + 0.25, y + 0.25, 0.7, col);
      text(s, String(i + 1), { x: x + cw - 0.75, y: y + 0.25, w: 0.5, h: 0.55, fontSize: 24, bold: true, color: C.accent5, align: "right", fontFace: THEME.headFontFace });
      text(s, t, { x: x + 0.25, y: y + 1.08, w: cw - 0.5, h: 0.62, fontSize: 16, bold: true, color: C.text1 });
      text(s, d, { x: x + 0.25, y: y + 1.78, w: cw - 0.5, h: 1.15, fontSize: 14, color: C.text2 });
      if (i < steps.length - 1) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + cw + 0.04, y: y + ch / 2 - 0.12, w: gap - 0.08, h: 0.24, fill: { color: C.accent5 }, line: { type: "none" } });
    }
    const bw = 5.95, by = 5.0, bh = 1.7;
    card(s, M, by, bw, bh, { fill: C.accent4, transparency: 90, line: C.accent4, name: "psm card" });
    await iconCircle(s, fa.FaRightLeft, M + 0.25, by + 0.25, 0.6, C.accent4);
    text(s, "PSM: đổi USDC ↔ DAI 1:1", { x: M + 1.05, y: by + 0.25, w: bw - 1.3, h: 0.45, fontSize: 17, bold: true, color: C.text1 });
    text(s, "Giữ peg rất chắc, nhưng DAI gánh rủi ro USDC: rơi theo USDC khi SVB sập (3/2023).", { x: M + 1.05, y: by + 0.75, w: bw - 1.3, h: 0.9, fontSize: 14, color: C.text2 });
    const lx = M + bw + 0.233;
    card(s, lx, by, bw, bh, { fill: C.text1, name: "lab card" });
    await iconCircle(s, fa.FaFlask, lx + 0.25, by + 0.25, 0.6, C.accent6, HEX.dk1);
    text(s, "Vì sao lab cố định ETH/USD?", { x: lx + 1.05, y: by + 0.25, w: bw - 1.3, h: 0.45, fontSize: 17, bold: true, color: C.background1 });
    text(s, "README: để thấy riêng tác động của lãi suất lên peg. Nhóm bỏ đơn giản hóa này bằng yarn demo:crash.", { x: lx + 1.05, y: by + 0.75, w: bw - 1.3, h: 0.9, fontSize: 14, color: C.accent5 });
    s.addNotes(
      "Câu hỏi của Khoa, xuất phát từ README: lab cố định ETH/USD để đơn giản hóa. DAI ngoài đời xử lý qua 5 bước: trung vị nhiều nguồn, OSM trễ 1 giờ, vùng đệm 145%, đấu giá Hà Lan (Liquidations 2.0, MIP45), và nếu thiếu thì quỹ thặng dư rồi đúc MKR/SKY. " +
        "PSM giữ peg bằng USDC nhưng làm DAI phụ thuộc USDC. MakerDAO đã đổi tên thành Sky; DAI chuyển được 1:1 sang USDS.",
    );
  }

  // ---------------------------------------------------------------- 11 Q7 bad debt
  {
    const s = content(S3, "Q7 · Khi nào thì sập? · Demo 4", "Giá rơi nhanh hơn thanh lý → nợ xấu");
    card(s, M, 1.65, 5.3, 5.1, { name: "bad debt card" });
    await iconCircle(s, fa.FaTriangleExclamation, M + 0.35, 1.95, 0.8, C.accent3);
    text(s, "500 USD", { x: M + 0.35, y: 2.95, w: 4.7, h: 1.0, fontSize: 60, bold: true, color: C.accent3, fontFace: THEME.headFontFace });
    text(s, "nợ xấu của Bob khi ETH rơi 1.700 → 950 USD (−44%) trong một bước", { x: M + 0.35, y: 3.95, w: 4.6, h: 0.7, fontSize: 15, color: C.text2 });
    text(s, [
      { text: "9.500 USD tài sản < 10.000 USD nợ", options: { bold: true, color: C.text1, breakLine: true } },
      { text: "Thanh lý sẽ lỗ 500 → bot bỏ qua. 500 MyUSD lưu hành mà không có gì bảo chứng.", options: { color: C.text2, breakLine: true } },
      { text: "DAI 12/3/2020: nợ xấu khoảng 5,7 triệu DAI, Maker phải in MKR để bù.", options: { color: C.text2 } },
    ], { x: M + 0.35, y: 4.8, w: 4.6, h: 1.85, fontSize: 14, paraSpaceAfter: 6 });
    s.addChart(pres.charts.BAR, [{ name: "Giá thấp nhất", labels: ["USDC · 3/2023 (SVB)", "USDe · 10/2025 (Binance)", "MyUSD · demo của nhóm", "xUSD · 11/2025", "UST · 5/2022 (≈)"], values: [0.87, 0.65, 0.56, 0.26, 0.2] }], {
      x: 6.25, y: 1.6, w: 6.48, h: 5.2, barDir: "bar",
      chartColors: [HEX.accent3], barGapWidthPct: 45,
      showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", dataLabelColor: HEX.dk1, dataLabelFontSize: 13, dataLabelFontBold: true,
      valAxisMinVal: 0, valAxisMaxVal: 1.0, valAxisMajorUnit: 0.25, valAxisLabelFormatCode: "0.00", valAxisLabelColor: HEX.dk2, catAxisLabelColor: HEX.dk2, valAxisLabelFontSize: 12, catAxisLabelFontSize: 13,
      catAxisOrientation: "maxMin", valGridLine: { color: "E2E8F0", size: 0.75 }, catGridLine: { style: "none" },
      showLegend: false, showTitle: true, title: "Giá thấp nhất khi mất peg (USD)", titleFontSize: 14, titleColor: HEX.dk1,
      ...chartText, objectName: "depeg lows bar",
    });
    s.addNotes("Chạy yarn demo:crash 950. Alice bị thanh lý có lãi; Bob còn 95% — không ai muốn thanh lý. Đây đúng là cơ chế Black Thursday của MakerDAO năm 2020.");
  }

  // ---------------------------------------------------------------- 12 DEMO after
  {
    const s = content(S3, "Demo · sau hai cú sụt", "Bob 95% (đỏ), giá lõm hai lần rồi hồi về 1", "DARK");
    chip(s, "DEMO", W - M - 1.1, 0.4, 1.1, C.accent2);
    await addImageFit(s, path.join(ROOT, "evidence/ui-03-dashboard-after-950.png"), M, 1.6, 7.4, 5.25, { alt: "Dashboard sau khi ETH giảm còn 950: Bob 95%", name: "dashboard after" });
    const rx = 8.55;
    const items = [
      [fa.FaCircleXmark, "Bob 95% — nợ xấu", "Nút Liquidate sáng nhưng không ai muốn bấm.", C.accent3],
      [fa.FaCircleCheck, "Alice, Carol đã bị thanh lý", "Còn ETH dư, không còn nợ (N/A).", C.accent1],
      [fa.FaChartLine, "Biểu đồ giá", "Lõm về 0,85 rồi 0,56 — mỗi lần đều hồi về 1.", C.accent2],
    ];
    for (let i = 0; i < items.length; i++) {
      const [Ic, h, d, col] = items[i];
      const y = 1.75 + i * 1.6;
      await iconCircle(s, Ic, rx, y, 0.65, col);
      text(s, h, { x: rx + 0.85, y: y - 0.02, w: 3.4, h: 0.45, fontSize: 17, bold: true, color: C.background1 });
      text(s, d, { x: rx + 0.85, y: y + 0.45, w: 3.4, h: 0.85, fontSize: 15, color: C.accent5 });
    }
    s.addNotes("Biểu đồ giá đã được nhóm sửa để dùng giá ETH tại từng thời điểm; bản gốc của challenge vẽ sai lịch sử khi giá ETH thay đổi.");
  }

  // ---------------------------------------------------------------- 13 oracle attack
  {
    const s = content(S3, "Mở rộng · tấn công oracle · Demo 3", "Oracle dùng giá DEX: một chuỗi giao dịch lãi 19,4 ETH");
    const cols = [
      [fa.FaSkullCrossbones, "Test C · oracle = giá DEX tức thời", "19,4 ETH", "lãi của kẻ tấn công", ["Bán 125 ETH vào pool: giá 2.000 → 1.579", "Thanh lý một cá voi đang an toàn (171%)", "Mua lại ETH, bỏ túi phần chênh"], C.accent3],
      [fa.FaShieldHalved, "Test D · FeedOracle kiểu Chainlink", "0 ETH", "tấn công thất bại", ["Bán 125 ETH: giá DEX vẫn giảm", "Engine định giá theo feed, không theo DEX", "liquidate() bị từ chối: NotLiquidatable"], C.accent1],
    ];
    const cw = 5.95;
    for (let i = 0; i < 2; i++) {
      const [Ic, t, big, sub, list, col] = cols[i];
      const x = M + i * (cw + 0.233), y = 1.65;
      card(s, x, y, cw, 4.15, { fill: col, transparency: 90, line: col, name: `attack ${i ? "D" : "C"}` });
      await iconCircle(s, Ic, x + 0.3, y + 0.3, 0.75, col);
      text(s, t, { x: x + 1.25, y: y + 0.35, w: cw - 1.5, h: 0.65, fontSize: 17, bold: true, color: C.text1, valign: "middle" });
      text(s, big, { x: x + 0.3, y: y + 1.25, w: cw - 0.6, h: 0.95, fontSize: 52, bold: true, color: col, fontFace: THEME.headFontFace });
      text(s, sub, { x: x + 0.3, y: y + 2.2, w: cw - 0.6, h: 0.35, fontSize: 14, color: C.text2 });
      text(s, list.map((l, j) => ({ text: l, options: { bullet: true, breakLine: j < list.length - 1 } })), { x: x + 0.3, y: y + 2.7, w: cw - 0.6, h: 1.55, fontSize: 15, color: C.text1, paraSpaceAfter: 6 });
    }
    text(s, [{ text: "Ngoài đời: ", options: { bold: true, color: C.text1 } }, { text: "nhiều nguồn giá lấy trung vị, trễ 1 giờ (Maker OSM), TWAP, từ chối giá cũ.", options: { color: C.text2 } }], { x: M, y: 6.1, w: W - 2 * M, h: 0.45, fontSize: 15 });
    s.addNotes("Chạy yarn test:ext, đọc khối C và D. Giá tức thời của một pool có thể bị đẩy bằng một giao dịch lớn hoặc flash loan; vì vậy giao thức thật không dùng nó làm oracle.");
  }

  // ---------------------------------------------------------------- 14 Q8
  pres.addSection({ title: S4 });
  {
    const s = content(S4, "Q8 · Đọc smart contract · Demo 5", "Bên trong USDT/USDC: chỉ có quyền admin");
    const hdr = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 } } });
    const code = (t) => ({ text: t, options: { fontFace: "Courier New", fontSize: 14, color: C.accent1, bold: true } });
    const rows = [
      [hdr("Quyền"), hdr("USDT (TetherToken)"), hdr("USDC (FiatTokenV2_2)"), hdr("FiatUSD (nhóm)")],
      ["Phát hành / thu hồi", code("issue / redeem"), code("mint / burn"), "✓"],
      ["Chặn địa chỉ", code("addBlackList"), code("blacklist"), "✓"],
      ["Xóa tiền bị chặn", code("destroyBlackFunds"), "không có", "✓"],
      ["Dừng mọi chuyển khoản", code("pause"), code("pause"), "✓"],
      ["Nâng cấp logic", code("deprecate"), code("proxy upgradeTo"), "—"],
    ];
    s.addTable(rows, {
      x: M, y: 1.65, w: 8.2, colW: [2.15, 2.45, 2.2, 1.4], rowH: 0.62,
      fontSize: 15, color: C.text1, valign: "middle", margin: [0, 0.12, 0, 0.12],
      border: { type: "solid", pt: 0.75, color: "D6E4DE" }, fill: { color: C.background1 }, objectName: "admin powers table",
    });
    const rx = 9.15;
    card(s, rx, 1.65, 3.58, 4.95, { name: "minter key card" });
    await iconCircle(s, fa.FaKey, rx + 0.3, 1.95, 0.75, C.accent4);
    text(s, "Nếu khóa minter bị lộ?", { x: rx + 0.3, y: 2.85, w: 3.0, h: 0.45, fontSize: 18, bold: true, color: C.text1 });
    text(s, "USDC giới hạn mỗi minter bằng minterAllowance; FiatUSD làm giống vậy. Kẻ tấn công chỉ mint được tới mức đó. Issuer gỡ minter, blacklist và xóa tiền giả (test E2).", { x: rx + 0.3, y: 3.35, w: 3.0, h: 1.75, fontSize: 15, color: C.text2 });
    text(s, "Giá 1 USD đến từ lời hứa đổi 1:1 ngoài chuỗi.", { x: rx + 0.3, y: 5.2, w: 3.0, h: 0.95, fontSize: 15, bold: true, color: C.accent4 });
    s.addNotes("Nhóm đọc mã nguồn đã xác minh trên Blockscout và repo stablecoin-evm của Circle. FiatUSD tái hiện các quyền này; test E: nạp, rút, chặn hacker, xóa tiền, dừng toàn bộ chuyển khoản.");
  }

  // ---------------------------------------------------------------- 15 Q9
  {
    const s = content(S4, "Q9 · Cung USDC có giảm không? · Demo 6", "Có — cung USDC trên Ethereum lên xuống liên tục");
    s.addChart(pres.charts.BAR, [
      { name: "Mint (nạp USD)", labels: ["8 giờ gần nhất, 16/12/2026"], values: [403.7] },
      { name: "Burn (rút USD / chuyển chain)", labels: ["8 giờ gần nhất, 16/12/2026"], values: [160.3] },
    ], {
      x: M, y: 1.6, w: 6.9, h: 5.2, barDir: "col", barGrouping: "clustered", barGapWidthPct: 60,
      chartColors: [HEX.accent1, HEX.accent3],
      showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.0", dataLabelColor: HEX.dk1, dataLabelFontSize: 14, dataLabelFontBold: true,
      valAxisMinVal: 0, valAxisMaxVal: 500, valAxisMajorUnit: 100, valAxisLabelColor: HEX.dk2, catAxisLabelColor: HEX.dk2, valAxisLabelFontSize: 12, catAxisLabelFontSize: 13,
      valGridLine: { color: "E2E8F0", size: 0.75 }, catGridLine: { style: "none" },
      showLegend: true, legendPos: "b", legendFontSize: 13, legendColor: HEX.dk2,
      showTitle: true, title: "USDC trên Ethereum: mint và burn (triệu USD)", titleFontSize: 14, titleColor: HEX.dk1,
      ...chartText, objectName: "usdc mint burn",
    });
    const rx = 7.9;
    const stats = [["46,4 tỷ", "USDC totalSupply trên Ethereum", C.accent4], ["80,3 tỷ", "USDT totalSupply trên Ethereum", C.accent1]];
    stats.forEach(([v, l, col], i) => {
      const y = 1.7 + i * 1.45;
      card(s, rx, y, 4.83, 1.25, { name: `supply ${i}` });
      text(s, v, { x: rx + 0.3, y: y + 0.12, w: 4.3, h: 0.65, fontSize: 34, bold: true, color: col, fontFace: THEME.headFontFace });
      text(s, l, { x: rx + 0.3, y: y + 0.78, w: 4.3, h: 0.35, fontSize: 14, color: C.text2 });
    });
    text(s, [
      { text: "Rút USD → issuer burn → cung giảm.", options: { bullet: true, breakLine: true } },
      { text: "Circle CCTP: burn ở chain nguồn, mint ở chain đích.", options: { bullet: true, breakLine: true } },
      { text: "Đọc trực tiếp contract trên mainnet (yarn demo:live).", options: { bullet: true } },
    ], { x: rx, y: 4.75, w: 4.83, h: 1.9, fontSize: 15, color: C.text1, paraSpaceAfter: 8 });
    s.addNotes("Số liệu đọc lúc 16/12/2026: 1.355 lần mint và 736 lần burn trong 8 giờ, ròng +243 triệu. USDT không mint/burn trong 8 giờ đó; 30 ngày qua cung USDT giảm khoảng 3,1 tỷ.");
  }

  // ---------------------------------------------------------------- 16 Q10–Q11
  {
    const s = content(S4, "Q10 · Q11", "Ethereum sập? AI phá chữ ký?");
    const cards = [
      [fa.FaLinkSlash, "Nếu Ethereum sập hoặc tách chain", C.accent4, [
        "USDC/USDT chạy trên nhiều chain; USDC: Ethereum ~43 tỷ, Solana ~6 tỷ, Base ~4 tỷ.",
        "Fiat-backed: công ty phát hành chọn bản thật. The Merge 2022: Circle, Tether chỉ công nhận chain PoS.",
        "DAI: thế chấp nằm trên Ethereum → Emergency Shutdown: đóng băng giá, đổi DAI lấy thế chấp.",
      ]],
      [fa.FaRobot, "Đợt “AI phá chữ ký” 12/2026", C.accent3, [
        "2/12: NSA kêu gọi chuyển sang mật mã hậu lượng tử; BTC 59k → 40,8k USD.",
        "Không ghi nhận chữ ký giả, tiền bị trộm hay USDT/USDC mất peg.",
        "Điểm yếu thật của đồng fiat-backed: khóa admin (owner, minter) của công ty phát hành.",
      ]],
    ];
    const cw = 5.95;
    for (let i = 0; i < 2; i++) {
      const [Ic, t, col, list] = cards[i];
      const x = M + i * (cw + 0.233), y = 1.65;
      card(s, x, y, cw, 3.95, { shadow: true, name: `scenario ${i}` });
      await iconCircle(s, Ic, x + 0.3, y + 0.3, 0.8, col);
      text(s, t, { x: x + 1.3, y: y + 0.3, w: cw - 1.6, h: 0.8, fontSize: 19, bold: true, color: C.text1, valign: "middle" });
      text(s, list.map((l, j) => ({ text: l, options: { bullet: true, breakLine: j < list.length - 1 } })), { x: x + 0.3, y: y + 1.3, w: cw - 0.6, h: 2.5, fontSize: 15, color: C.text2, paraSpaceAfter: 10 });
    }
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M, y: 5.85, w: W - 2 * M, h: 0.85, rectRadius: 0.12, fill: { color: C.text1 }, line: { type: "none" }, objectName: "power banner" });
    await iconCircle(s, fa.FaKey, M + 0.25, 5.96, 0.62, C.accent6, HEX.dk1);
    text(s, [{ text: "Hai câu hỏi, một ý: ", options: { bold: true, color: C.accent6 } }, { text: "ai nắm quyền — công ty phát hành hay code — quyết định rủi ro bạn đang chịu.", options: { color: C.background1 } }], { x: M + 1.1, y: 5.85, w: 10.8, h: 0.85, fontSize: 16, valign: "middle" });
    s.addNotes("Nguồn: tuyên bố của Circle và Tether 9/8/2022; Maker whitepaper; ForkLog 12/12/2026; Axios 2/12/2026.");
  }

  // ---------------------------------------------------------------- 17 Q12–Q13
  pres.addSection({ title: S5 });
  {
    const s = content(S5, "Q12 · Q13", "Ai được phát hành? Còn đồng Euro thì sao?");
    const rows = [
      [fa.FaCode, "Kỹ thuật: ai cũng làm được", "Nhóm deploy MyUSD và FiatUSD trong vài phút.", C.accent1],
      [fa.FaFlagUsa, "Mỹ — GENIUS Act (7/2025)", "Chỉ tổ chức được cấp phép; dự trữ ≥ 1:1, công bố hằng tháng; cấm trả lãi.", C.accent4],
      [fa.FaEuroSign, "EU — MiCA", "Cần giấy phép e-money; Binance ngừng USDT cho người dùng EEA từ 3/2025.", C.accent2],
    ];
    for (let i = 0; i < rows.length; i++) {
      const [Ic, h, d, col] = rows[i];
      const y = 1.75 + i * 1.6;
      await iconCircle(s, Ic, M, y, 0.75, col);
      text(s, h, { x: M + 1.0, y: y - 0.02, w: 5.4, h: 0.42, fontSize: 18, bold: true, color: C.text1 });
      text(s, d, { x: M + 1.0, y: y + 0.42, w: 5.4, h: 0.85, fontSize: 15, color: C.text2 });
    }
    const rx = 7.45;
    card(s, rx, 1.65, 5.28, 5.1, { fill: C.text1, name: "euro card" });
    text(s, "Euro: dễ về kỹ thuật, khó về thị trường", { x: rx + 0.35, y: 1.9, w: 4.6, h: 0.8, fontSize: 18, bold: true, color: C.background1 });
    text(s, "0,8 tỷ EUR", { x: rx + 0.35, y: 2.8, w: 4.6, h: 0.85, fontSize: 44, bold: true, color: C.accent6, fontFace: THEME.headFontFace });
    text(s, "toàn bộ stablecoin Euro — so với 278 tỷ USD stablecoin USD", { x: rx + 0.35, y: 3.65, w: 4.6, h: 0.7, fontSize: 14, color: C.accent5 });
    text(s, [
      { text: "EURC (Circle) ~484 triệu", options: { bullet: true, breakLine: true } },
      { text: "EURCV (SG-Forge) ~169 triệu", options: { bullet: true, breakLine: true } },
      { text: "MyUSD → “MyEUR”: chỉ đổi oracle ETH/USD thành ETH/EUR", options: { bullet: true } },
    ], { x: rx + 0.35, y: 4.5, w: 4.6, h: 2.0, fontSize: 15, color: C.background1, paraSpaceAfter: 8 });
    s.addNotes("Euro vẫn là một đồng tiền do ECB quản lý; làm stablecoin Euro về kỹ thuật giống hệt USD. Rào cản là giấy phép MiCA và nhu cầu: thị trường crypto định giá bằng USD.");
  }

  // ---------------------------------------------------------------- 18 Q14
  {
    const s = content(S5, "Q14 · Mua ở đâu cho rẻ", "Cá nhân ở VN: mua P2P, rút qua mạng phí thấp");
    const ways = [
      [fa.FaPeopleArrows, "P2P trên sàn", "Chuyển VND cho người bán. Chênh lệch −0,3% (16/12) đến +2,25% (5/12, lúc hoảng loạn).", C.accent1],
      [fa.FaArrowRightArrowLeft, "CEX / DEX", "Đổi từ crypto khác. Mất phí giao dịch và trượt giá.", C.accent4],
      [fa.FaBuilding, "Mint trực tiếp", "Chỉ dành cho tổ chức: Tether tối thiểu 100.000 USD, phí 0,1%.", C.accent5],
    ];
    for (let i = 0; i < ways.length; i++) {
      const [Ic, h, d, col] = ways[i];
      const y = 1.75 + i * 1.6;
      await iconCircle(s, Ic, M, y, 0.75, col);
      text(s, h, { x: M + 1.0, y: y - 0.02, w: 5.0, h: 0.42, fontSize: 18, bold: true, color: C.text1 });
      text(s, d, { x: M + 1.0, y: y + 0.42, w: 5.0, h: 0.85, fontSize: 15, color: C.text2 });
    }
    const fee = (t, bad) => ({ text: t, options: { bold: true, color: bad ? C.accent3 : C.accent1, align: "right" } });
    const hdr = (t, r) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: r ? "right" : "left" } });
    s.addTable([
      [hdr("Mạng"), hdr("Phí 1 lần chuyển", true)],
      ["Solana", fee("≈ 0,0004 USD")],
      ["Base", fee("≈ 0,0005 USD")],
      ["Arbitrum", fee("≈ 0,0015 USD")],
      ["TRON (không thuê energy)", fee("≈ 1,97 USD", true)],
    ], {
      x: 7.2, y: 1.75, w: 5.53, colW: [3.13, 2.4], rowH: 0.66, fontSize: 16, color: C.text1, valign: "middle", margin: [0, 0.15, 0, 0.15],
      border: { type: "solid", pt: 0.75, color: "D6E4DE" }, fill: { color: C.background1 }, objectName: "network fee table",
    });
    text(s, "Phí ngày 1/12/2026. Tránh mua lúc thị trường hoảng loạn; không để stablecoin lâu trên sàn.", { x: 7.2, y: 5.3, w: 5.53, h: 0.8, fontSize: 14, color: C.text2 });
    s.addNotes("TRON từng là mạng rẻ cho USDT nhưng nay đắt nhất nếu không thuê energy. Nguồn: coinglee P2P premium index, Cryptsy, trang phí của Tether.");
  }

  // ---------------------------------------------------------------- 19 Q15 timeline
  {
    const s = content(S5, "Q15 · Việt Nam", "VN có VNDC chưa? Có — và đó là một bài học");
    const ev = [
      ["2018", "VNDC ra đời, quảng cáo “bảo chứng 1:1 bằng VND”", C.accent4],
      ["10/2021", "Ví VNDC Wallet đổi tên thành ONUS", C.accent5],
      ["9/2025", "NQ 05/2025: thí điểm; tài sản mã hóa mới không dựa trên tiền pháp định", C.accent2],
      ["1/2026", "Luật Công nghiệp công nghệ số công nhận tài sản số", C.accent1],
      ["3/2026", "Khởi tố nhóm sáng lập; VNDC không được ký quỹ như quảng cáo", C.accent3],
      ["11/2026", "Chưa sàn nào được cấp phép; 5 doanh nghiệp qua vòng sơ bộ", C.accent5],
    ];
    const bw = 1.8, n = ev.length, x0 = M + bw / 2, span = W - 2 * x0, step = span / (n - 1), y0 = 3.15;
    s.addShape(pres.shapes.LINE, { x: x0, y: y0, w: span, h: 0, line: { color: C.accent5, width: 2 } });
    ev.forEach(([d, t, col], i) => {
      const cx = x0 + i * step;
      s.addShape(pres.shapes.OVAL, { x: cx - 0.2, y: y0 - 0.2, w: 0.4, h: 0.4, fill: { color: col }, line: { color: C.background1, width: 3 } });
      const bx = cx - bw / 2;
      text(s, d, { x: bx, y: y0 - 1.05, w: bw, h: 0.5, fontSize: 20, bold: true, color: col, align: "center", fontFace: THEME.headFontFace });
      text(s, t, { x: bx, y: y0 + 0.4, w: bw, h: 1.7, fontSize: 14, color: C.text1, align: "center" });
    });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M, y: 5.6, w: W - 2 * M, h: 0.95, rectRadius: 0.12, fill: { color: C.accent3, transparency: 90 }, line: { color: C.accent3, width: 1 }, objectName: "vndc lesson" });
    await iconCircle(s, fa.FaTriangleExclamation, M + 0.25, 5.75, 0.65, C.accent3);
    text(s, [{ text: "Bài học: ", options: { bold: true, color: C.accent3 } }, { text: "một đồng fiat-backed chỉ tốt bằng lời hứa của công ty phát hành nó.", options: { color: C.text1 } }], { x: M + 1.1, y: 5.6, w: 10.8, h: 0.95, fontSize: 17, valign: "middle" });
    s.addNotes("Nguồn: Bộ Công an, họp báo 03/04/2026; Nghị quyết 05/2025/NQ-CP; CoinReporter 11/2026 (nguồn thứ cấp). VNST là một đồng VND khác, đến 8/2026 gần như không còn giao dịch.");
  }

  // ---------------------------------------------------------------- 20 results
  pres.addSection({ title: S6 });
  {
    const s = content(S6, "Nhóm làm được gì", "Kết quả kỹ thuật, có bằng chứng chạy thật");
    const stats = [
      [fa.FaListCheck, "44/44", "test chấm điểm của challenge", C.accent1],
      [fa.FaFlask, "9", "test mở rộng: crash, nợ xấu, oracle, FiatUSD", C.accent4],
      [fa.FaBug, "2", "lỗi tìm thấy trong lời giải mẫu", C.accent3],
      [fa.FaTerminal, "4", "script demo: seed, crash, status, live", C.accent2],
    ];
    const cw = 2.85, gap = 0.243;
    for (let i = 0; i < 4; i++) {
      const [Ic, v, l, col] = stats[i];
      const x = M + i * (cw + gap), y = 1.7;
      card(s, x, y, cw, 2.75, { shadow: true, name: `result ${i}` });
      await iconCircle(s, Ic, x + 0.3, y + 0.3, 0.7, col);
      text(s, v, { x: x + 0.3, y: y + 1.1, w: cw - 0.6, h: 0.85, fontSize: 44, bold: true, color: col, fontFace: THEME.headFontFace });
      text(s, l, { x: x + 0.3, y: y + 1.95, w: cw - 0.6, h: 0.7, fontSize: 14, color: C.text2 });
    }
    text(s, [
      { text: "isLiquidatable tràn số với người không có nợ: ", options: { bold: true, color: C.text1 } },
      { text: "bot quét mọi địa chỉ sẽ dừng ở người đầu tiên đã trả hết nợ (test F).", options: { color: C.text2, breakLine: true } },
      { text: "Lãi không nhập gốc nếu không chốt lãi trước mint/trả nợ/thanh lý: ", options: { bold: true, color: C.text1 } },
      { text: "120 thay vì 121 sau 2 năm (test G).", options: { color: C.text2 } },
    ], { x: M, y: 4.75, w: 7.6, h: 1.9, fontSize: 15, paraSpaceAfter: 10 });
    card(s, 8.55, 4.75, 4.18, 1.85, { fill: C.text1, name: "repo card" });
    await iconCircle(s, fa.FaGithub, 8.8, 5.0, 0.6, C.background1, HEX.dk1);
    text(s, "Mã nguồn, báo cáo, log", { x: 9.6, y: 5.0, w: 2.95, h: 0.6, fontSize: 15, bold: true, color: C.background1, valign: "middle" });
    text(s, "github.com/bojackduy/\nstablecoin-lab03", { x: 8.8, y: 5.7, w: 3.75, h: 0.75, fontSize: 14, color: C.accent6, fontFace: "Courier New", hyperlink: { url: REPO_URL } });
    s.addNotes("Mỗi lỗi đều có test thất bại trước khi sửa và đạt sau khi sửa. Nhánh challenge-only chỉ sửa MyUSDEngine.sol, đúng yêu cầu của Speedrun.");
  }

  // ---------------------------------------------------------------- 21 conclusion
  {
    const s = pres.addSlide({ masterName: "DARK", sectionTitle: S6 });
    s.addText("KẾT LUẬN", { placeholder: "kicker" });
    s.addText("Ba bài học về stablecoin", { placeholder: "title" });
    const lessons = [
      [fa.FaHandshake, "Stablecoin là một lời hứa", "Câu hỏi đúng: ai giữ lời hứa? Công ty và ngân hàng (USDT, USDC, VNDC) hay code và oracle (DAI, MyUSD)?", C.accent6],
      [fa.FaArrowsRotate, "Peg là quá trình chủ động", "Lãi suất, arbitrage và thanh lý liên tục kéo giá về 1 USD. Oracle sai hoặc giá rơi quá nhanh → nợ xấu.", C.accent2],
      [fa.FaScaleBalanced, "Luôn có đánh đổi", "Fiat-backed: rẻ vốn nhưng tập trung, có thể bị đóng băng. Crypto-backed: phi tập trung nhưng tốn 150% vốn.", C.accent4],
    ];
    const cw = 3.85, gap = 0.29;
    for (let i = 0; i < 3; i++) {
      const [Ic, t, d, col] = lessons[i];
      const x = M + i * (cw + gap), y = 1.85;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: cw, h: 4.6, rectRadius: 0.12, fill: { color: C.background1, transparency: 93 }, line: { type: "none" }, objectName: `lesson ${i + 1}` });
      await iconCircle(s, Ic, x + 0.3, y + 0.35, 0.85, col, HEX.dk1);
      text(s, String(i + 1), { x: x + cw - 1.0, y: y + 0.3, w: 0.7, h: 0.8, fontSize: 40, bold: true, color: col, align: "right", fontFace: THEME.headFontFace });
      text(s, t, { x: x + 0.3, y: y + 1.5, w: cw - 0.6, h: 0.85, fontSize: 21, bold: true, color: C.background1, fontFace: THEME.headFontFace });
      text(s, d, { x: x + 0.3, y: y + 2.4, w: cw - 0.6, h: 2.0, fontSize: 15, color: C.accent5 });
    }
    s.addNotes("Tóm lại ba ý. Sau đó mời thầy và các bạn đặt câu hỏi; bảng câu hỏi phản biện đã chuẩn bị nằm trong Seminar-QA.");
  }

  // ---------------------------------------------------------------- 22 thanks
  {
    const s = pres.addSlide({ masterName: "TITLE", sectionTitle: S6 });
    s.addText("Cảm ơn thầy\nvà các bạn", { placeholder: "title" });
    s.addText("Hỏi đáp", { placeholder: "body" });
    const qr = await QRCode.toBuffer(REPO_URL, { margin: 1, width: 600, color: { dark: "#0B1724", light: "#FFFFFF" } });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.05, y: 1.75, w: 3.2, h: 3.65, rectRadius: 0.15, fill: { color: C.background1 }, line: { type: "none" }, objectName: "qr card" });
    s.addImage({ data: "image/png;base64," + qr.toString("base64"), x: 9.3, y: 1.95, w: 2.7, h: 2.7, altText: `QR code: ${REPO_URL}`, objectName: "repo qr" });
    text(s, "Quét để xem mã nguồn", { x: 9.05, y: 4.8, w: 3.2, h: 0.4, fontSize: 13, bold: true, color: C.text1, align: "center" });
    text(s, "github.com/bojackduy/stablecoin-lab03", { x: M + 0.1, y: 5.85, w: 7, h: 0.4, fontSize: 15, color: C.accent6, fontFace: "Courier New", hyperlink: { url: REPO_URL } });
    s.addNotes("Câu hỏi hay gặp: vì sao lãi vay ≥ lãi tiết kiệm; debt shares là gì; người bị thanh lý có mất hết không; nếu tất cả cùng trả nợ thì sao; vì sao không dùng giá DEX làm oracle.");
  }

  // ---------------------------------------------------------------- backup Q&A
  const S7 = "Dự phòng · hỏi đáp";
  pres.addSection({ title: S7 });
  const qa = [
    [
      ["Vì sao lãi vay phải ≥ lãi tiết kiệm?", "Mọi MyUSD do người vay tạo ra và chịu lãi vay; lãi trả người gửi lấy từ đó. Ngược lại thì hệ thống vỡ nợ."],
      ["Debt shares là gì?", "Mỗi người giữ cổ phần nợ; hệ thống chỉ tăng một tỷ giá chung, chi phí O(1) thay vì lặp qua mọi người vay."],
      ["Người bị thanh lý có mất hết không?", "Không. Họ giữ MyUSD đã mint và ETH dư sau khi trả nợ + 10%. Demo: Carol còn 1,91 ETH."],
      ["Oracle trễ 1 giờ, ETH rơi trong giờ đó thì sao?", "Vault vẫn định giá theo giá cũ; vùng đệm 145–150% phải đủ chịu 1 giờ biến động."],
      ["Ai quyết định lãi suất ngoài đời?", "Sky/Maker: bỏ phiếu quản trị. Liquity v2: người vay tự đặt. RAI: bộ điều khiển PI. Lab: ai cũng gọi được."],
      ["Flash loan liên quan gì tới tấn công oracle?", "Vay không thế chấp trong một giao dịch: kẻ tấn công không cần sẵn 300 ETH như test C."],
    ],
    [
      ["Nếu giá ETH tăng mạnh thì sao?", "Người dùng mint thêm để đòn bẩy, bán MyUSD → giá dưới 1 USD → phải tăng lãi vay (yarn simulate)."],
      ["Blacklist có trái tinh thần phi tập trung?", "Đánh đổi pháp lý: Circle đóng băng USDC của Tornado Cash sau lệnh OFAC (8/2022)."],
      ["Làm sao biết USDT đủ dự trữ?", "Attestation hằng quý (BDO), không phải kiểm toán đầy đủ. Chuỗi không thấy tiền trong ngân hàng."],
      ["DAI dùng USDC qua PSM còn phi tập trung?", "Chỉ một phần: peg chắc hơn nhưng DAI rơi theo USDC tháng 3/2023."],
      ["Stablecoin khác CBDC thế nào?", "CBDC do ngân hàng trung ương phát hành; stablecoin do công ty tư nhân hoặc giao thức."],
      ["Nhóm có deploy lên mạng thật không?", "Chưa: demo chạy trên chain local để tái hiện được; yarn demo:live chỉ đọc mainnet."],
    ],
  ];
  for (let k = 0; k < qa.length; k++) {
    const s = content(S7, `Dự phòng · câu hỏi phản biện ${k + 1}/2`, `Câu hỏi có thể gặp (${k + 1}/2)`);
    const hdr = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 } } });
    const rows = [[hdr("Câu hỏi"), hdr("Trả lời ngắn")], ...qa[k].map(([q, a]) => [{ text: q, options: { bold: true, color: C.text1 } }, { text: a, options: { color: C.text2 } }])];
    s.addTable(rows, {
      x: M, y: 1.65, w: W - 2 * M, colW: [4.1, W - 2 * M - 4.1], rowH: [0.5, 0.78, 0.78, 0.78, 0.78, 0.78, 0.78],
      fontSize: 15, valign: "middle", margin: [0, 0.15, 0, 0.15],
      border: { type: "solid", pt: 0.75, color: "D6E4DE" }, fill: { color: C.background1 }, objectName: `backup qa ${k + 1}`,
    });
    s.addNotes("Slide dự phòng: chỉ mở khi thầy hoặc các bạn hỏi. Chi tiết và nguồn nằm trong Seminar-QA.md.");
  }

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
}

build().catch((e) => {
  console.error(e);
  process.exit(1);
});
