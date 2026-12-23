/* video.js — xưởng video infographic cho một câu (ADMIN).
   Chữ, công thức, khung do web dựng (luôn đúng, nét); Gemini chỉ vẽ TRANH minh hoạ hoặc làm tranh chuyển động.
   Web ghép tranh vào khung rồi xuất PNG / video 1080×1920. Hai prompt vở ô ly cũ nằm ở nút "Prompt vở ô ly". */
(() => {
  let A;
  const css = () => {
    if (document.getElementById("vdCss")) return;
    const st = document.createElement("style"); st.id = "vdCss"; st.textContent = `
.vdWrap{position:fixed;inset:0;z-index:300;background:rgba(15,23,42,.6);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px}
.vdBox{background:#fff;border-radius:14px;width:min(900px,100%);padding:14px 16px 18px;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.vdTop{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.vdTop h3{margin:0;flex:1;font-size:18px;color:#13325b}
.vdCtl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
.vdCtl select{padding:6px 8px;border-radius:8px;border:1px solid #cbd5e1}`;
    document.head.append(st);
  };
  const P_VIDEO = "# PROMPT V108 – VỞ Ô LY | V110 VỞ VIẾT TAY ĐỘNG\nInfographic 2D dọc như vở giáo viên ghi bài. Giấy trắng ô ly xanh nhạt, lề đỏ trái, viền gỗ mỏng; bút, thước, tẩy ngoài mép. Nền cố định, ô ly mờ, chữ viết tay ngay ngắn thẳng hàng. ĐỀ BÀI xanh dương, HÌNH VẼ cam, BÀI GIẢI xanh lá, GHI NHỚ nền vàng kem/xanh nhạt. Hình vẽ từng nét như bút, thước, compa; đường gióng và vectơ xuất hiện đúng thời điểm. Công thức LaTeX rõ nét, dấu bằng thẳng hàng, phân số và đơn vị đúng. Không slideshow cứng nhắc, không zoom giật.\n## V110 – VỞ VIẾT TAY ĐỘNG: QUY TẮC CHUNG\nXuất MP4 dọc 9:16, 1080×1920, 30 fps, H.264/AAC, một câu một clip. Tối ưu YouTube Shorts, TikTok, Facebook Reels. Vùng an toàn tham khảo trái 100 px, phải 200 px, trên 180 px, dưới 350 px; điều chỉnh theo giao diện thực tế. Mọi nội dung quan trọng, hình và thương hiệu nằm trong vùng an toàn. Chữ 44–52 px trở lên, công thức từ 48 px; chia trang nếu dài, không ép chữ nhỏ. Thời lượng ưu tiên đủ giải, không bắt buộc dưới 60 giây; câu dễ khoảng 60–90 giây, câu khó dài hơn. Không cần ảnh chân dung, không bắt buộc hiệu ứng che ống kính.\n\n## CHỮ VIẾT TAY GIÁO VIÊN\nChữ viết tay tiếng Việt đẹp, ngay ngắn, rõ dấu. Ưu tiên Patrick Hand, Kalam hoặc font tương đương sau khi kiểm tra đủ glyph tiếng Việt; nếu thiếu dấu dùng font hỗ trợ tiếng Việt. Dựng chữ bằng lớp văn bản thực, công thức bằng LaTeX/SVG chính xác; không dùng AI tạo ảnh tự vẽ chữ. Nét viết xuất hiện từ trái sang phải theo cụm chữ hoặc dòng công thức, đồng bộ lời giảng, giữ nguyên khi viết xong. Dấu bằng thẳng hàng; phân số, căn, số mũ, vectơ, đơn vị, dấu phẩy thập phân đúng chuẩn. Đầu bút tùy chọn, không che chữ. Không hiện kết quả trước phép tính.\n\n## BỐN VÙNG RIÊNG\nA. ĐỀ BÀI: nhãn xanh dương đậm, nền xanh rất nhạt hoặc gạch chân; chữ mực tối. Môn học • lớp • chủ đề • số câu. Hiện nguyên văn đề, đủ A/B/C/D hoặc a/b/c/d, yêu cầu TLN/tự luận, bảng, hình gốc/TikZ ngay khi đọc đề. Không hiện đáp án hoặc gợi ý sớm.\nB. HÌNH VẼ: nhãn cam, vùng đủ lớn, không chồng lên chữ. Hình gốc hiện trước lúc học sinh tự làm; sau khoảng dừng vẽ lại từng nét hoặc chú thích trực tiếp, tô nổi dữ kiện cần xét. Dùng SVG/vector/TikZ chính xác: trục, đơn vị, mốc, đường gióng, điểm, phương chiều vectơ, tỉ lệ tương đối. Kẻ đường thẳng như thước, đường tròn như compa; vẽ trục rồi mốc, đường biểu diễn, đường gióng. Đồ thị li độ/độ dịch chuyển xanh dương, vận tốc đỏ, gia tốc tím. Hình học, bảng biến thiên, mô hình khoa học đúng bản chất. Không bịa điểm hoặc dữ kiện; nếu thiếu hình gốc chỉ dựng phần xác định được và ghi “Sơ đồ minh họa từ dữ kiện”; thiếu hình thiết yếu thì yêu cầu bổ sung. Bài không cần hình có thể dùng bảng/sơ đồ dữ kiện hữu ích hoặc bỏ vùng hình.\nC. BÀI GIẢI: nhãn xanh lá, chữ xanh đậm/đen; công thức trọng tâm gạch chân hoặc khung xanh dương, bẫy và lưu ý mực đỏ, đáp án khoanh xanh lá. Dữ kiện → đổi đơn vị nếu cần → công thức và điều kiện → biến đổi → thay số → kết quả có đơn vị → kết luận. Viết từng dòng theo lời giảng. Không trộn đề với giải, không che hình.\nD. GHI NHỚ: nhãn riêng, nền vàng kem/xanh lá nhạt; công thức, điều kiện, lỗi dễ sai, cách tính nhanh có căn cứ và đáp án. Không thay lời giải. Chia trang theo từng phần nếu nội dung dài, giữ số câu nhất quán.\n\n## ĐỌC CHẬM RÃI – TỐC ĐỘ ƯU TIÊN\nGiọng nam tiếng Việt trưởng thành khoảng 43 tuổi, ấm áp, điềm đạm như giáo viên giảng trực tiếp; phát âm rõ dấu, số, đơn vị và công thức. Nhịp đọc tham khảo 100–120 từ/phút đối với văn xuôi, chậm hơn khi đọc công thức, số liệu, đoạn khó; không ép cứng tốc độ. Không tăng tốc âm thanh, không nuốt chữ, không nói dồn, không đọc nhanh để vừa thời lượng. Ngắt tự nhiên 0,5–1 giây giữa câu, 1–2 giây sau dữ kiện quan trọng/công thức/phép tính mới; dành thêm thời gian cho hình vẽ và kết quả để học sinh theo kịp. Viết xong từng dòng rồi giữ đủ lâu để đọc. Không chuyển cảnh khi chưa đọc và giải thích xong. Nhạc nền nhẹ, không lấn giọng. Không tự nhận giọng tổng hợp là giọng thật. Nếu thời lượng không đủ, kéo dài video thay vì tăng tốc đọc.\n\n## DỪNG 3 GIÂY SAU KHI ĐỌC ĐỀ\nSau khi đọc xong toàn bộ đề, giữ đề + hình gốc + phương án tĩnh ít nhất 3 giây, không zoom/cuộn/chuyển cảnh, không đọc lời giải, không lộ công thức hoặc đáp án. Hiện “Em hãy tự làm bài trước khi xem lời giải!” và “Có thể nhấn dừng video để suy nghĩ thêm.” Đếm ngược nhỏ 3 → 2 → 1, mỗi số 1 giây, không che đề. MP4 vẫn phát bình thường; người xem dùng nút tạm dừng của nền tảng, không giả nút tương tác. Đề dài chia trang đọc rõ, giữ đủ dữ kiện và hình để học sinh chủ động dừng, không thu nhỏ chữ.\n\n## TRÌNH TỰ PHÂN CẢNH\n1. ĐỌC ĐỀ: vào thẳng đề, hiện nguyên văn và hình gốc, đọc rõ ràng, đủ nội dung.\n2. TỰ SUY NGHĨ: giữ tĩnh ít nhất 3 giây sau khi đọc xong, đếm ngược.\n3. VẼ HÌNH / PHÂN TÍCH: vẽ từng nét, làm nổi dữ kiện, đọc chậm từng mốc; nếu không cần hình, phân tích dữ kiện.\n4. BÀI GIẢI: viết và giải thích từng bước, ngắt nghỉ phù hợp, chốt sau kiểm chứng.\n5. GHI NHỚ / ĐÁP ÁN: khoanh hoặc ghi kết quả, nêu phương pháp và lỗi dễ sai.\n6. TỔNG HỢP: đề, hình, lời giải đầy đủ giữ tĩnh ít nhất 3 giây, Đúng/Sai ít nhất 5 giây; chia trang nếu dài để học sinh dừng/chụp màn hình.\n7. OUTRO riêng sau tổng hợp. Không tính thời gian đọc đề, đếm ngược, Outro vào thời lượng giải. Không hy sinh độ rõ hoặc tốc độ đọc vì giới hạn clip.\n\n## QUY ĐỊNH TỪNG LOẠI CÂU\nTN đủ A/B/C/D, chỉ khoanh xanh phương án đúng sau giải. Đúng/Sai: từng ý a–d nguyên văn, ít nhất 5 giây phân tích thực chất mỗi ý (không tính đọc đề), kết luận sau kiểm chứng, đúng xanh/sai đỏ, chỉ rõ sai ở đâu; bảng tổng kết ít nhất 5 giây. TLN: có đơn vị trong phép tính, giải thích làm tròn, ô ĐÁP ÁN GHI PHIẾU đúng định dạng. Tự luận đủ từng yêu cầu và lập luận.\nCasio chỉ khi cần: ClassWiz cố định, LCD lớp chữ riêng, từng phím cập nhật đúng ký tự, chỉ hiện kết quả sau dấu bằng, giữ ít nhất 3 giây; không bịa thao tác, không che công thức. Bài đơn giản tính trực tiếp trên vở.\n\n## OUTRO THƯƠNG HIỆU BẮT BUỘC\nCảnh riêng sau tổng hợp, khoảng 6–9 giây hoặc lâu hơn để đọc chậm rõ, giữ nền vở, nét viết tay hiện từng dòng, hình sách/bút nhẹ. Không nhấp nháy, không che lời giải. Hiện chính xác:\nLỚP HỌC THẦY MINH\nTOÁN – VẬT LÍ THPT\nHiểu bản chất – Vững phương pháp\nZalo: 0946111107\n#LophocThayMinh\nTên lớp và Zalo lớn nhất, giữ số điện thoại tĩnh ít nhất 3 giây trong vùng an toàn. Giọng nam đọc chậm rõ “Lớp học Thầy Minh. Liên hệ Zalo: không chín bốn sáu, một một một, một không bảy.” Nhạc kết nhẹ, chuyển tối tự nhiên. Không bịa lịch học, học phí hoặc cam kết điểm. Chân trang cảnh học tập: #LophocThayMinh • Zalo: 0946111107. Nếu dùng ảnh chân dung, chỉ dùng ảnh tham chiếu đã cung cấp, không đổi nhận diện.\n\n## KIỂM TRA\nGiữ nguyên đề, ID, thứ tự, dữ kiện, hình gốc/TikZ, bảng, phương án. Kiểm tra phép tính độc lập; nguồn mâu thuẫn phải báo rõ, không sửa âm thầm. Kiểm tra đủ dấu tiếng Việt, công thức, đồ thị, phân vùng, khoảng dừng 3 giây, không lộ đáp án, chữ không chồng/tràn, vùng an toàn, tốc độ đọc chậm và đồng bộ, tổng hợp và Outro đúng Zalo. Nếu không hỗ trợ xuất MP4, nêu giới hạn và cung cấp timeline, lời thoại, hình vector, phương án dựng khả thi; không báo đã xuất khi chưa có.";
  const P_IG = "# PROMPT V108 – VỞ Ô LY | V110 VỞ VIẾT TAY ĐỘNG\nInfographic 2D dọc như vở giáo viên ghi bài. Giấy trắng ô ly xanh nhạt, lề đỏ trái, viền gỗ mỏng; bút, thước, tẩy ngoài mép. Nền cố định, ô ly mờ, chữ viết tay ngay ngắn thẳng hàng. ĐỀ BÀI xanh dương, HÌNH VẼ cam, BÀI GIẢI xanh lá, GHI NHỚ nền vàng kem/xanh nhạt. Hình vẽ từng nét như bút, thước, compa; đường gióng và vectơ xuất hiện đúng thời điểm. Công thức LaTeX rõ nét, dấu bằng thẳng hàng, phân số và đơn vị đúng. Không slideshow cứng nhắc, không zoom giật.\n\nXuất 1 ảnh PNG dọc 1080×1920 (hoặc dài hơn nếu cần), đủ 4 vùng ĐỀ BÀI · HÌNH VẼ · BÀI GIẢI · GHI NHỚ, chân trang #LophocThayMinh • Zalo: 0946111107. Giữ nguyên đề, phương án, dữ kiện; kiểm tra lại phép tính, báo rõ nếu nguồn mâu thuẫn, không sửa âm thầm.";
  const TYPE_NAME = { TN: "Trắc nghiệm nhiều lựa chọn", DS: "Trắc nghiệm đúng/sai", TLN: "Trả lời ngắn", TL: "Tự luận" };
  const plainTex = t => String(t || "").replace(/\\True\s*/g, "").replace(/\n{3,}/g, "\n\n").trim();
  // ---- kịch bản hoạt cảnh / bố cục infographic dựng sẵn từ dữ liệu của chính câu này ----
  const hasFig = () => /tikzpicture|includegraphics|\\begin\{tabular\}/.test(A.src || "");
  const solSteps = q => plainTex(q.solution).split(/\n+/).map(s => s.trim()).filter(Boolean);
  function scenePlan(q, ans, L) {
    const steps = solSteps(q), n = 0, fig = hasFig(), ds = q.type === "DS", out = [];
    out.push("KỊCH BẢN HOẠT CẢNH CỦA CÂU NÀY (bám đúng dữ liệu bên dưới, không thêm dữ kiện):");
    out.push("Cảnh 1 · ĐỌC ĐỀ: hiện và đọc nguyên văn đề" + ((q.options || []).length ? " cùng các phương án " + L.slice(0, q.options.length).split("").join("/") : "") + (fig ? ", kèm hình/bảng gốc (dựng lại từ LaTeX/TikZ bên dưới)" : "") + ".");
    out.push("Cảnh 2 · TỰ SUY NGHĨ: giữ tĩnh 3 giây, đếm ngược 3-2-1, chưa lộ đáp án.");
    out.push("Cảnh 3 · " + (fig ? "VẼ HÌNH TỪNG NÉT: vẽ lại hình, ghi nhãn, đường gióng/vectơ; làm nổi các dữ kiện của đề." : "PHÂN TÍCH DỮ KIỆN: gạch chân/tô màu từng dữ kiện và yêu cầu của đề."));
    if (ds) (q.options || []).forEach((o, k) => out.push(`Cảnh ${4 + k} · XÉT Ý ${L[k]}): đọc nguyên văn ý ${L[k]}, phân tích ≥5 giây, kết luận ${o.ok ? "ĐÚNG (xanh)" : "SAI (đỏ, chỉ rõ sai ở đâu)"}.`));
    else if (steps.length) steps.slice(0, 14).forEach((s, k) => out.push(`Cảnh ${4 + k} · BÀI GIẢI bước ${k + 1}: viết tay và giải thích: ${s.length > 220 ? s.slice(0, 220) + "…" : s}`));
    else out.push("Cảnh 4 · BÀI GIẢI: tự giải chi tiết từng bước, kiểm tra lại phép tính.");
    const base = 4 + (ds ? (q.options || []).length : Math.max(1, Math.min(steps.length, 14)));
    out.push(`Cảnh ${base} · GHI NHỚ / ĐÁP ÁN: ${ans ? "khoanh đáp án " + ans + "; " : ""}nêu phương pháp và lỗi dễ sai.`);
    out.push(`Cảnh ${base + 1} · TỔNG HỢP: đề + hình + lời giải đầy đủ, giữ tĩnh ≥3 giây${ds ? " (bảng Đúng/Sai ≥5 giây)" : ""}.`);
    out.push(`Cảnh ${base + 2} · OUTRO Lớp học Thầy Minh (Zalo 0946111107) theo quy định ở trên.`);
    return out.join("\n");
  }
  function igPlan(q, ans) {
    const steps = solSteps(q);
    return ["BỐ CỤC INFOGRAPHIC CỦA CÂU NÀY (bám đúng dữ liệu bên dưới):",
      "1. ĐỀ BÀI (xanh dương): nguyên văn đề" + ((q.options || []).length ? " và đủ phương án" : "") + ".",
      "2. HÌNH VẼ (cam): " + (hasFig() ? "vẽ lại hình/bảng gốc, ghi nhãn, đường gióng, vectơ." : "sơ đồ minh hoạ dữ kiện chính (nếu cần)."),
      "3. BÀI GIẢI (xanh lá): " + (steps.length ? steps.length + " bước, mỗi bước một dòng, công thức rõ nét." : "tự giải từng bước, kiểm tra phép tính."),
      "4. GHI NHỚ (vàng kem): " + (ans ? "đáp án " + ans + ", " : "") + "phương pháp và lỗi dễ sai."].join("\n");
  }
  function buildPrompt(kind) {
    const q = A.q, i = A.info || {}, L = q.type === "TN" ? "ABCDEF" : "abcdef";
    const opts = (q.options || []).map((o, k) => `${L[k]}) ${plainTex(o.text)}`).join("\n");
    let ans = "";
    if (q.type === "TN") ans = L[(q.options || []).findIndex(o => o.ok)] || "";
    else if (q.type === "DS") ans = (q.options || []).map((o, k) => `${L[k]}) ${o.ok ? "Đúng" : "Sai"}`).join("; ");
    else if (q.answer) ans = plainTex(q.answer);
    const topic = [i.subject, i.grade ? "Lớp " + String(i.grade).replace(/^Lớp\s*/, "") : "", i.lesson].filter(Boolean).join(" · ");
    const data = ["DỮ LIỆU CÂU HỎI:", `CÂU ${A.no || 1} · ${TYPE_NAME[q.type] || q.type}${q.level ? " · Mức: " + q.level : ""}`,
      i.path ? "Tệp nguồn: " + i.path : "", "Đề bài:", plainTex(q.stem), opts, ans ? "Đáp án nguồn: " + ans : "",
      q.solution ? "Lời giải nguồn:\n" + plainTex(q.solution) : "", "", "LaTeX gốc (bao gồm TikZ nếu có):", A.src || ""].filter(x => x !== "").join("\n");
    const mode = kind === "ig" ? "CHẾ ĐỘ XUẤT: 1 câu · 1 ảnh infographic dọc." : "CHẾ ĐỘ XUẤT: 1 câu · 1 clip dọc riêng, giải theo thứ tự nguồn.";
    return mode + "\nCHỦ ĐỀ: " + topic + "\n\n" + (kind === "ig" ? igPlan(q, ans) : scenePlan(q, ans, L)) + "\n\n" + (kind === "ig" ? P_IG : P_VIDEO) + "\n\n" + data;
  }
  // ================= XƯỞNG VIDEO INFOGRAPHIC =================
  let SW = 540, SH = 960; const setFmt = ng => { [SW, SH] = ng ? [960, 540] : [540, 960]; }, isNg = () => SW > SH; // khổ dọc 1080×1920 hoặc ngang 1920×1080
  const PR = 2, GEM = "https://gemini.google.com/app", FLOW = "https://flow.google.com/", GPT = "https://chatgpt.com/";
  const h = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const css2 = () => {
    if (document.getElementById("igCss")) return;
    const st = document.createElement("style"); st.id = "igCss"; st.textContent = `
.igBox .igPrev{display:block;width:min(100%,340px);margin:10px auto;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.25);background:#0a56b8;aspect-ratio:9/16}
.igAuto{display:grid;gap:8px;margin:10px 0}.igAuto .btn{font-size:18px;padding:12px;justify-content:center}.igAuto select,.igVoice{padding:10px 8px;border-radius:8px;border:1px solid #cbd5e1;font:inherit;width:100%}.igFs{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:0 10px}.igFl{display:block;margin:6px 0;font-size:14px;font-weight:600;color:#334155}.igFl input,.igFl select{display:block;width:100%;box-sizing:border-box;margin-top:3px;padding:9px 8px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;font-weight:400;background:#fff}.igOpt{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:0 8px;margin-top:6px}.igOpt .igFl{margin:3px 0;font-size:13px}.igMan{border-top:1px solid #e2e8f0}.igMan summary{cursor:pointer;padding:8px 0;font-weight:600;color:#13325b}
.igBox h4{margin:14px 0 4px;color:#13325b;font-size:16px}.igBox textarea{width:100%;height:230px;font:14px/1.5 ui-monospace,Consolas,monospace;box-sizing:border-box}
.igBox .igMsg{min-height:22px;margin:8px 0;font-weight:600;color:#0b5bd3}.igBox .igMsg.bad{color:#c30d17}
.igHost{position:fixed;left:-3000px;top:0;width:960px;height:960px;pointer-events:none}
.ig{--f:16px;position:relative;width:540px;height:960px;overflow:hidden;box-sizing:border-box;font:600 var(--f)/1.36 "Montserrat","Be Vietnam Pro",Roboto,"Segoe UI",Arial,sans-serif;color:#10233f;text-align:left;background:linear-gradient(#0a56b8,#7fd0f5 13%,#e9f7ff 24%,#f4fbff 55%,#bfe8fb 82%,#3aa4e6)}
.ig *{box-sizing:border-box}.ig p,.ig div.center,.ig div.blk{margin:0}.ig mjx-container{margin:0!important;color:inherit!important}.ig mjx-container[display=true]{display:inline-block!important;margin:0 4px!important}
.igIn{position:absolute;left:10px;right:10px;top:16px;height:846px;display:flex;flex-direction:column;gap:12px}.igIn>*{flex-shrink:0}
.igTop{text-align:center}.igChip{display:inline-block;padding:3px 22px;border-radius:20px;background:#083c8c;border:1.5px solid #7fd4ff;color:#ffe14a;font-size:15px;font-weight:800}
.igTitle{margin:7px 0 6px;padding:7px 14px;border-radius:26px;background:linear-gradient(#2d86f0,#0a419c);border:2px solid #fff;color:#fff;font-weight:900;font-size:23px;line-height:1.2;text-transform:uppercase}
.igSub{display:inline-block;max-width:92%;padding:3px 20px;border-radius:16px;background:#ffe33d;border:1.5px solid #fff;color:#0b2f73;font-size:15.5px;font-weight:800;font-style:italic}
.igRow{display:grid;grid-template-columns:minmax(0,.74fr) minmax(0,1fr);gap:9px}.igRow.two{grid-template-columns:minmax(0,1.18fr) minmax(0,1fr)}.igRow.one{grid-template-columns:minmax(0,1fr)}
.igRow.r1{flex:1 0 auto}.igRow.r1>.igPic{min-height:225px}.igRow.r1.one>.igPic{min-height:170px}.igRow.r1.one{grid-template-rows:auto minmax(170px,1fr)}.igRow.r1.nopic{grid-template-rows:auto;flex:0 0 auto}
.igB{position:relative;background:#fff;border:2.5px solid #1267d2;border-radius:14px;box-shadow:0 0 0 2px rgba(255,255,255,.7),0 4px 9px rgba(4,48,104,.33);padding:20px 10px 9px 12px;margin-top:13px}
.igPic figure{overflow:hidden!important;margin:4px!important}.igPic{padding:0;overflow:hidden;margin-top:0;display:flex;align-items:center;justify-content:center;background:#fff}.igPic img,.igPic svg{max-width:94%!important;max-height:94%!important;height:auto}
.igRow.r1.one>.igPic.simw{min-height:232px}
.ig.cp .igSt{grid-template-columns:28px fit-content(42%) minmax(0,1fr);align-items:center;margin-top:5px}.ig.cp .igN{width:27px;height:27px;font-size:15px;line-height:23px}.ig.cp .igY{grid-column:3;margin-top:0;padding:3px 8px;font-size:1em}.ig.cp .igTx{grid-column:2/4}.ig.cp .igK>div{font-size:16.5px}.ig.cp .igIn{gap:9px}
.ig.sc .igIn{justify-content:flex-start}.ig.sc .igRow.r1{flex:none}.ig.sc .igF{margin-top:auto}.ig.sc .igY{font-size:1em;line-height:1.42;padding:6px 12px}.ig.sc .igY.tx{text-align:left}.ig.sc .igSt+.igSt{margin-top:9px}
.igDf{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,34%);gap:10px;align-items:center}.igDr{display:flex;flex-direction:column;align-items:center;gap:6px}.igDr figure{margin:0;width:100%;text-align:center}.igDr img,.igDr svg{width:auto!important;height:auto!important;max-width:100%!important;max-height:132px!important}
.igPic.ph{background:none;border:0;box-shadow:none}
.igT{position:absolute;top:-15px;left:10px;height:28px;padding:0 13px 0 9px;border-radius:14px;background:linear-gradient(#2f8bf5,#0b48a8);border:1.5px solid #fff;color:#fff;font-weight:800;font-size:15.5px;line-height:24px;white-space:nowrap}
.igB b,.igB strong{color:#d8141c;font-weight:800}.igOp{display:grid;gap:3px 10px;margin-top:4px}.igOp.fr{row-gap:9px}.igOp.c2{grid-template-columns:1fr 1fr}.igOp>div{display:flex;gap:6px;align-items:center}.igOp>div>i{font-style:normal;font-weight:800;color:#0b48c8}
.igLi{display:flex;gap:6px}.igLi>span{color:#0b63d1;font-size:.8em;line-height:1.7}
.igSt{display:grid;grid-template-columns:33px minmax(0,1fr);gap:0 9px;margin-top:5px}.igN{width:31px;height:31px;border-radius:50%;color:#fff;font-weight:800;font-size:18px;line-height:27px;text-align:center;border:2px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,.4);background:#c50f18}.igSt:nth-of-type(odd) .igN{background:#0b48a8}
.igHd{color:#d8141c;font-weight:800;align-self:center}.igY{grid-column:2;margin-top:3px;padding:5px 10px;border-radius:12px;background:linear-gradient(#fff36b,#ffd21c);border:1.5px solid #e0a100;text-align:center;font-size:1.1em}
.igK{display:flex;align-items:center;gap:10px;padding:5px 16px 5px 5px;border-radius:27px;background:linear-gradient(#fff36b,#ffd21c);border:2.5px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.3)}.igK>span{flex:none;padding:7px 15px;border-radius:20px;background:#c30d17;color:#fff;font-size:17px;font-weight:800}.igK>div{flex:1;text-align:center;font-size:20px;font-weight:900;color:#d8141c}
.igF{text-align:center}.igF>span{display:inline-block;padding:5px 19px;border-radius:20px;background:#083678;border:2px solid #ffe14a;color:#fff;font-size:17px;font-weight:800}.igF b{color:#ffe14a}
.igW{position:absolute;left:0;bottom:0;width:100%;height:150px}
.igBox .igPrev.ng{width:min(100%,860px);aspect-ratio:16/9}
.ig.ng{width:960px;height:540px}.ig.ng .igW{height:62px}
.ig.ng .igIn{left:14px;right:14px;top:10px;height:522px;display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,46fr) minmax(0,54fr);gap:8px 14px}.ig.ng .igIn>*{min-width:0;min-height:0}
.ig.ng .igTop{grid-column:1/3;display:flex;align-items:center;gap:12px}.ig.ng .igTop>*{flex:none}.ig.ng .igTitle{flex:1 1 0;min-width:0;margin:0;padding:5px 14px;font-size:21px}.ig.ng .igSub{max-width:34%;font-size:13px;line-height:1.2;padding:4px 14px}
.ig.ng .igRow.r1{grid-column:1;display:flex;flex-direction:column;gap:9px}.ig.ng .igRow.r1>*{flex:none}.ig.ng .igRow.r1>.igPic{flex:1 0 auto;min-height:var(--ph,196px);height:0}.ig.ng .igRow.r1.nopic>.igB{flex:1 0 auto}
.ig.ng .igRt{grid-column:2;display:flex;flex-direction:column;gap:9px}.ig.ng .igRt>*{flex:none}.ig.ng .igRt>.igGr{flex:1 0 auto;display:flex;flex-direction:column;justify-content:space-evenly}.ig.ng .igRt>.r2{display:flex;flex-direction:column;gap:9px}.ig.ng .igRt.al>.r2{display:grid}.ig.ng .igRt:not(.al)>.r2,.ig.ng .igRt:not(.al)>.r2>.igB{flex:1 0 auto}
.ig.ng .igRt .igY{font-size:1em;line-height:1.42}.ig.ng .igY.tx{text-align:left}.ig.ng .igLi+.igLi{margin-top:.35em}
.ig.ng .igF{grid-column:1/3}.ig.ng .igF>span{font-size:15px;padding:3px 18px}`;
    document.head.append(st);
  };
  const topicOf = i => [i.subject, i.grade ? "lớp " + String(i.grade).replace(/^Lớp\s*/i, "") : ""].filter(Boolean).join(" ");
  const clean1 = t => plainTex(t).replace(/\s*\n\s*/g, " ").trim();
  // nội dung nháp lấy thẳng từ nguồn (khi không có khoá Gemini)
  function draftText() {
    const q = A.q, L = q.type === "TN" ? "ABCDEF" : "abcdef", ops = q.options || [];
    const body = String(q.solution || "").replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, "").replace(/\\(begin|end)\{(itemchoice|itemize|enumerate|center|align\*?|aligned)\}(\[[^\]]*\])?/g, "").replace(/\\itemch\b|\\item\b/g, "\n").replace(/\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g, (_, m, n) => "$" + (m || n || "").replace(/\s*\n\s*/g, " ").trim() + "$").replace(/\\\\/g, "\n");
    const st = plainTex(body).split(/\n+/).map(x => x.trim()).filter(Boolean).slice(0, 8);
    let kl = "";
    if (q.type === "TN") { const k = ops.findIndex(o => o.ok); if (k >= 0) kl = "Đáp án " + L[k] + ": " + clean1(ops[k].text); }
    else if (q.type === "DS") kl = ops.map((o, k) => L[k] + ") " + (o.ok ? "Đúng" : "Sai")).join(" · ").replace(/\) /g, ")\u00a0");
    else kl = clean1(q.answer || "");
    const i = A.info || {};
    return `[TIÊU ĐỀ]\n${String(i.lesson || topicOf(i) || "Luyện tập").replace(/^(.{60}\S*).*$/, "$1…")}\n[TÌNH HUỐNG]\nCâu ${A.no || 1}\n[PHÂN TÍCH]\n\n[DỮ KIỆN]\n\n[LỜI GIẢI]\n${st.map(x => x.replace(/\|/g, "\\vert ")).join("\n")}\n[KẾT LUẬN]\n${kl}\n[NHÃN]\n`;
  }
  const SEC = { "TIÊU ĐỀ": "title", "TÌNH HUỐNG": "sub", "PHÂN TÍCH": "pt", "DỮ KIỆN": "dk", "LỜI GIẢI": "lg", "KẾT LUẬN": "kl", "NHÃN": "nh", "LỜI ĐỌC": "ld", "CẢNH ẢNH": "canh", "CHUYỂN ĐỘNG": "dong", "MÔ PHỎNG": "sim" };
  function parseText(t) {
    const o = { title: [], sub: [], pt: [], dk: [], lg: [], kl: [], nh: [], ld: [], canh: [], dong: [], sim: [] }; let k = null;
    for (const raw of String(t).split("\n")) { const m = /^\s*\[([^\]]+)\]\s*$/.exec(raw), s = m && SEC[m[1].trim().toUpperCase()]; if (s) k = s; else if (k && raw.trim()) o[k].push(raw.trim()); }
    return o;
  }
  // công thức AI quên đặt trong $…$ → tự bọc lại (nếu không \\frac{3}{2} sẽ hiện thành "32")
  const noFmt = t => String(t).replace(/\\(?:textbf|textit|emph|underline|textrm|text|bf|it)(?![a-zA-Z])|\\[%&#$ ]/g, ""); // lệnh định dạng chữ không phải công thức
  const wrapMath = t => String(t).split(/(\$[^$]*\$)/).map(g => { if (g[0] === "$" || !/\\[a-zA-Z]|[\^_]/.test(noFmt(g))) return g;
    const w = g.split(/(\s+)/), hit = w.map((x, i) => /\\|[\^_]/.test(x) ? i : -1).filter(i => i >= 0); let a = hit[0]; const b = hit[hit.length - 1]; while (a >= 2 && /^(?:[A-Za-zΔαβγλμωφρθη]|[=<>+\-−·]|\d[\d.,]*)$/.test(w[a - 2])) a -= 2; return w.slice(0, a).join("") + "$" + w.slice(a, b + 1).join("") + "$" + w.slice(b + 1).join(""); }).join("");
  const joinEq = t => t.replace(/(^|[\s:;(])([A-Za-zΔ])\s*=\s*\$(?!\$)/g, "$1$$$2 = ");
  const looseMath = d => ["title", "sub", "pt", "dk", "lg", "kl"].flatMap(k => d[k]).find(x => /\\[a-zA-Z]/.test(noFmt(x.replace(/\$[^$]*\$/g, ""))));
  // trắc nghiệm, đúng/sai: kết luận lấy thẳng từ đáp án nguồn, không nhờ AI chép
  function sureKL() { const q = A.q, ops = q.options || []; if (q.type === "TN") { const k = ops.findIndex(o => o.ok); return k < 0 ? "" : "Chọn " + "ABCDEF"[k] + ": " + clean1(ops[k].text); }
    return q.type === "DS" ? ops.map((o, k) => "abcdef"[k] + ")\u00a0" + (o.ok ? "Đúng" : "Sai")).join(" · ") : ""; }
  // đọc JSON của AI: AI hay viết LaTeX với MỘT dấu \\ (\\int, \\frac, \\,) nên JSON hỏng → nhân đôi các dấu đó trước khi đọc
  function parseAI(out) {
    let t = String(out).replace(/^\s*```(?:json)?\s*|```\s*$/g, "").trim(); const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a >= 0 && b > a) t = t.slice(a, b + 1);
    const fix = t.replace(/\\([\s\S])([a-zA-Z0-9]*)/g, (m, c, rest) => { if (c === "\\" || c === '"' || c === "/") return m;
      if (c === "u" && /^[0-9a-fA-F]{4}/.test(rest)) return m; if (c === "n" && !/^(eq|e|u|abla|otin|exists|ot|mid)$/.test(rest)) return m; if (/[bfrt]/.test(c) && !rest) return m; return "\\\\" + c + rest; });
    for (const v of [fix, t, fix.replace(/,\s*([}\]])/g, "$1")]) { try { return JSON.parse(v); } catch {} } return null;
  }
  // môn đang làm: quyết định bộ mẫu mô phỏng và luật bám đề
  let mon = "ly"; const TOAN = ["tamthuc", "dothi", "tudo"], guide = () => { const L = window.LHMSim.GUIDE.split(" | "), nm = x => (/^(\w+)\{/.exec(x) || [])[1]; return L.filter(x => !nm(x) || nm(x) === "tudo" || (TOAN.includes(nm(x)) ? mon === "toan" || nm(x) === "dothi" : mon === "ly")).join(" | "); };
  const bam = () => mon === "toan" ? `ĐÂY LÀ CÂU TOÁN, mô phỏng phải BÁM SÁT ĐỀ:
- Dùng ĐÚNG hàm số, phương trình, toạ độ, khoảng của đề. Đề có hình TikZ thì đọc hàm trong lệnh plot, toạ độ trong mã hình và dùng đúng hàm đó (ví dụ plot (\\x)^2-\\x+0.5 thì a: 1, b: -1, c: 0.5).
- Hoạt cảnh phải làm rõ đúng điều đề hỏi (dấu, nghiệm, giao điểm, cực trị, diện tích…). Không thay bằng ví dụ khác, trừ khi đề không cho hàm cụ thể, khi đó thêm minhhoa: 1.`
    : `ĐÂY LÀ CÂU VẬT LÍ, mô phỏng phải BÁM SÁT ĐỀ: đúng vật, đúng hiện tượng, đúng chiều chuyển động, đúng số liệu và đơn vị của đề; không thay tình huống khác. Đề hỏi về đồ thị thì dùng dothi đúng dạng của đề.`;
  const simLines = p => p && p.mau ? Object.entries(p).filter(([k, v]) => /^[A-Za-z0-9]+$/.test(k) && v !== "" && v != null && typeof v !== "object").map(([k, v]) => k + ": " + String(v).replace(/\s+/g, " ").trim()).join("\n") : "";
  // AI điền mô phỏng theo gợi ý của giáo viên
  async function aiSim(hint, cur) {
    const out = await window.LHMAdmin.aiRaw([{ text: `Chọn mẫu mô phỏng và điền số liệu cho câu hỏi dưới đây.
Câu hỏi (LaTeX):
${A.src || A.q.stem}
${bam()}
DANH SÁCH MẪU: ${guide()}
Đang chọn: ${cur || "chưa có"}
YÊU CẦU CỦA GIÁO VIÊN (ưu tiên cao nhất, số giáo viên đưa thì dùng đúng số đó): ${hint || "tự chọn mẫu hợp nhất với đề"}
Trả về DUY NHẤT một JSON phẳng {"mau":"...", ...các thông số}. Đổi đúng đơn vị ghi ở mẫu. Không bịa số: thông số đề và giáo viên đều không cho thì bỏ qua. Không mẫu nào hợp thì trả {"mau":""}.` }]);
    let j = parseAI(out); if (!j) throw Error("AI trả lời không đúng định dạng, thử lại.");
    if (j && j.mophong) j = j.mophong; if (!j || !j.mau || !window.LHMSim.FIELDS[j.mau]) throw Error("AI không tìm được mẫu hợp với gợi ý này. Hãy tự chọn mẫu trong danh sách."); return simLines(j);
  }
  // các con số ở lời giải gốc phải có mặt trong lời giải AI viết; trả về những số bị thiếu
  const numsOf = t => new Set((String(t).replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, "").replace(/\{,\}/g, ",").replace(/\\[,;: ]/g, "").match(/\d+(?:[.,]\d+)?/g) || []).map(x => x.replace(",", ".")).filter(x => x.length > 1).map(x => String(+x)));
  function missing(text) { const src = String(A.q.solution || ""); if (src.replace(/\s/g, "").length < 12) return "Câu này chưa có lời giải gốc, lời giải do AI tự viết."; const d = parseText(text), have = numsOf([...d.lg, ...d.kl, ...d.dk].join(" ")), miss = [...numsOf(src)].filter(x => !have.has(x)); return miss.length ? "Lời giải AI viết thiếu số so với lời giải gốc: " + miss.slice(0, 6).map(x => x.replace(".", ",")).join("; ") + "." : ""; }
  // AI chép lại đầu đề: phần lớn từ phải có trong đề đang mở, không thì là nhầm câu
  const words = t => String(t).replace(/\$[^$]*\$|\\[a-zA-Z]+/g, " ").toLowerCase().normalize("NFC").match(/\p{L}{2,}/gu) || [];
  const sameQ = t => { const w = words(t), h = new Set(words(A.q.stem)); return w.length < 5 || h.size < 5 || w.filter(x => h.has(x)).length >= w.length * .5; };
  // số ở mục Dữ kiện mà đề và lời giải gốc đều không có
  const loose = t => t.replace(/(\d)\s*[,.]\s*(?=\d)/g, "$1,") + " " + t.replace(/(\d)[\s\u00a0.,]+(?=\d{3}(?!\d))/g, "$1").replace(/(\d)[\s\u00a0]+(?=\d{3}(?!\d))/g, "$1"); // "0, 4", "2 000", "2.000"
  const alien = text => { const S = plainTex(A.src || A.q.stem + " " + A.q.solution).replace(/\\[,;: ]|\{,\}/g, m => m === "{,}" ? "," : ""), h = numsOf(S + " " + loose(S)); return [...numsOf(parseText(text).dk.join(" ").replace(/(\d)[\s\u00a0](?=\d{3}(?!\d))/g, "$1"))].filter(x => !h.has(x)); };
  async function aiText(full = true, vui = false) {
    const q = A.q, L = q.type === "TN" ? "ABCD" : "abcd";
    const out = await window.LHMAdmin.aiRaw([{ text: `Bạn là giáo viên ${topicOf(A.info || {})} Việt Nam, soạn chữ cho một tấm infographic giải câu hỏi dưới đây.
Câu hỏi (LaTeX):
${A.src || q.stem}
Thứ tự phương án đang hiển thị: ${(q.options || []).map((o, k) => L[k] + ") " + clean1(o.text) + (o.ok ? " [ĐÚNG]" : "")).join("; ") || "không có"}
Trả về DUY NHẤT JSON:
{"trich":"chép lại nguyên văn khoảng 12 từ đầu của đề, bỏ công thức","kiemtra":"ok hoặc mô tả sai sót trong đề/đáp án/lời giải","tieude":"tên bài học hoặc chủ đề, tối đa 40 kí tự","tinhhuong":"tên tình huống của câu, tối đa 45 kí tự","phantich":["đúng 2 ý, mỗi ý tối đa 80 kí tự"],"dukien":["2-4 dòng, mỗi dòng một đại lượng đã cho"],"loigiai":[{"y":"tên bước ngắn","ct":"${full ? "nội dung đầy đủ của bước: lập luận bằng lời kèm công thức trong $...$, tối đa 260 kí tự" : "phép tính của bước, một dòng, trong $...$"}"}],"ketluan":"đáp số có đơn vị; trắc nghiệm ghi cả chữ cái phương án","nhan":["0-5 nhãn rất ngắn đặt lên ảnh minh hoạ, chữ thường không LaTeX, chỉ số liệu có trong đề, ví dụ F = 10 N, α = 30°, d = ?; mỗi nhãn phải có số hoặc dấu ?; không có thì để []"],"mophong":{"mau":"BẮT BUỘC có: tên 1 mẫu trong DANH SÁCH MẪU đúng với hiện tượng của câu; không mẫu nào đúng thì dùng tudo","...":"các thông số của mẫu đó, lấy số có trong đề hoặc lời giải, đổi đúng đơn vị ghi ở mẫu; câu lí thuyết không có số thì chọn số điển hình và thêm minhhoa: 1"},"canh":"nếu câu thuần lí thuyết hoặc toán thuần (hàm số, phương trình, tam thức, mệnh đề, hình vẽ trừu tượng) thì ghi đúng một chữ: khong. Còn lại: tả 1 cảnh THẬT cụ thể minh hoạ đề để tạo ảnh chụp: vật gì, chất liệu gì (suy ra từ số liệu nếu được), ở đâu tại Việt Nam, đang diễn ra gì, bố trí và góc nghiêng đúng đề; 2-3 câu, TUYỆT ĐỐI không tả bảng đen, trang vở, màn hình, đồ thị, trục toạ độ, hình vẽ; không kí hiệu, không công thức, không nêu đáp số","dong":"tả vật/người trong cảnh đó chuyển động thế nào trong 6 giây, đúng chiều và đúng vật lí; 1-2 câu","doc":{"de":"đọc trọn đề và phương án","phantich":"","dukien":"","buoc":["mỗi bước giải một đoạn"],"ketluan":""}}
Quy tắc: công thức LaTeX đặt trong $...$; số thập phân viết {,}; đơn vị trong \\\\mathrm{}. ${full ? `LỜI GIẢI GỐC trong \\\\loigiai là CHUẨN, phải BÁM SÁT:
- Giữ nguyên cách giải, trình tự, kí hiệu, mọi công thức và mọi số liệu của lời giải gốc; mỗi ý, mỗi phép tính gốc phải có mặt trong các bước. KHÔNG đổi sang cách giải khác, không lược phép tính.
- Chỉ được THÊM: vì sao dùng công thức, đổi đơn vị, bước trung gian bị bỏ qua. Nếu lời giải gốc sai thì vẫn trình bày theo gốc và ghi rõ chỗ sai ở "kiemtra".
- Không có lời giải gốc thì tự giải, kết quả phải khớp đáp án.
TRÌNH BÀY ĐỦ Ý để học sinh yếu đọc hiểu, không tóm tắt cụt lủn:
- Câu tính toán: 3-5 bước gồm đại lượng đã cho và đổi đơn vị; công thức cần dùng và vì sao dùng; biến đổi ra đại lượng cần tìm; thay số có đơn vị; kết quả và chọn đáp án.
- Trắc nghiệm lí thuyết: bước 1 nêu kiến thức cần nhớ; sau đó mỗi phương án một bước, "y" là "A) Đúng" hoặc "A) Sai" theo đúng thứ tự phương án đang hiển thị, "ct" giải thích rõ VÌ SAO đúng hoặc sai ở chỗ nào.
- Câu đúng/sai: 4 bước, "y" là "a) Đúng" hoặc "a) Sai", "ct" nêu căn cứ và phép tính.` : `2-4 bước giải. Câu đúng/sai: 4 bước, "y" là "a) Đúng" hoặc "a) Sai", "ct" là lí do ngắn.`} Không thêm dữ kiện, tính lại kết quả, không dùng kí tự | ngoài công thức. Mọi công thức kể cả ở "ketluan" phải nằm trong $...$.
${window.LHMSim ? bam() + "\nDANH SÁCH MẪU MÔ PHỎNG: " + guide() : ""}
"doc" là lời thầy giảng để đọc thành tiếng. ${full ? `Giảng CHẬM, CHÍNH XÁC, ĐỦ Ý, bám đúng nội dung từng bước ở "loigiai": "de" 1-2 câu nêu điều đã cho và điều cần tìm, không đọc các phương án; "phantich" 1 câu nêu hướng giải; "dukien" 1 câu nếu có số liệu hoặc phải đổi đơn vị, không thì để trống; "buoc" có ĐÚNG số phần tử như "loigiai", mỗi phần tử 2-3 câu ngắn (25-45 từ): làm gì, vì sao, công thức và phép tính đọc bằng lời, ra kết quả gì; "ketluan" 1 câu nêu đáp án. Mỗi câu một ý.` : `CỰC GỌN, cả bài không quá 80 từ: "de" một câu tối đa 25 từ, không đọc các phương án; "phantich", "dukien" để trống; "buoc" có ĐÚNG số phần tử như "loigiai", mỗi phần tử một câu tối đa 18 từ; "ketluan" một câu nêu đáp án.`} ${vui ? `GIỌNG VUI, dí dỏm như thầy giáo gần gũi: cả bài thêm 2 đến 3 câu đùa hoặc ví von NGẮN (tối đa 12 từ mỗi câu, được tính thêm ngoài giới hạn từ ở trên), nối tiếp ngay sau ý kiến thức ở "phantich", "buoc" hoặc "ketluan"; đùa phải liên quan đúng hiện tượng hoặc cái bẫy của câu này, ví dụ quên đổi đơn vị thì điểm bay theo. "de" KHÔNG đùa, đọc đúng đề. Câu đùa không được làm sai hay mơ hồ kiến thức, không lộ đáp án sớm, không chê bai học sinh, không đụng ngoại hình, vùng miền, giới tính, không tiếng lóng tục, không viết tiếng cười kiểu "ha ha". ` : ""}Không chào hỏi, không nói câu đệm thừa, không nhắc tới giọng đọc. TUYỆT ĐỐI không LaTeX, không kí hiệu; công thức, số và đơn vị viết bằng chữ như người đọc (ví dụ "ba phần hai ca tê", "mét trên giây"). Không nói đáp án trước "ketluan".` }]);
    const j = parseAI(out); if (!j || !Array.isArray(j.loigiai)) throw Error("AI trả nội dung không đúng định dạng"); if (j.trich && !sameQ(j.trich)) throw Error("AI soạn nhầm đề"); { const dk = (Array.isArray(j.dukien) ? j.dukien : [j.dukien || ""]).join("\n"), al = alien("[DỮ KIỆN]\n" + dk); if (String(q.solution || "").length > 40 && al.length >= 2 && al.length > numsOf(dk).size / 2) throw Error("AI soạn nhầm đề (dữ kiện không khớp)"); }
    // AI đôi khi quên nhân đôi dấu \\ trong JSON: \\frac, \\text, \\vec… biến thành kí tự điều khiển → khôi phục
    const uc = x => String(x).replace(/\f/g, "\\f").replace(/\t(?=[a-z])/g, "\\t").replace(/[\b]/g, "\\b").replace(/\v/g, "\\v").replace(/\r(?=[a-z])/g, "\\r").replace(/\n(?=eq\b|abla\b|u\b)/g, "\\n");
    const ln = a => (Array.isArray(a) ? a : a ? [a] : []).map(x => joinEq(wrapMath(uc(x).replace(/\s*\n\s*/g, " "))).replace(/\\frac/g, "\\dfrac")).join("\n");
    const dd = j.doc || {}, one = x => String(Array.isArray(x) ? x.join(" ") : x || "").replace(/\s*\n\s*/g, " ").trim();
    const ld = [["Đề", dd.de], ["Phân tích", dd.phantich], ["Dữ kiện", dd.dukien], ...(Array.isArray(dd.buoc) ? dd.buoc : dd.buoc ? [dd.buoc] : []).map((x, k) => ["Bước " + (k + 1), x]), ["Kết luận", dd.ketluan]].filter(x => one(x[1])).map(x => x[0] + ": " + one(x[1])).join("\n");
    const mp = j.mophong && typeof j.mophong === "object" ? j.mophong : {}, sm = simLines(mp);
    return { note: j.kiemtra, text: `[TIÊU ĐỀ]\n${j.tieude || ""}\n[TÌNH HUỐNG]\n${j.tinhhuong || ""}\n[PHÂN TÍCH]\n${ln(j.phantich)}\n[DỮ KIỆN]\n${ln(j.dukien)}\n[LỜI GIẢI]\n${ln((j.loigiai || []).map(b => `${b.y || ""} || ${b.ct && !/\$/.test(b.ct) && /[=<>\\]/.test(b.ct) && !/[à-ỹ]{2}/i.test(b.ct) ? "$" + b.ct + "$" : b.ct || ""}`))}\n[KẾT LUẬN]\n${sureKL() || ln(j.ketluan)}\n[NHÃN]\n${(Array.isArray(j.nhan) ? j.nhan : []).filter(x => /[\d?]/.test(x)).join("\n")}\n[LỜI ĐỌC]\n${ld}\n[CẢNH ẢNH]\n${one(j.canh)}\n[CHUYỂN ĐỘNG]\n${one(j.dong)}\n[MÔ PHỎNG]\n${sm}\n` };
  }
  const stemPlain = () => { const q = A.q; return plainTex(q.stem).replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, "") + ((q.type === "DS" || q.type === "TN") ? "" : ""); };
  let scene = { canh: "", dong: "" }; // cảnh do AI tả (sửa được ở mục Sửa chữ); trống thì dùng nguyên đề
  // câu không có vật thật để chụp (toán thuần, đồ thị): ảnh AI chỉ ra hình bảng đen vô nghĩa → dùng mô phỏng do web tính
  const noPhoto = () => /^kh[oô]ng[.!]?$/i.test(scene.canh) || /toạ độ|tọa độ|đồ thị|trục hoành|trục tung|bảng (?:đen|lớp|viết|trắng)|trang (?:giấy|vở)|parabol[^.]*trên bảng|phương trình|hàm số|tam thức|biệt thức/i.test(scene.canh) || !scene.canh && mon === "toan";
  const isWide = () => isNg() || stemPlain().length + (A.q.options || []).reduce((n, o) => n + clean1(o.text).length + 4, 0) > 330;
  const picPrompt = clip => `Tạo MỘT bức ảnh khổ ngang ${isWide() || clip ? "16:9 (toàn bộ người và vật nằm gọn ở vùng giữa ảnh, bốn phía chừa thoáng)" : "5:4"}, CHÂN THỰC như ảnh chụp bằng máy ảnh chuyên nghiệp, đúng cảnh dưới đây. Không phải hoạt hình, không phải tranh vẽ, không 3D giả.
Bối cảnh Việt Nam đời thường (đồng quê, đường làng, bến sông, xưởng, sân trường… chọn nơi hợp với đề). Nếu có người: người Việt trưởng thành không phải nhân vật nổi tiếng, khuôn mặt và bàn tay tự nhiên, trang phục giản dị, đang làm đúng hành động của đề.
Bố cục: chụp ngang tầm mắt, thấy trọn người và toàn bộ vật thể liên quan, vật thể chính to rõ ở giữa, chừa khoảng trống phía trên và quanh vật để đặt nhãn. Ánh sáng ban ngày trong trẻo, màu tươi tự nhiên, nền xa hơi mờ, chi tiết sắc nét.
Vật lí: tư thế, hướng chuyển động, góc nghiêng và tỉ lệ dài ngắn phải khớp mô tả.
TUYỆT ĐỐI không có chữ, số, công thức, mũi tên, khung, logo trong ảnh; không làm infographic. Nhãn sẽ được thêm sau.
${scene.canh ? "\nCẢNH: " + scene.canh : "Nếu đề không có tình huống thực tế: chụp một vật hoặc cảnh đời thật gợi đúng chủ đề.\n\nĐỀ: " + stemPlain()}`;
  const movePrompt = () => `Làm bức ảnh đính kèm chuyển động thành clip CHÂN THỰC như quay thật, giữ nguyên khổ hình, khuôn mặt, trang phục và bối cảnh.
Người và vật chuyển động tự nhiên, có trọng lượng, đúng chiều và đúng hiện tượng vật lí. Bước chân chạm đất chắc, không trượt; tay chân, vật thể không biến dạng. Gió nhẹ làm lay cây cỏ, vạt áo.
Nhân vật và vật chính luôn nằm trong khung, gần giữa hình. Máy quay cố định, không zoom, không chuyển cảnh. Không chữ, không phụ đề, không lời thoại; chỉ có tiếng cảnh vật. Dài khoảng 6 giây, khung cuối gần giống khung đầu để lặp liền mạch.

${scene.dong ? "CHUYỂN ĐỘNG: " + scene.dong : "ĐỀ: " + stemPlain()}`;
  const copyText = async t => { try { await navigator.clipboard.writeText(t); } catch { const x = document.createElement("textarea"); x.value = t; document.body.append(x); x.select(); document.execCommand("copy"); x.remove(); } };
  // số liệu thuần (45 m, 10 m/s…) trong đề → tô đỏ
  const redNum = t => t.replace(/\$([^$]+)\$/g, (m, x) => { const y = x.replace(/\\(?:text|mathrm|rm)\s*\{[^{}]*\}|\\[,;:! ]|~|\^\\circ|\\%/g, ""); return /\\(?:text|mathrm)/.test(x) && /\d/.test(y) && /^[\d.,{}\s\-+^]+$/.test(y) ? `\\textbf{${m}}` : m; });
  // MathJax dùng chung glyph qua <use>: thay bằng nét vẽ thật để ảnh chụp không mất chữ, không lẫn màu
  const inlineGlyphs = root => root.querySelectorAll("mjx-container svg use").forEach(u => {
    const id = (u.getAttribute("href") || u.getAttribute("xlink:href") || "").slice(1), g = id && document.getElementById(id); if (!g) return;
    const c = g.cloneNode(true); c.removeAttribute("id"); if (u.getAttribute("transform")) c.setAttribute("transform", u.getAttribute("transform")); u.replaceWith(c);
  });
  const loadImg = src => new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = () => rej(Error("Không mở được ảnh.")); m.src = src; });

  // cắt phần trắng thừa quanh sơ đồ để hình to hết khung
  function cropSvg(t) {
    const d = document.createElement("div"); d.style.cssText = "position:fixed;left:-3000px;top:0;width:900px"; d.innerHTML = t; const s = d.querySelector("svg"); if (!s) return t; document.body.append(d);
    try { const vb = s.viewBox.baseVal, W = vb.width || 900, H = vb.height || 500; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const inv = s.getScreenCTM().inverse();
      for (const e of s.querySelectorAll("path,line,rect,circle,ellipse,polygon,polyline,text")) { if (e.closest("defs,marker,clipPath,pattern")) continue; const b = e.getBBox(); if (e.tagName === "rect" && b.width >= W * .95 && b.height >= H * .95) continue; const m = inv.multiply(e.getScreenCTM());
        for (const [px, py] of [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]) { const X = m.a * px + m.c * py + m.e, Y = m.b * px + m.d * py + m.f; x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y); } }
      if (x1 > x0 && y1 > y0) { const p = 14, w = x1 - x0 + 2 * p, hh = y1 - y0 + 2 * p; s.setAttribute("viewBox", `${x0 - p} ${y0 - p} ${w} ${hh}`); s.setAttribute("width", Math.round(1200)); s.setAttribute("height", Math.round(1200 * hh / w)); }
      s.setAttribute("xmlns", "http://www.w3.org/2000/svg"); return new XMLSerializer().serializeToString(s); } catch { return t; } finally { d.remove(); }
  }
  // nhìn ảnh: tìm chỗ đặt nhãn và soát ảnh có khớp đề không (toạ độ 0–1 theo ảnh gốc)
  async function aiPlace(im, names) {
    const c = document.createElement("canvas"), iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.min(1, 768 / Math.max(iw, ih)); c.width = Math.round(iw * k); c.height = Math.round(ih * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const out = await window.LHMAdmin.aiRaw([{ inline_data: { mime_type: "image/jpeg", data: c.toDataURL("image/jpeg", .85).split(",")[1] } }, { text: `Ảnh minh hoạ cho đề: ${stemPlain()}
1) Ảnh (hoặc mô phỏng, là một khung hình đang chuyển động) có khớp tình huống của đề và đúng vật lí không, có dính chữ hoặc chi tiết biến dạng không?
2) Chọn chỗ đặt tâm cho từng nhãn sau, sát vật mà nhãn nói tới, không che mặt người, không chồng nhau: ${JSON.stringify(names)}
Trả về DUY NHẤT JSON: {"loi":"để trống nếu ảnh dùng được, nếu không thì ghi ngắn gọn chỗ sai","nhan":[{"t":"nguyên văn nhãn","x":0.5,"y":0.5}]} với x, y từ 0 đến 1, gốc ở góc trên bên trái.` }]);
    return parseAI(out);
  }
  // nhãn đặt trên tranh: vị trí theo tỉ lệ khung tranh, kéo được trên ảnh xem trước
  const LAB = 34, labFont = `800 ${LAB}px "Montserrat","Be Vietnam Pro",Roboto,"Segoe UI",Arial,sans-serif`;
  function labBox(g, l, p) { g.font = labFont; const w = g.measureText(l.t).width + 34, hh = LAB + 22; return { x: Math.max(p.x + 4, Math.min(p.x + p.w - w - 4, p.x + l.x * p.w - w / 2)), y: Math.max(p.y + 4, Math.min(p.y + p.h - hh - 4, p.y + l.y * p.h - hh / 2)), w, h: hh }; }
  const UNI = { Delta: "Δ", alpha: "α", beta: "β", gamma: "γ", lambda: "λ", mu: "μ", omega: "ω", Omega: "Ω", varphi: "φ", phi: "φ", pi: "π", rho: "ρ", theta: "θ", eta: "η", circ: "°", cdot: "·", times: "×", approx: "≈", pm: "±", infty: "∞", le: "≤", ge: "≥" };
  const unTex = t => String(t).replace(/\$/g, "").replace(/\{,\}/g, ",").replace(/\\(?:text|mathrm|mathbf|rm)\s*\{([^{}]*)\}/g, "$1").replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2").replace(/\^\{?\\circ\}?/g, "°").replace(/\\([a-zA-Z]+)/g, (m, x) => UNI[x] ?? "").replace(/\\[ ,;:!]/g, " ")
    .replace(/_\{?([0-9])\}?/g, (m, x) => "₀₁₂₃₄₅₆₇₈₉"[x]).replace(/\^\{?([0-9])\}?/g, (m, x) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[x]).replace(/[{}\\_^]/g, "").replace(/°\s*C/g, "°C").replace(/Δ\s+/g, "Δ").replace(/\s+/g, " ").trim();
  // xếp nhãn dọc mép trái tranh, mỗi nhãn một hàng nên không chồng nhau
  function syncLabels(old, names) { return [...new Set(names.map(unTex).filter(Boolean))].slice(0, 5).map((t, k) => old.find(o => o.t === t) || { t, x: 0, y: .1 + .15 * k }); }
  /* ---------- lớp vẽ đè lên ảnh thật: vectơ lực, vận tốc, độ dịch chuyển, đường kích thước, góc, nhãn (toạ độ 0–1 theo khung tranh) ---------- */
  const ANN = { luc: "#e3101b", vantoc: "#08a32b", dichchuyen: "#1212d0", doan: "#0b3fae", goc: "#e3101b", nhan: "#0b2f73" };
  async function aiAnn(im) {
    const c = document.createElement("canvas"), iw = im.videoWidth || im.naturalWidth || im.width, ih = im.videoHeight || im.naturalHeight || im.height, k = Math.min(1, 1024 / Math.max(iw, ih)); c.width = Math.round(iw * k); c.height = Math.round(ih * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const out = await window.LHMAdmin.aiRaw([{ inline_data: { mime_type: "image/jpeg", data: c.toDataURL("image/jpeg", .88).split(",")[1] } }, { text: `Ảnh trên minh hoạ cho đề: ${stemPlain()}
1) Ảnh có ĐÚNG tình huống của đề này không (đúng vật, đúng bố trí, đúng chiều chuyển động), có dính chữ hay chi tiết biến dạng không?
2) Chọn 2 đến 6 hình vẽ đè lên ảnh như thầy giáo chú thích trên bảng, bám sát vật trong ảnh:
- "luc": vectơ lực, từ điểm đặt (x1,y1) trên vật tới ngọn (x2,y2), đúng phương chiều vật lí trong ảnh; "vantoc": vectơ vận tốc; "dichchuyen": vectơ độ dịch chuyển, đặt dưới vật
- "doan": đường kích thước hai đầu mũi tên cho chiều dài, độ cao, cánh tay đòn, đặt sát phần được đo
- "goc": góc có đỉnh (x,y), hai cạnh đi qua (x1,y1) và (x2,y2)
- "nhan": nhãn có tâm (x,y); nếu cần chỉ vào vật thì thêm (x2,y2)
"chu" ngắn, tối đa 14 kí tự, dạng "F_h = 2000 N", "v", "s = 15 m", "180°"; CHỈ dùng số có trong đề, đại lượng phải tìm thì ghi "= ?". Không bịa số, không ghi đáp số. Vectơ có thể chỉ ghi kí hiệu. Không che mặt người, các hình không chồng nhau, chừa lề 0.05. Câu không có đại lượng nào vẽ được thì "ve": [].
Trả về DUY NHẤT JSON: {"loi":"để trống nếu ảnh dùng được, nếu không ghi ngắn gọn chỗ sai","ve":[{"loai":"luc","x1":0.5,"y1":0.5,"x2":0.3,"y2":0.5,"chu":"F_h = 2000 N"}]}. Toạ độ từ 0 đến 1, gốc ở góc trên bên trái ảnh.` }]);
    return parseAI(out);
  }
  // chống lộn đề: số ghi trên ảnh phải có trong đề (không lấy từ câu khác, không lộ đáp số)
  const annOk = a => { const has = numsOf(unTex(stemPlain()) + " " + stemPlain() + " " + (A.q.options || []).map(() => "").join("")); return ANN[a.loai] && [...numsOf(String(a.chu || "").replace(/(\d)[\s\u00a0](?=\d{3})/g, "$1").replace(/_\{?\d+\}?/g, ""))].every(n => has.has(n) || [...has].some(h => +h === +n)); };
  const annNum = a => { const o = { loai: a.loai, chu: String(a.chu || "").slice(0, 24) }; for (const k of ["x", "y", "x1", "y1", "x2", "y2"]) if (a[k] !== undefined && a[k] !== null && isFinite(a[k])) o[k] = +a[k]; const need = a.loai === "goc" ? ["x", "y", "x1", "y1", "x2", "y2"] : a.loai === "nhan" ? ["x", "y"] : ["x1", "y1", "x2", "y2"]; return need.every(k => k in o) ? o : null; };
  // chữ có chỉ số dưới và dấu vectơ
  function rich(g, t, x, y, fs, col, pill) {
    const src = String(t).replace(/\$/g, "").replace(/\\(?:vec|overrightarrow)\s*\{?([A-Za-z])\}?/g, "$1\u20d7"), tk = []; for (const m of src.matchAll(/_\{([^}]*)\}|_(\w)|([^_]+)/g)) tk.push(m[3] !== undefined ? [unTex(m[3]).replace(/^(?=[=<>])/, " "), 0] : [m[1] ?? m[2], 1]);
    const F = k => `italic 800 ${k ? fs * .66 : fs}px "Montserrat","Be Vietnam Pro",Roboto,"Segoe UI",Arial,sans-serif`; let w = 0; for (const q of tk) { g.font = F(q[1]); q[2] = g.measureText(q[0].replace(/\u20d7/g, "")).width; w += q[2]; }
    g.save(); g.textBaseline = "middle"; g.lineJoin = "round"; if (pill) { g.fillStyle = "#fff3c4"; g.strokeStyle = "#d9a400"; g.lineWidth = 2.5; g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 6; rr(g, x - w / 2 - fs * .5, y - fs * .72, w + fs, fs * 1.44, fs * .6); g.fill(); g.shadowBlur = 0; g.stroke(); }
    let at = x - w / 2; for (const [z, sub, ww] of tk) { g.font = F(sub); const yy = y + (sub ? fs * .28 : 0), i = z.indexOf("\u20d7"), zz = z.replace(/\u20d7/g, ""); if (!pill) { g.strokeStyle = "#fff"; g.lineWidth = fs * .3; g.strokeText(zz, at, yy); } g.fillStyle = col; g.fillText(zz, at, yy); if (i > 0) { const a = at + g.measureText(zz.slice(0, i - 1)).width, b = at + g.measureText(zz.slice(0, i)).width; head(g, a, y - fs * .62, b + fs * .12, y - fs * .62, col, fs * .09, pill ? 0 : fs * .08); } at += ww; } g.restore(); return w;
  }
  function head(g, x1, y1, x2, y2, col, w, edge, both) { const L = Math.hypot(x2 - x1, y2 - y1); if (L < 2) return; const ux = (x2 - x1) / L, uy = (y2 - y1) / L, hl = Math.min(w * 4.2, L * .45), hw = hl * .52; g.save(); g.lineJoin = "round"; g.beginPath(); g.moveTo(x1 + (both ? ux * hl * .8 : 0), y1 + (both ? uy * hl * .8 : 0)); g.lineTo(x2 - ux * hl * .8, y2 - uy * hl * .8); const tip = (x, y, d) => { g.moveTo(x, y); g.lineTo(x - d * ux * hl - uy * hw, y - d * uy * hl + ux * hw); g.lineTo(x - d * ux * hl + uy * hw, y - d * uy * hl - ux * hw); g.closePath(); };
    const go = (c, e) => { g.strokeStyle = g.fillStyle = c; g.beginPath(); g.moveTo(x1 + (both ? ux * hl * .8 : 0), y1 + (both ? uy * hl * .8 : 0)); g.lineTo(x2 - ux * hl * .8, y2 - uy * hl * .8); g.lineWidth = w + 2 * e; g.stroke(); g.beginPath(); tip(x2, y2, 1); if (both) tip(x1, y1, -1); g.lineWidth = 2 * e; if (e) g.stroke(); g.fill(); }; if (edge) go("#fff", edge); go(col, 0); g.restore(); }
  const annFs = p => Math.max(24, Math.min(38, p.w * .047));
  // tâm chữ của từng hình vẽ, dùng chung cho vẽ và kéo
  function annLab(a, p) { const fs = annFs(p), X = v => p.x + v * p.w, Y = v => p.y + v * p.h; if (a.loai === "nhan") return [X(a.x), Y(a.y)]; if (a.loai === "goc") { const b = (u, v) => { const l = Math.hypot(u, v) || 1; return [u / l, v / l]; }, p1 = b((a.x1 - a.x) * p.w, (a.y1 - a.y) * p.h), p2 = b((a.x2 - a.x) * p.w, (a.y2 - a.y) * p.h); let m = [p1[0] + p2[0], p1[1] + p2[1]]; if (Math.hypot(...m) < .2) m = [0, -1]; m = b(...m); return [X(a.x) + m[0] * fs * 2.3, Y(a.y) + m[1] * fs * 2.3]; }
    let nx = -(a.y2 - a.y1) * p.h, ny = (a.x2 - a.x1) * p.w; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const down = a.loai === "dichchuyen" ? 1 : -1; if (ny * down < 0 || Math.abs(ny) < .15 && nx < 0) { nx = -nx; ny = -ny; } const d = fs * (Math.abs(ny) < .5 ? .7 + String(a.chu).length * .24 : 1); const c = a.loai === "luc" ? .68 : .5, mx = X(a.x1) * (1 - c) + X(a.x2) * c, my = Y(a.y1) * (1 - c) + Y(a.y2) * c, q = my + ny * d; const z = q < p.y + fs * .8 || q > p.y + p.h - fs * .8 ? -1 : 1; return [mx + z * nx * d, my + z * ny * d]; }
  function drawAnn(g, L, p, t) {
    const fs = annFs(p), X = v => p.x + v * p.w, Y = v => p.y + v * p.h, w = fs * .2, e = fs * .09; g.save(); rr(g, p.x, p.y, p.w, p.h, 22); g.clip();
    L.forEach((a, i) => { const u = t < 0 ? 1 : Math.max(0, Math.min(1, (t - .5 - i * .45) / .6)); if (!u) return; const k = u * u * (3 - 2 * u), col = ANN[a.loai]; g.globalAlpha = Math.min(1, u * 2);
      let [lx, ly] = annLab(a, p); const half = fs * (.6 + String(a.chu).replace(/[_{}]|\\\w+/g, "").length * .3); lx = Math.max(p.x + half, Math.min(p.x + p.w - half, lx)); ly = Math.max(p.y + fs, Math.min(p.y + p.h - fs, ly));
      if (a.loai === "goc") { const A1 = Math.atan2((a.y1 - a.y) * p.h, (a.x1 - a.x) * p.w); let d = Math.atan2((a.y2 - a.y) * p.h, (a.x2 - a.x) * p.w) - A1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(Math.abs(d) - Math.PI) < .06) d = Math.sin(A1 + Math.PI / 2) <= 0 ? Math.PI : -Math.PI; // góc bẹt: cung vòng phía trên
        for (const [c, ww] of [["#fff", w + 2 * e], [col, w * .8]]) { g.strokeStyle = c; g.lineWidth = ww; g.setLineDash([]); g.beginPath(); g.arc(X(a.x), Y(a.y), fs * 1.35, A1, A1 + d * k, d < 0); g.stroke(); } g.setLineDash([fs * .3, fs * .2]); g.strokeStyle = "#111"; g.lineWidth = w * .55; g.beginPath(); for (const j of [1, 2]) { g.moveTo(X(a.x), Y(a.y)); const l = Math.hypot((a["x" + j] - a.x) * p.w, (a["y" + j] - a.y) * p.h) || 1, z = Math.min(1, fs * 3 / l); g.lineTo(X(a.x + (a["x" + j] - a.x) * z), Y(a.y + (a["y" + j] - a.y) * z)); } g.stroke(); g.setLineDash([]); }
      else if (a.loai === "nhan") { if ("x2" in a) { g.strokeStyle = "#d9a400"; g.lineWidth = w * .6; g.beginPath(); g.moveTo(lx, ly); g.lineTo(X(a.x2), Y(a.y2)); g.stroke(); g.fillStyle = "#d9a400"; g.beginPath(); g.arc(X(a.x2), Y(a.y2), w * .9, 0, 7); g.fill(); } }
      else { const x1 = X(a.x1), y1 = Y(a.y1), x2 = x1 + (X(a.x2) - x1) * k, y2 = y1 + (Y(a.y2) - y1) * k; if (a.loai === "luc") { for (const [c, q] of [["#fff", w * 1.5 + e], [col, w * 1.5]]) { g.fillStyle = c; g.beginPath(); g.arc(x1, y1, q, 0, 7); g.fill(); } } head(g, x1, y1, x2, y2, col, a.loai === "doan" ? w * .6 : w, e, a.loai === "doan");
        if (a.loai === "doan" && k > .9) { const l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l * fs * .5, ny = (x2 - x1) / l * fs * .5; g.strokeStyle = col; g.lineWidth = w * .5; g.beginPath(); g.moveTo(x1 - nx, y1 - ny); g.lineTo(x1 + nx, y1 + ny); g.moveTo(x2 - nx, y2 - ny); g.lineTo(x2 + nx, y2 + ny); g.stroke(); } }
      if (a.chu && u > .5) rich(g, /^(luc|vantoc)$/.test(a.loai) ? a.chu.replace(/^\s*([A-Za-z])(?![A-Za-z])/, "\\vec{$1}") .replace(/^(\\vec\{\w\})((?:_\{?\w+\}?)?\s*=)/, (m, v, q) => v.slice(5, 6) + q) : a.chu, lx, ly, fs, a.loai === "nhan" || a.loai === "doan" ? "#0b2f73" : col, a.loai === "nhan" || a.loai === "doan"); });
    g.restore();
  }
  let mix = null; // khung phụ để làm mềm mép tranh
  // dựng khung chữ → { base, pic:{x,y,w,h,r}|null, hl:[…], small }
  // two = lời giải đầy đủ: nếu một trang không đủ chỗ thì GIỮ NGUYÊN đề + minh hoạ, phần dưới đổi lần lượt (B.sc = các cảnh)
  async function buildBase(text, media, full = true) {
    const d = parseText(text), q = A.q, i = A.info || {}, L = q.type === "TN" ? "ABCDEF" : "abcdef", ops = q.options || [];
    const host = document.createElement("div"); host.className = "igHost"; document.body.append(host);
    try {
      const ng = isNg(), wide = ng || isWide() || !!(media && media.sim);
      const simw = !!(media && media.sim), slot = [], R = (t, c = "") => { slot.push(t); return `<div class="${c}" data-r="${slot.length - 1}"></div>`; };
      const box = (ic, t, body, k) => `<div class="igB" data-hl="${k}"><div class="igT">${ic} ${t}</div>${body}</div>`;
      const li = a => a.map(x => `<div class="igLi"><span>▶</span>${R(x.replace(/^[-•]\s*/, ""))}</div>`).join("");
      const short = ops.length && Math.max(...ops.map(o => clean1(o.text).replace(/\\[a-zA-Z]+/g, "x").length)) < (wide ? 34 : 11);
      const opt = ops.length ? `<div class="igOp${short ? " c2" : ""}${ops.some(o => /frac/.test(o.text)) ? " fr" : ""}">${ops.map((o, k) => `<div><i>${L[k]})</i>${R(clean1(o.text))}</div>`).join("")}</div>` : "";
      const steps = d.lg.map((x, k) => { const p = x.split("||"), a = p[0].trim(), b = p.slice(1).join("||").trim(); return `<div class="igSt" data-hl="lg${k}"><div class="igN">${k + 1}</div>${b ? R(a, "igHd") + R(b, "igY" + (b.replace(/\$[^$]*\$/g, "").length > 45 ? " tx" : "")) : R(a, "igTx")}</div>`; }).join("");
      const two = d.pt.length && d.dk.length;
      host.innerHTML = `<div class="ig${ng ? " ng" : ""}"><svg class="igW" viewBox="0 0 540 150" preserveAspectRatio="none"><path d="M0 14Q270 74 540 14V150H0z" fill="#ffd936"/><path d="M0 23Q270 83 540 23V150H0z" fill="#0b48a8"/><path d="M0 72Q270 130 540 72V150H0z" fill="#083678"/></svg><div class="igIn">
<div class="igTop"><div class="igChip">${h(topicOf(i).toUpperCase())}</div>${R(d.title.join(" "), "igTitle")}${d.sub.length ? R(d.sub.join(" "), "igSub") : ""}</div>
<div class="igRow r1${wide ? " one" : ""}">${box("📖", "Đề bài", R(redNum(q.stem || "")) + opt, "de")}<div class="igB igPic${simw ? " simw" : ""}"></div></div>
${ng ? '<div class="igRt">' : ""}${d.pt.length || d.dk.length ? `<div class="igRow r2 ${two ? "two" : "one"}">${d.pt.length ? box("🔍", "Phân tích", li(d.pt), "pt") : ""}${d.dk.length ? box("📋", "Dữ kiện", d.dk.map(x => R(x)).join(""), "dk") : ""}</div>` : ""}
${steps ? `<div class="igB igGr"><div class="igT">⚙️ Lời giải chi tiết</div>${steps}</div>` : ""}
${d.kl.length ? `<div class="igK" data-hl="kl"><span>✅ Kết luận</span>${R(d.kl.join(" "))}</div>` : ""}${ng ? "</div>" : ""}
<div class="igF"><span>Lớp học thầy Minh • Zalo <b>0946 111 107</b></span></div></div></div>`;
      const ig = host.firstElementChild, inn = ig.querySelector(".igIn"), pic = ig.querySelector(".igPic"), r1 = ig.querySelector(".r1");
      for (const el of ig.querySelectorAll("[data-r]")) await A.renderInto(el, slot[+el.dataset.r]);
      // đợi hình tải xong rồi mới đo chỗ, không thì khung đề phình ra sau khi đã xếp
      for (const m of ig.querySelectorAll("img")) { m.loading = "eager"; if (!m.complete || !m.naturalWidth) await new Promise(r => { m.addEventListener("load", () => setTimeout(r, 0), { once: true }); m.addEventListener("error", r, { once: true }); setTimeout(r, 5000); }); }
      // hình có sẵn trong đề: đưa sang khung tranh khi chưa có tranh riêng
      const figs = [...ig.querySelectorAll('[data-hl="de"] figure, [data-hl="de"] img')].filter(x => !x.parentElement.closest("figure"));
      let hasPic = !!media;
      // đã có mô phỏng/ảnh riêng: hình của đề thu nhỏ, nằm bên phải chữ
      // hình đó đang được vẽ lại ở khung minh hoạ: bỏ khỏi khung đề cho khỏi trùng
      if (figs.length && media && media.sim && media.sim.mau === "hinhde" && media.sim.nguon !== "loigiai") { figs.forEach(f => { const e = f.closest("figure") || f; const col = e.closest(".col-f"); (col || e).remove(); }); }
      else if (figs.length && media) { const bx = ig.querySelector('[data-hl="de"]'), row = document.createElement("div"), l = document.createElement("div"), rt = document.createElement("div"); row.className = "igDf"; rt.className = "igDr"; const flat = figs.map(f => f.closest("figure") || f); let par = flat[0].parentElement;
        flat.forEach(f => rt.append(f)); [...bx.children].filter(e => !e.classList.contains("igT")).forEach(e => l.append(e)); row.append(l, rt); bx.append(row); while (par && par !== l && l.contains(par) && !par.textContent.trim() && !par.querySelector("svg,img")) { const up = par.parentElement; par.remove(); par = up; } l.querySelectorAll("*").forEach(e => { const d = getComputedStyle(e).display; if (d.includes("grid") || d.includes("flex")) if (!e.closest(".igOp") && !e.closest("mjx-container") && e.children.length < 2) e.style.display = "block"; }); }
      if (figs.length === 1 && !media) { pic.append(figs[0]); hasPic = true; }
      if (media && !media.fit) pic.classList.add("ph");
      if (!hasPic) { pic.remove(); r1.className = "igRow r1 one nopic"; }
      // cỡ chữ lớn nhất còn vừa trang; dòng công thức dài quá ô thì thu riêng dòng đó
      const over = () => inn.scrollHeight > inn.clientHeight + 1;
      let f = 20, tooLong = false; ig.style.setProperty("--f", f + "px");
      const fit = min => { f = 20; ig.style.setProperty("--f", f + "px"); while (over() && f > min) { f -= .5; ig.style.setProperty("--f", f + "px"); } };
      // chật thì lần lượt: xếp mỗi bước giải vào một dòng → (có mô phỏng) bỏ hàng Phân tích/Dữ kiện vì số liệu đã hiện trên mô phỏng → thu khung tranh
      let cramped = false; if (!ng) fit(13.5); if (!ng && over()) { cramped = true; ig.classList.add("cp"); fit(13); }
      const gr = ig.querySelector(".igGr"), r2 = ig.querySelector(".r2"), kl = ig.querySelector(".igK"), sts = [...ig.querySelectorAll(".igSt")], shows = []; let many = !ng && full && cramped && sts.length > 0;
      if (many) {
        // 1) phần cố định: đề + minh hoạ, chừa ít nhất 250px cho phần dưới
        ig.classList.remove("cp"); ig.classList.add("sc"); const low = [r2, gr, kl].filter(Boolean), hide = (e, h1) => { e.style.display = h1 ? "none" : ""; }; low.forEach(e => hide(e, true));
        const foot = ig.querySelector(".igF"), room = () => foot.getBoundingClientRect().top - r1.getBoundingClientRect().bottom - 12; if (hasPic) pic.style.minHeight = (simw ? 226 : wide ? 205 : 225) + "px";
        for (f = 17; ; f -= .5) { ig.style.setProperty("--f", f + "px"); if (room() >= 262 || f <= 12) break; } if (room() < 235 && hasPic) pic.style.minHeight = "175px";
        // 2) phần thay đổi: xếp các bước vào từng cảnh, chữ to nhất có thể
        const size = v => low.forEach(e => { e.style.fontSize = v + "px"; }), base = Math.max(f, 15), bad = () => inn.scrollHeight > inn.clientHeight + 1, only = (a, b, k) => { hide(gr, a >= b); sts.forEach((e, i) => hide(e, i < a || i >= b)); if (kl) hide(kl, !k); }; size(base);
        if (r2) { hide(r2, false); let v = base; while (bad() && v > 11.5) size(v -= .5); shows.push({ r2: true, v }); hide(r2, true); }
        for (let i = 0; i < sts.length;) { let v = base, j = i + 1; size(v); only(i, j, false); while (bad() && v > 11.5) size(v -= .5); if (bad()) tooLong = true; while (j < sts.length) { only(i, j + 1, false); if (bad()) break; j++; } shows.push({ a: i, b: j, v }); i = j; }
        if (kl) { const e = shows[shows.length - 1]; let v = e.v; size(v); only(e.a, e.b, true); while (bad() && v > 13) size(v -= .5); if (!bad()) { e.k = true; e.v = v; } else { v = base; size(v); only(sts.length - 1, sts.length, true); while (bad() && v > 12) size(v -= .5); shows.push(bad() ? { a: 0, b: 0, k: true, v: base } : { a: sts.length - 1, b: sts.length, k: true, v }); } }
        shows.apply = e => { if (r2) hide(r2, !e.r2); size(e.v); only(e.a || 0, e.r2 ? 0 : e.b, e.k); };
      }
      // khổ ngang: cột trái (đề + minh hoạ) cố định; cột phải là lời giải, không đủ chỗ ở cỡ chữ to thì chia cảnh
      if (ng) {
        const rt = ig.querySelector(".igRt"), of = e => e.scrollHeight > e.clientHeight + 1, hide = (e, h1) => { if (e) e.style.display = h1 ? "none" : ""; }, size = v => { rt.style.fontSize = v + "px"; }, B0 = 23;
        const left = min => { for (f = hasPic ? 20 : 25; ; f -= .5) { ig.style.setProperty("--f", f + "px"); if (!of(r1) || f <= min) return; } };
        left(14.5); for (const [ph, min] of [["170px", 13], ["140px", 11]]) if (of(r1)) { if (hasPic) ig.style.setProperty("--ph", ph); left(min); } if (of(r1)) tooLong = true;
        const only = (a, b, k) => { hide(gr, a >= b); sts.forEach((e, i) => hide(e, i < a || i >= b)); hide(kl, !k); }, shr = (v, min) => { size(v); while (of(rt) && v > min) size(v -= .5); return v; };
        rt.classList.add("al"); let v = shr(B0, full ? 15 : 10.5);
        if (of(rt) && full && sts.length) { many = true; rt.classList.remove("al");
          if (r2) { only(0, 0, false); shows.push({ r2: true, v: shr(B0, 12) }); hide(r2, true); }
          for (let i = 0; i < sts.length;) { let j = i + 1; only(i, j, false); v = shr(B0, 12); if (of(rt)) tooLong = true; while (j < sts.length) { only(i, j + 1, false); if (of(rt)) break; j++; } shows.push({ a: i, b: j, v }); i = j; }
          if (kl) { const e = shows[shows.length - 1]; only(e.a, e.b, true); v = shr(e.v, 15); if (!of(rt)) { e.k = true; e.v = v; } else { only(sts.length - 1, sts.length, true); v = shr(B0, 12); shows.push(of(rt) ? { a: 0, b: 0, k: true, v: B0 } : { a: sts.length - 1, b: sts.length, k: true, v }); } }
          shows.apply = e => { hide(r2, !e.r2); size(e.v); only(e.a || 0, e.r2 ? 0 : e.b, e.k); };
        } else { if (of(rt)) tooLong = true; f = Math.min(f, v); }
      }
      if (!ng && !many && over() && simw) { r2?.remove(); fit(13); }
      if (!ng && !many && over()) { if (simw) pic.style.minHeight = "190px"; fit(10.5); }
      for (const e of ig.querySelectorAll("[data-r]")) { const k = e.clientWidth / Math.max(1, e.scrollWidth); if (e.scrollWidth > e.clientWidth + 2) { if (k < .6) tooLong = true; e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * Math.max(.6, k * .98) + "px"; } }
      tooLong = tooLong || (!ng && !many && over());
      if (!hasPic && !ng) inn.style.justifyContent = "space-evenly";
      inlineGlyphs(ig); await A.loadH2I();
      const o = ig.getBoundingClientRect(), rc = (e, p = 0) => { const b = e.getBoundingClientRect(); return { x: (b.left - o.left - p) * PR, y: (b.top - o.top - p) * PR, w: (b.width + 2 * p) * PR, h: (b.height + 2 * p) * PR }; };
      const hls = () => [...ig.querySelectorAll("[data-hl]")].filter(e => e.offsetWidth).map(e => { const b = rc(e, 4); b.k = e.dataset.hl; if (e.querySelector(".igT")) { b.y -= 14 * PR; b.h += 14 * PR; } return b; });
      const opt2 = { width: SW, height: SH, pixelRatio: PR }, sf = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent), shot = async () => { if (sf) { try { await window.htmlToImage.toPng(ig, opt2); } catch {} } return loadImg(await window.htmlToImage.toPng(ig, opt2)); };
      const sc = []; if (many) for (const e of shows) { shows.apply(e); for (const x of ig.querySelectorAll(".igGr [data-r], .r2 [data-r], .igK [data-r]")) if (x.offsetWidth && x.scrollWidth > x.clientWidth + 2) x.style.fontSize = parseFloat(getComputedStyle(x).fontSize) * Math.max(.6, x.clientWidth / x.scrollWidth * .98) + "px"; sc.push({ base: await shot(), hl: hls() }); }
      const pr = media ? rc(pic, media.fit ? -2.5 : 5) : null, one = many ? sc[0] : { base: await shot(), hl: hls() };
      return { base: one.base, hl: one.hl, sc: sc.length > 1 ? sc : null, view: 0, pic: pr, f: many ? 14 : f, tooLong, hasPic, nh: d.nh, ld: d.ld, loose: looseMath(d) };
    } finally { host.remove(); }
  }
  const rr = (g, x, y, w, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  // mốc thời gian cho từng khung khi không có giọng đọc: đọc chữ lời giải cần lâu hơn
  const allKeys = B => [...new Set((B.sc || [B]).flatMap(x => x.hl.map(y => y.k)))];
  const autoSeg = (B, T) => { const ks = allKeys(B), w = ks.map(k => /^lg/.test(k) ? 1.6 : 1), sum = w.reduce((a, b) => a + b, 0); let a = .3; return ks.map((k, i) => { const d = (T - 1) * w[i] / sum, r = { k, a, b: a + d }; a += d; return r; }); };
  // cảnh đang chiếu ở thời điểm t: đổi cảnh khi đọc tới bước nằm ở cảnh sau; đề và minh hoạ nằm cùng chỗ ở mọi cảnh nên đứng yên
  function sceneAt(B, t) { let i = 0, at = 0; for (const x of B.seg || []) { if (x.a - .2 > t) break; const n = B.sc.findIndex(z => z.hl.some(y => y.k === x.k && x.k !== "de")); if (n > i) { i = n; at = x.a - .2; } } return [i, at]; }
  function paint(g, B, media, t = -1, T = 12) {
    if (!B.sc) return paint1(g, B, media, t, T);
    if (t < 0) return paint1(g, Object.assign({}, B, B.sc[B.view || 0]), media);
    const [i, at] = sceneAt(B, t), u = i ? Math.min(1, (t - at) / .4) : 1; if (u < 1) g.drawImage(B.sc[i - 1].base, 0, 0, SW * PR, SH * PR);
    paint1(g, Object.assign({}, B, B.sc[i]), media, t, T, u);
  }
  function paint1(g, B, media, t = -1, T = 12, al = 1) {
    g.save(); g.globalAlpha = al; g.drawImage(B.base, 0, 0, SW * PR, SH * PR); g.restore();
    if (media && media.sim && B.pic) { const p = B.pic; g.save(); rr(g, p.x, p.y, p.w, p.h, 22); g.clip(); g.fillStyle = media.sim.bg || "#fff"; g.fillRect(p.x, p.y, p.w, p.h); let ts = t; if (t >= 0 && media.sim.wait) { const e = (B.seg || []).find(x => x.k === "de"); ts = Math.max(0, t - (e ? e.b - .3 : 2)); } /* đọc xong đề mới chạy, khỏi lộ đáp án */ media.sim.draw(g, p.x, p.y, p.w, p.h, t >= 0 ? ts : media.pt ?? 4.5); g.restore(); }
    else if (media && B.pic) {
      const e = media.el, mw = e.videoWidth || e.naturalWidth || e.width, mh = e.videoHeight || e.naturalHeight || e.height, p = B.pic;
      // sơ đồ: thấy trọn hình; tranh/clip: phủ kín khung
      let k = media.fit ? Math.min(p.w / mw, p.h / mh) * .96 : Math.max(p.w / mw, p.h / mh);
      if (!media.fit && !media.video && t >= 0) k *= 1.03 - .03 * Math.cos(2 * Math.PI * t / T);
      if (media.fit) { g.save(); rr(g, p.x, p.y, p.w, p.h, 22); g.clip(); g.fillStyle = "#fff"; g.fillRect(p.x, p.y, p.w, p.h); g.drawImage(e, p.x + (p.w - mw * k) / 2, p.y + (p.h - mh * k) / 2, mw * k, mh * k); g.restore(); }
      else { // ảnh thật: mép mờ dần, hoà vào nền
        const W = Math.round(p.w), H = Math.round(p.h);
        if (!mix || mix.W !== W || mix.H !== H) { const c = document.createElement("canvas"), m = document.createElement("canvas"); c.width = m.width = W; c.height = m.height = H; const q = m.getContext("2d"), e1 = 46;
          q.fillStyle = "#000"; q.fillRect(0, 0, W, H); q.globalCompositeOperation = "destination-in";
          for (const [x1, y1] of [[W, 0], [0, H]]) { const gr = q.createLinearGradient(0, 0, x1, y1), z = e1 / (x1 || y1); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(z, "#000"); gr.addColorStop(1 - z, "#000"); gr.addColorStop(1, "rgba(0,0,0,0)"); q.fillStyle = gr; q.fillRect(0, 0, W, H); }
          mix = { W, H, c, m }; }
        const q = mix.c.getContext("2d"); q.globalCompositeOperation = "copy"; q.drawImage(e, (W - mw * k) / 2, (H - mh * k) / 2, mw * k, mh * k); q.globalCompositeOperation = "destination-in"; q.drawImage(mix.m, 0, 0); g.drawImage(mix.c, p.x, p.y);
      }
      if (media.showLab && media.ann) drawAnn(g, media.ann, p, t);
      else for (const l of (media.showLab && media.lab) || []) { const b = labBox(g, l, p); g.save(); g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 8; g.fillStyle = "#fff6d6"; rr(g, b.x, b.y, b.w, b.h, b.h / 2); g.fill(); g.shadowBlur = 0; g.lineWidth = 3; g.strokeStyle = "#d9a400"; g.stroke(); g.fillStyle = /\?/.test(l.t) ? "#d8141c" : "#0b2f73"; g.font = labFont; g.textBaseline = "middle"; g.fillText(l.t, b.x + 17, b.y + b.h / 2 + 2); g.restore(); }
    }
    if (t >= 0 && B.hl.length) {
      let d = (T - 1) / B.hl.length, n = Math.floor((t - .3) / d), u = (t - .3) - n * d;
      if (B.seg) { const s = B.seg.find(x => t >= x.a && t < x.b); n = s ? B.hl.findIndex(x => x.k === s.k) : -1; if (s) { d = s.b - s.a; u = t - s.a; } }
      if (n >= 0 && n < B.hl.length) { let b = B.hl[n]; if (b.k === "de" && B.pic && media && media.sim && media.sim.mau === "hinhde" && media.sim.nguon !== "loigiai") { const p = B.pic, x = Math.min(b.x, p.x - 8), y = Math.min(b.y, p.y - 8); b = { x, y, w: Math.max(b.x + b.w, p.x + p.w + 8) - x, h: Math.max(b.y + b.h, p.y + p.h + 8) - y }; } g.save(); g.globalAlpha = Math.max(0, Math.min(1, u / .25, (d - u) / .25)); g.strokeStyle = "#ff9d00"; g.lineWidth = 8; g.shadowColor = "#ffb52c"; g.shadowBlur = 24; rr(g, b.x, b.y, b.w, b.h, Math.min(30, b.h / 2)); g.stroke(); g.restore(); }
    }
  }
  // lời đọc → các đoạn gắn với từng khung; thời gian chia theo độ dài lời
  const LDK = { "đề": "de", "phân tích": "pt", "dữ kiện": "dk", "kết luận": "kl" };
  function speech(ld) { return ld.map(x => { const m = /^\s*(Đề|Phân tích|Dữ kiện|Kết luận|Bước\s*(\d+))\s*:\s*(.+)$/i.exec(x); return m ? { k: m[2] ? "lg" + (m[2] - 1) : LDK[m[1].toLowerCase()], t: m[3].trim() } : { k: "", t: x }; }).filter(x => x.t); }
  function pcm(b64) { const s = atob(b64), n = s.length >> 1, f = new Float32Array(n); for (let i = 0; i < n; i++) { const v = s.charCodeAt(2 * i) | s.charCodeAt(2 * i + 1) << 8; f[i] = (v > 32767 ? v - 65536 : v) / 32768; } return f; }
  // canh từng đoạn lời theo chỗ ngắt thật trong giọng đọc, rồi chèn khoảng nghỉ để kịp đọc chữ trên màn hình
  function align(f, rate, seg, need) {
    const w = Math.round(rate * .02), n = Math.floor(f.length / w), e = new Float32Array(n); let mx = 0; for (let i = 0; i < n; i++) { let s = 0; for (let j = i * w; j < (i + 1) * w; j += 4) s = Math.max(s, Math.abs(f[j])); e[i] = s; mx = Math.max(mx, s); }
    const sil = []; for (let i = 0; i < n;) { if (e[i] > mx * .03) { i++; continue; } let j = i; while (j < n && e[j] <= mx * .03) j++; if (j - i >= 12 && i > 0 && j < n) sil.push({ m: (i + j) / 2 * w, len: (j - i) * w / rate }); i = j; }
    const L = seg.reduce((a, x) => a + x.t.length + 12, 0), cut = []; let acc = 0, prev = 0;
    for (let i = 0; i < seg.length - 1; i++) { acc += seg[i].t.length + 12; const p = f.length * acc / L, tol = Math.max(1.5, Math.min(5, f.length / rate * .06)) * rate; const c = sil.filter(z => Math.abs(z.m - p) < tol && z.m > prev + rate * .6).sort((a, b) => (b.len - Math.abs(b.m - p) / rate * .12) - (a.len - Math.abs(a.m - p) / rate * .12))[0]; const m = Math.round(c ? c.m : Math.max(p, prev + rate * .6)); cut.push({ m, ok: !!c }); prev = m; }
    const parts = [], seg2 = []; let at = 0, from = 0; seg.forEach((x, i) => { const to = i < cut.length ? cut[i].m : f.length, d = (to - from) / rate, gap = i < cut.length && !cut[i].ok ? 0 : Math.max(.6, Math.min(5, (need[x.k] || 0) - d)); parts.push(f.subarray(from, to), new Float32Array(Math.round(gap * rate))); seg2.push({ k: x.k, a: at + .5, b: at + d + gap + .5 }); at += d + gap; from = to; });
    const out = new Float32Array(parts.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of parts) { out.set(x, o); o += x.length; } return { f: out, times: seg2 };
  }
  async function record(B, media, onT, voice) {
    const c = document.createElement("canvas"); c.width = SW * PR; c.height = SH * PR; const g = c.getContext("2d", { alpha: false });
    const v = media && media.video ? media.el : null, D = v && isFinite(v.duration) && v.duration > 1 ? v.duration : 0;
    const T = voice ? voice.f.length / voice.rate + 1.8 : D ? D * Math.max(1, Math.ceil(12 / D - .05)) : Math.max(12, B.sc ? allKeys(B).length * 4 : B.hl.length * 2.2);
    if (voice) B.seg = voice.times; else B.seg = B.sc ? autoSeg(B, T) : null;
    paint(g, B, media, 0, T); const st = c.captureStream(30); let ac, ds, src;
    if (voice) { ac = new AudioContext(); await ac.resume().catch(() => {}); if (ac.state !== "running") throw Error("Trình duyệt chặn âm thanh. Bấm Tạo video lần nữa."); ds = ac.createMediaStreamDestination(); const bf = ac.createBuffer(1, voice.f.length, voice.rate); bf.copyToChannel(voice.f, 0); src = ac.createBufferSource(); src.buffer = bf; src.connect(ds); st.addTrack(ds.stream.getAudioTracks()[0]); }
    if (v) { v.loop = true; v.currentTime = 0;
      try { ac = ac || new AudioContext(); const s2 = v.captureStream ? v.captureStream() : null, a = s2 && s2.getAudioTracks()[0]; if (a) { const g2 = ac.createGain(); g2.gain.value = voice ? .15 : 1; ac.createMediaStreamSource(new MediaStream([a])).connect(g2); if (!ds) { ds = ac.createMediaStreamDestination(); st.addTrack(ds.stream.getAudioTracks()[0]); } g2.connect(ds); } } catch {}
      await v.play().catch(() => {}); }
    const au = st.getAudioTracks().length > 0;
    const mime = (au ? ["video/mp4;codecs=avc1.4D0028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"] : ["video/mp4;codecs=avc1.4D0028", "video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"]).find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(st, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 4e6 }), ch = [];
    rec.ondataavailable = e => e.data.size && ch.push(e.data); const done = new Promise((r, j) => { rec.onstop = r; rec.onerror = e => j(e.error || Error("Trình duyệt không ghi được video.")); });
    rec.start(1000); const t0 = performance.now(); if (src) src.start(ac.currentTime + .5);
    await new Promise(res => { const f = () => { const t = (performance.now() - t0) / 1000; paint(g, B, media, Math.min(t, T), T); onT(t, T); t < T ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
    rec.stop(); await done; st.getTracks().forEach(x => x.stop()); if (ac) ac.close(); if (v) v.pause();
    return new Blob(ch, { type: rec.mimeType || mime });
  }
  function open(api) {
    A = api; css(); css2();
    if (A.gem) { // giữ Shift: chép prompt tranh + mở Gemini ngay
      copyText(picPrompt()); try { A.gem.location.href = GEM; } catch {}
      A.toast && A.toast("✅ Đã chép prompt tranh – dán vào Gemini, rồi đem tranh về nút 🎬 để ghép."); return;
    }
    let media = null, B = null, busy = false, dead = false;
    const box = document.createElement("div"); box.className = "vdWrap";
    const op = (v, t) => `<option value="${v}">${t}</option>`, sel = (p, l, o) => `<label class="igFl">${l}<select data-p="${p}">${o.map(x => op(...x)).join("")}</select></label>`;
    box.innerHTML = `<div class="vdBox igBox"><div class="vdTop"><h3>🎬 Video${A.no ? " – Câu " + A.no : ""}</h3><button class="btn sm ghost" data-p="x">✕ Đóng</button></div>
      <div class="igOpt">${sel("mon", "Môn", [["ly", "Vật lý"], ["toan", "Toán"]])}${sel("kind", "Minh hoạ", [["sim", "Mô phỏng"], ["photo", "Ảnh thật + vectơ (có phí)"], ["clip", "Clip + vectơ (khoảng 1 USD)"], ["dia", "Sơ đồ"]])}${sel("fmt", "Khổ", [["doc", "Dọc 9:16"], ["ngang", "Ngang 16:9"]])}${sel("voice", "Giọng đọc", [["Charon", "Thầy (nam)"], ["Kore", "Cô (nữ)"], ["", "Không đọc"]])}${sel("tone", "Kiểu giảng", [["vui", "Vui, hài hước"], ["nghiem", "Nghiêm túc"]])}${sel("lg", "Lời giải", [["full", "Đầy đủ"], ["short", "Gọn 1 trang"]])}</div>
      <div class="igAuto"><button class="btn primary" data-p="auto">⚡ Làm tự động</button></div>
      <div class="igMsg" role="status"></div>
      <canvas class="igPrev" width="${SW * PR}" height="${SH * PR}"></canvas>
      <div class="vdCtl" style="justify-content:center"><button class="btn sm" data-p="pg" hidden></button><button class="btn sm primary" data-p="vid">🎬 Tạo video</button><button class="btn sm" data-p="png">🖼 Tải ảnh PNG</button></div>
      <details class="igMan igSim"><summary>🧪 Sửa mô phỏng</summary>
        <label class="igFl">Mẫu<select data-s="mau"></select></label><div class="igFs"></div>
        <label class="igFl">Gợi ý cho AI<input type="text" data-s="hint" maxlength="300" placeholder="Ví dụ: vẽ hai nam châm cùng cực đẩy nhau"></label>
        <div class="vdCtl"><button class="btn sm primary" data-p="sim">▶ Xem</button><button class="btn sm" data-p="simai">🤖 AI điền</button></div></details>
      <details class="igMan"><summary>✏️ Sửa chữ, lời đọc</summary><textarea spellcheck="false" aria-label="Nội dung infographic"></textarea>
        <div class="vdCtl"><button class="btn sm primary" data-p="draw">🔄 Vẽ lại</button><button class="btn sm" data-p="ai">🤖 AI soạn lại</button></div></details>
      <details class="igMan"><summary>🖼 Dùng ảnh, clip của mình</summary>
        <div class="vdCtl"><button class="btn sm" data-p="fl">1. Chép prompt ảnh, mở Flow</button><button class="btn sm" data-p="move">2. Chép prompt chuyển động</button><label class="btn sm primary" style="cursor:pointer">3. ⬆ Tải lên<input type="file" accept="image/*,video/*" hidden></label><button class="btn sm ghost" data-p="nopic" hidden>Bỏ tranh</button></div>
        <p class="muted sm" style="margin:0">Dán vào Flow, tạo xong thì tải về rồi bấm 3. Chỉ cần ảnh tĩnh thì bỏ qua 2.</p>
        <div class="vdCtl"><button class="btn sm ghost" data-p="gpt">ChatGPT</button><button class="btn sm ghost" data-p="pic">Gemini</button><button class="btn sm ghost" data-p="dia">AI vẽ sơ đồ</button><button class="btn sm ghost" data-p="old">Prompt vở ô ly</button></div>
        <label class="sm"><input type="checkbox" data-p="lab" checked> Vẽ vectơ, kích thước, số liệu lên ảnh (kéo để chỉnh, bấm đúp để sửa chữ)</label></details>
      <details class="igMan igKeys"><summary>🔑 Khoá AI</summary><p class="muted sm" style="margin:0 0 6px">Mỗi dòng một khoá, hết lượt thì tự sang khoá sau. Khoá Claude chỉ soạn chữ, giọng đọc cần Gemini.</p>
        <textarea data-k="keys" rows="3" spellcheck="false" autocomplete="off" aria-label="Danh sách khoá AI" style="height:84px;-webkit-text-security:disc"></textarea><div class="vdCtl"><button class="btn sm primary" data-p="ksave">💾 Lưu</button><button class="btn sm" data-p="kchk">Kiểm tra</button><button class="btn sm ghost" data-p="kshow">👁 Hiện</button></div><div class="sm" data-k="out" style="white-space:pre-line"></div></details></div>`;
    document.body.append(box);
    const $ = p => box.querySelector(`[data-p=${p}]`), ta = box.querySelector('textarea[aria-label="Nội dung infographic"]'), kt = box.querySelector("[data-k=keys]"), kout = box.querySelector("[data-k=out]"), cv = box.querySelector("canvas"), msgEl = box.querySelector(".igMsg"), inp = box.querySelector("input[type=file]");
    const msg = (t, bad) => { msgEl.textContent = t; msgEl.classList.toggle("bad", !!bad); };
    const run = async fn => { if (busy) return; busy = true; box.querySelectorAll("button:not([data-p=x]),select").forEach(b => b.disabled = true); inp.disabled = true;
      try { await fn(); } catch (e) { msg("❌ " + e.message, true); } finally { busy = false; inp.disabled = false; box.querySelectorAll("button,select").forEach(b => b.disabled = false); $("nopic").hidden = !media; } };
    try { if (localStorage.getItem("lhm-video-giong") === "nghiem") $("tone").value = "nghiem"; } catch {}
    mon = /to[aá]n/i.test(A.info?.subject || "") ? "toan" : "ly"; $("mon").value = mon;
    let note = ""; try { kt.value = window.LHMAdmin?.keysText?.() || ""; } catch {}
    const useFmt = ng => { setFmt(ng); cv.width = SW * PR; cv.height = SH * PR; cv.classList.toggle("ng", ng); B = null; };
    try { if (localStorage.getItem("lhm-video-kho") === "ngang") $("fmt").value = "ngang"; } catch {} useFmt($("fmt").value === "ngang");
    const readScene = () => { const d = parseText(ta.value); scene = { canh: d.canh.join(" "), dong: d.dong.join(" ") }; };
    const showPg = () => { const n = B && B.sc ? B.sc.length : 0; $("pg").hidden = !n; $("pg").textContent = n ? `Xem phần tiếp theo ▶ (${(B.view || 0) + 1}/${n})` : ""; };
    let labs = [];
    const draw = async () => { msg("Đang dựng khung chữ…"); B = await buildBase(ta.value, media, $("lg").value === "full"); showPg(); if (dead) return; labs = syncLabels(labs, B.nh); if (media) { media.lab = labs; media.showLab = $("lab").checked; } paint(cv.getContext("2d"), B, media);
      if (B.tooLong) msg("⚠️ Nội dung quá dài so với một trang. Hãy rút gọn lời giải ở mục Sửa chữ rồi bấm Vẽ lại.", true);
      else if (B.loose) msg("⚠️ Có công thức chưa đặt trong $…$: " + B.loose.slice(0, 80), true);
      else if (warn && !note) msg("⚠️ " + warn + " Soát lại ở mục Sửa chữ.", true);
      else if (note) msg("⚠️ AI báo: " + note, true);
      else if (B.f < 13) msg("⚠️ Chữ hơi nhỏ. Nên rút gọn lời giải ở mục Sửa chữ.", true);
      else msg(B.hasPic ? media && !media.sim && media.showLab && labs.length ? "Kéo các nhãn trên ảnh vào đúng chỗ, rồi tạo video." : "Soát lại chữ, rồi tạo video." : "Khung đã xong. Thêm tranh để đẹp hơn."); };
    let composed = false;
    let warn = "", edited = false;
    const compose = async () => { composed = false; note = ""; warn = ""; msg("AI đang soạn phân tích, dữ kiện, lời giải…"); let r; for (let i = 0; ; i++) { try { r = await aiText($("lg").value === "full", $("tone").value === "vui"); break; } catch (e) { if (dead) return; const m = String(e.message); if (i >= 2 || /API key|khóa|khoá|permission|invalid.*key/i.test(m)) throw Error("AI chưa soạn được: " + (/quota|exceeded|429/i.test(m) ? "khoá Gemini đã hết hạn mức, thử lại sau ít phút hoặc đổi khoá." : /overload|unavailable|503|high demand/i.test(m) ? "máy chủ Gemini đang quá tải, thử lại sau ít phút." : m.slice(0, 160))); msg(`AI trả lời lỗi, đang thử lại lần ${i + 2}…`); await new Promise(z => setTimeout(z, 2500 * (i + 1))); } } if (dead) return; ta.value = r.text; readScene(); preferFig(); showSim(); composed = true; warn = $("lg").value === "full" ? missing(r.text) : ""; const al = alien(r.text); if (al.length) warn = "Dữ kiện có số không thấy trong đề: " + al.slice(0, 5).join("; ").replace(/\./g, ",") + ". " + warn; if (r.note && !/^\s*ok\b/i.test(r.note)) note = r.note; };
    const drop = () => { if (media && media.url) URL.revokeObjectURL(media.url); media = null; };
    const setFile = async f => { let m; const url = URL.createObjectURL(f);
      if (/^video\//.test(f.type)) { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
        await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(Error("Không mở được clip này.")); setTimeout(() => j(Error("Clip tải quá lâu.")), 20000); }); m = { el: v, video: true, url }; }
      else m = { el: await loadImg(url), url };
      drop(); media = m; await draw();
      const w = m.el.videoWidth || m.el.naturalWidth, hh = m.el.videoHeight || m.el.naturalHeight; if (hh > w * 1.5) msg("⚠️ Hình này rất dọc, có thể là cả tấm infographic hoặc ảnh chụp màn hình. Ở đây chỉ cần bức tranh minh hoạ.", true); };
    // kéo nhãn ngay trên ảnh xem trước
    let grab = null, gA = null; const annHit = (x, y) => { if (!media || media.sim || !media.showLab || !media.ann || !B || !B.pic) return null; const p = B.pic, fs = annFs(p); let best = null; for (const a of media.ann) { const pts = a.loai === "goc" ? [["x", "y"], ["x1", "y1"], ["x2", "y2"]] : a.loai === "nhan" ? ("x2" in a ? [["x2", "y2"]] : []) : [["x1", "y1"], ["x2", "y2"]]; for (const k of pts) { const d = Math.hypot(p.x + a[k[0]] * p.w - x, p.y + a[k[1]] * p.h - y); if (d < 34 && (!best || d < best.d)) best = { a, k: [k], d }; }
        const [lx, ly] = annLab(a, p), w = fs * (.8 + String(a.chu).length * .3); if (!best && Math.abs(x - lx) < w && Math.abs(y - ly) < fs) best = { a, k: ["", "1", "2"].map(i => ["x" + i, "y" + i]).filter(q => q[0] in a), d: 33, all: true }; } return best; };
    const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height]; };
    const hit = (x, y) => media && !media.sim && !media.ann && media.showLab && B && B.pic && [...labs].reverse().find(l => { const b = labBox(cv.getContext("2d"), l, B.pic); return x > b.x - 14 && x < b.x + b.w + 14 && y > b.y - 14 && y < b.y + b.h + 14; });
    cv.addEventListener("touchstart", e => { if (hit(...at(e.touches[0])) || annHit(...at(e.touches[0]))) e.preventDefault(); }, { passive: false });
    cv.addEventListener("pointerdown", e => { if (busy) return; const [x, y] = at(e); gA = annHit(x, y); if (gA) { gA.x = x; gA.y = y; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; } grab = hit(x, y); if (grab) { cv.setPointerCapture(e.pointerId); e.preventDefault(); } });
    cv.addEventListener("pointermove", e => { if (gA) { const [x, y] = at(e), p = B.pic; for (const [i, j] of gA.k) { gA.a[i] += (x - gA.x) / p.w; gA.a[j] += (y - gA.y) / p.h; } gA.x = x; gA.y = y; paint(cv.getContext("2d"), B, media); return; } if (!grab) return; const [x, y] = at(e), p = B.pic; grab.x = Math.max(0, Math.min(1, (x - p.x) / p.w)); grab.y = Math.max(0, Math.min(1, (y - p.y) / p.h)); paint(cv.getContext("2d"), B, media); });
    cv.addEventListener("pointerup", () => { grab = gA = null; }); cv.addEventListener("pointercancel", () => { grab = gA = null; });
    cv.addEventListener("dblclick", e => { const z = annHit(...at(e)); if (!z) return; const v = prompt("Chữ hiện trên hình (để trống là xoá):", z.a.chu); if (v === null) return; if (v.trim()) z.a.chu = v.trim(); else media.ann = media.ann.filter(a => a !== z.a); paint(cv.getContext("2d"), B, media); });
    $("lab").onchange = () => { if (media) { media.showLab = $("lab").checked; if (B) paint(cv.getContext("2d"), B, media); } };
    inp.onchange = () => { const f = inp.files[0]; inp.value = ""; if (f) run(async () => { await setFile(f); if (!dead) await annotate(); }); };
    let vcache = null;
    const stepLen = i => (parseText(ta.value).lg[i] || "").replace(/\\[a-zA-Z]+|[{}$|]/g, "").length;
    const makeVideo = async () => { if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw Error("Trình duyệt này chưa ghi được video. Hãy dùng Chrome bản mới."); if (!B) await draw();
      if (B.loose) throw Error("Có công thức chưa đặt trong $…$: " + B.loose.slice(0, 80) + ". Sửa ở mục Sửa chữ rồi bấm Vẽ lại.");
      const vo = $("voice").value; let voice = null;
      if (vo) { const seg = speech(B.ld), txt = seg.map(x => x.t).join("\n"), tone = $("tone").value, key = vo + tone + txt;
        if (!seg.length) throw Error("Chưa có lời đọc. Bấm “AI soạn lại”, hoặc chọn Không đọc.");
        if (!(window.LHMAdmin?.hasGemini ? window.LHMAdmin.hasGemini() : window.LHMAdmin?.hasAI())) throw Error("Giọng đọc cần khoá Gemini. Nhập khoá ở ⚙ Cài đặt, hoặc chọn Không đọc.");
        if (!vcache || vcache.key !== key) { msg("Đang tạo giọng đọc…"); let a; try { a = await window.LHMAdmin.aiTts(txt, vo, $("lg").value === "full", tone === "vui"); } catch (e) { throw Error("Chưa tạo được giọng đọc (" + String(e.message).slice(0, 140) + "). Thử lại sau, hoặc chọn Không đọc."); } const need = {}; for (const x of B.ld ? seg : []) { const m = /^lg(\d+)$/.exec(x.k); if (m) need[x.k] = stepLen(+m[1]) / 15; } vcache = { key, rate: a.rate, seg, ...align(pcm(a.b64), a.rate, seg, need) }; }
        if (dead) return; voice = vcache; }
      const b = await record(B, media, (t, T) => msg(`Đang ghi ${Math.min(T, t).toFixed(0)}/${T.toFixed(0)} giây. Giữ nguyên trang này, đừng khoá màn hình.`), voice); if (dead) return; if (!b.size) throw Error("Bản ghi trống, thử lại."); msg("✅ Đã tạo xong video. " + (warn ? "⚠️ " + warn : "Soát lại trước khi đăng."), !!warn); A.showResult(b, true, { info: SW * PR + "×" + SH * PR }); };
    // hình TikZ của câu: lấy nét vector đã dựng sẵn (fig/*.svg) hoặc hình TikZJax vừa vẽ, để vẽ lại kiểu Manim
    const TK = /\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, tikzOf = w => String((w === "loigiai" ? A.q.solution : A.q.stem) || "").match(TK) || []; let figOf = "";
    const prepFig = async w => { const L = tikzOf(w).slice(0, 3); if (!L.length) throw Error(w === "de" ? "Đề câu này không có hình TikZ." : "Lời giải câu này không có hình TikZ."); if (figOf === w && SM.fig) return; msg("Đang vẽ lại hình kiểu Manim…");
      const host = document.createElement("div"); host.style.cssText = "position:absolute;left:0;top:0;width:1600px;visibility:hidden;pointer-events:none"; document.body.append(host);
      try { const out = []; for (const code of L) { host.innerHTML = ""; const bx = document.createElement("div"); host.append(bx); await A.renderInto(bx, code); let svg = null, img = null;
          for (let i = 0; i < 160 && !svg; i++) { img = bx.querySelector("figure img, img"); if (img) { if (!/\.svg(\?|$)/i.test(img.src)) throw Error("Hình này là ảnh chụp sẵn, không vẽ lại được kiểu Manim."); const tx = await (await fetch(img.src)).text(); bx.innerHTML = tx.replace(/<\?xml[^>]*>/, "").replace(/<!DOCTYPE[^>]*>/i, ""); svg = bx.querySelector("svg"); if (!svg) throw Error("Không đọc được hình TikZ."); break; }
            if (bx.querySelector(".missing")) throw Error("Mã TikZ của câu này có lỗi, chưa vẽ được."); const s = bx.querySelector("svg:not(.tikzjax-loader svg)"); if (s && !bx.querySelector(".tikzjax-loading") && s.querySelector("path,text,use")) { svg = s; try { await document.fonts.ready; } catch {} break; } await new Promise(r => setTimeout(r, 250)); }
          if (!svg) throw Error("Vẽ hình TikZ quá lâu, thử lại."); out.push(SM.parseFig(svg)); }
        if (dead) throw Error("Đã đóng."); SM.fig = out; figOf = w; } finally { host.remove(); } };
    // câu có hình TikZ trong đề: mặc định dùng chính hình đó, vẽ lại kiểu Manim (chính xác hơn mẫu do AI chọn)
    let altSim = ""; const preferFig = () => { if (SM && tikzOf("de").length) { const o = parseText(ta.value).sim; altSim = o.length && SM.parse(o).mau !== "hinhde" ? o.join("\n") : ""; if (o.length && SM.parse(o).mau === "tamthuc") { try { SM.make(SM.parse(o)); return; } catch {} } setSim("mau: hinhde\nnguon: de"); } };
    // mô phỏng: AI chọn mẫu + số liệu (mục [MÔ PHỎNG]), web tính và vẽ
    const drawSim = async () => { const d = parseText(ta.value).sim; if (!d.length || !window.LHMSim) throw Error("Chưa có mẫu mô phỏng hợp với câu này. Hãy chọn Ảnh thật, Sơ đồ, hoặc mở “🧪 Sửa mô phỏng” rồi tự chọn.");
      const pr0 = window.LHMSim.parse(d); if (pr0.mau === "hinhde") await prepFig(pr0.nguon === "loigiai" ? "loigiai" : "de");
      const sim = window.LHMSim.make(pr0); drop(); media = { sim, fit: true }; await draw(); if (!dead && !B.tooLong) msg("🧪 " + sim.name + ". Soát số liệu trên mô phỏng, rồi tạo video."); };
    // bảng chọn mẫu + ô số, đồng bộ hai chiều với mục [MÔ PHỎNG]
    const SM = window.LHMSim, sSel = box.querySelector('[data-s=mau]'), sFs = box.querySelector(".igFs"), sHint = box.querySelector('[data-s=hint]');
    const fillMau = () => { if (!SM) return; const both = ["hinhde", "dothi", "tudo"], K = Object.keys(SM.FIELDS), inT = k => TOAN.includes(k) || both.includes(k), inL = k => k !== "tamthuc", me = K.filter(mon === "toan" ? inT : inL), ot = K.filter(k => !me.includes(k)), o = k => `<option value="${k}">${h(SM.NAMES[k])}</option>`; sSel.innerHTML = '<option value="">(chưa chọn)</option>' + me.map(o).join("") + `<optgroup label="Môn khác">${ot.map(o).join("")}</optgroup>`; }; fillMau();
    const rawSim = () => { const o = {}; for (const l of parseText(ta.value).sim) { const m = /^\s*([^:=]+?)\s*[:=]\s*(.*?)\s*$/.exec(l); if (m) o[/^m(ẫ|a)u$/i.test(m[1]) ? "mau" : m[1]] = m[2]; } return o; };
    const setSim = lines => { const t = ta.value.replace(/\n*\[MÔ PHỎNG\][ \t]*(?:\n(?!\s*\[[^\]\n]+\]\s*(?:\n|$)).*)*/, "").replace(/\s+$/, ""); ta.value = t + "\n[MÔ PHỎNG]\n" + lines + "\n"; };
    const showSim = () => { if (!SM) return; const v = rawSim(), F = SM.FIELDS[v.mau]; sSel.value = F ? v.mau : ""; sFs.innerHTML = (F || []).map(([k, l, op]) => `<label class="igFl">${h(l)}${op ? `<select data-f="${k}">${op.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${h(a)}"${a === v[k] ? " selected" : ""}>${h(b)}</option>`; }).join("")}</select>` : `<input type="text" data-f="${k}" value="${h(v[k] ?? "")}"${SM.TXT.has(k) ? "" : ' inputmode="decimal"'} autocomplete="off">`}</label>`).join(""); };
    const pushSim = () => { const o = { mau: sSel.value }; sFs.querySelectorAll("[data-f]").forEach(e => { if (e.value.trim()) o[e.dataset.f] = e.value.trim(); }); setSim(simLines(o)); };
    let sT = null;
    const liveSim = () => { clearTimeout(sT); sT = setTimeout(() => { if (dead || busy || !media || !media.sim) return; const q0 = SM.parse(parseText(ta.value).sim); if (q0.mau === "hinhde") return run(drawSim); try { media.sim = SM.make(SM.parse(parseText(ta.value).sim)); msg("🧪 " + media.sim.name + ". Soát số liệu, rồi tạo video."); } catch (e) { msg("⚠️ " + e.message, true); } }, 350); };
    sSel.onchange = () => { setSim(simLines({ mau: sSel.value })); showSim(); pushSim(); liveSim(); };
    sFs.addEventListener("input", () => { pushSim(); liveSim(); }); ta.addEventListener("change", () => { showSim(); }); ta.addEventListener("input", () => { edited = true; });
    const fillSim = async () => { if (!SM) throw Error("Chưa tải được bộ mô phỏng, hãy tải lại trang."); if (!window.LHMAdmin?.hasAI()) throw Error("Cần khoá Gemini để AI điền. Không có khoá thì tự chọn mẫu và điền số."); msg("AI đang chọn mẫu và điền số…"); setSim(await aiSim(sHint.value.trim(), parseText(ta.value).sim.join(", "))); showSim(); await drawSim(); };
    const live = setInterval(() => { if (dead) return clearInterval(live); if (media && media.sim && B && B.pic && !busy && !document.hidden) { media.pt = performance.now() / 1000; paint(cv.getContext("2d"), B, media); } }, 50);
    const drawDia = async () => { msg("AI đang vẽ sơ đồ…"); const s = await window.LHMAdmin.aiDiagram(A.src || A.q.stem, (isWide() ? "Khổ ngang rất rộng, viewBox 0 0 900 340, hình trải kín khung." : "viewBox 0 0 600 480, hình trải kín khung.") + " Không ghi đáp số, không khoanh đáp án. Chữ cỡ 26–32, nét đậm 4, nhãn không chồng nhau. Đồ thị phải đúng dạng hàm: tỉ lệ thuận là ĐƯỜNG THẲNG qua gốc toạ độ, không vẽ cong."); const im = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(cropSvg(typeof s === "string" ? s : s.svg))); drop(); media = { el: im, fit: true }; await draw(); };
    const toBlob = async x => (await fetch(`data:${x.mime};base64,${x.b64}`)).blob();
    const placeBy = pl => { if (!B.pic) return; const W = media.el.videoWidth || media.el.naturalWidth, H = media.el.videoHeight || media.el.naturalHeight, p = B.pic, k = media.fit ? Math.min(p.w / W, p.h / H) * .96 : Math.max(p.w / W, p.h / H);
        for (const n of Array.isArray(pl.nhan) ? pl.nhan : []) { const l = labs.find(o => o.t === unTex(n.t)); if (l && isFinite(n.x) && isFinite(n.y)) { l.x = Math.max(0, Math.min(1, (n.x * W * k - (W * k - p.w) / 2) / p.w)); l.y = Math.max(0, Math.min(1, (n.y * H * k - (H * k - p.h) / 2) / p.h)); } }
        paint(cv.getContext("2d"), B, media); };
    const annBy = pl => { if (!B || !B.pic || !media || media.sim || !pl || !Array.isArray(pl.ve)) return; const W = media.el.videoWidth || media.el.naturalWidth, H = media.el.videoHeight || media.el.naturalHeight, p = B.pic, k = Math.max(p.w / W, p.h / H), fx = v => (v * W * k - (W * k - p.w) / 2) / p.w, fy = v => (v * H * k - (H * k - p.h) / 2) / p.h, c = v => Math.max(.03, Math.min(.97, v));
        media.ann = pl.ve.filter(annOk).map(annNum).filter(Boolean).slice(0, 7).map(a => { for (const q in a) if (/^x/.test(q)) a[q] = c(fx(a[q])); else if (/^y/.test(q)) a[q] = c(fy(a[q])); return a; }); paint(cv.getContext("2d"), B, media); };
    // ảnh/clip tự tải lên: AI vẽ vectơ, số liệu và soát có đúng đề không
    const annotate = async () => { if (!window.LHMAdmin?.hasAI() || !B || !B.pic) return; msg("AI đang vẽ vectơ, số liệu lên ảnh…"); let pl = null; try { pl = await aiAnn(media.el); } catch {} if (dead) return; if (!pl) return msg("⚠️ AI chưa vẽ được số liệu lên ảnh. Vẫn tạo được video với ảnh này.", true); annBy(pl); if (pl.loi) msg("⚠️ Ảnh có thể không đúng đề này: " + pl.loi, true); else msg("Kéo mũi tên, số liệu cho khớp ảnh nếu cần, rồi bấm Tạo video."); };
    const auto = async () => {
      let kind = $("kind").value;
      if (!window.LHMAdmin?.hasAI()) throw Error("Chưa có khoá Gemini. Nhập ở mục 🔑 Khoá AI ở dưới.");
      if (kind === "photo" || kind === "clip") { if (!composed && !edited) await compose(); if (dead) return; readScene(); if (noPhoto()) kind = "sim"; } // không tốn tiền cho ảnh vô nghĩa
      if (kind === "clip" && !confirm("Google sẽ tính phí khoảng 1 USD vào khoá Gemini của Thầy cho mỗi clip. Tiếp tục?")) return;
      if (!composed && (!edited || confirm("AI chưa soạn được câu này. Cho AI soạn lại? Phần chữ Thầy vừa sửa sẽ bị thay."))) await compose(); if (dead) return;
      if (note) { await draw(); msg("⚠️ AI thấy đề hoặc lời giải có vấn đề: " + note + " Sửa chữ rồi bấm Làm tự động lại.", true); note = ""; return; } // dừng trước khi tốn tiền
      if ($("voice").value && !speech(parseText(ta.value).ld).length) throw Error("Chưa có lời đọc. Bấm “AI soạn lại”, hoặc chọn Không đọc."); // kiểm tra trước khi tốn tiền tạo ảnh
      // mô phỏng là bắt buộc: thiếu mẫu hoặc thiếu số thì nhờ AI chọn lại, vẫn không được thì dựng mô hình tự do, cuối cùng mới dùng sơ đồ
      let noSim = false;
      if (kind === "sim") {
        let err = ""; const cur = () => parseText(ta.value).sim, tryMake = () => { try { if (SM.parse(cur()).mau === "hinhde") return true; SM.make(SM.parse(cur())); return true; } catch (e) { err = e.message; return false; } };
        let okSim = tryMake(); for (const hint of okSim ? [] : [`Lần trước lỗi: ${err}. Chọn lại mẫu ĐÚNG hiện tượng; đề không cho số thì chọn số điển hình và thêm minhhoa: 1.`, "Dùng mẫu tudo để dựng mô hình động thể hiện đúng hiện tượng của câu."]) { msg("AI đang dựng mô phỏng…"); try { setSim(await aiSim(hint, cur().join(", "))); showSim(); } catch {} if (dead) return; if (okSim = tryMake()) break; }
        if (okSim && SM.parse(cur()).mau === "hinhde") { try { await drawSim(); if (dead || B.tooLong) return; return await makeVideo(); } catch (e) { if (B && media && media.sim) throw e; // hình không vẽ lại được (ảnh chụp sẵn, mã lỗi): dùng mô phỏng do AI chọn
            msg("AI đang dựng mô phỏng…"); try { let ok = false; if (altSim) try { SM.make(SM.parse(altSim.split("\n"))); ok = true; } catch {} setSim(ok ? altSim : await aiSim("Dùng mẫu đúng hiện tượng, không dùng hinhde.", "")); showSim(); } catch {} if (dead) return; okSim = SM.parse(cur()).mau !== "hinhde" && tryMake(); } }
        if (okSim) { await drawSim(); if (dead || B.tooLong) return;
          msg("AI đang soát mô phỏng…"); const c = document.createElement("canvas"); c.width = 1040; c.height = 460; const q = c.getContext("2d"); q.fillStyle = "#fff"; q.fillRect(0, 0, 1040, 460); media.sim.draw(q, 0, 0, 1040, 460, 4.6); let v = null; try { v = await aiPlace(c, []); } catch {} if (dead) return;
          if (v && v.loi) return msg("⚠️ Mô phỏng có thể chưa đúng: " + v.loi + " Sửa ở mục Sửa mô phỏng, hoặc bấm Tạo video nếu thấy ổn.", true); return makeVideo(); }
        noSim = true;
      }
      if (kind === "dia" || noSim) { await drawDia(); if (dead || B.tooLong) return; msg("AI đang soát sơ đồ…"); let r = null; try { r = await aiPlace(media.el, B.nh); } catch {} if (dead) return;
        if (r) placeBy(r); if (r && r.loi) return msg("⚠️ Sơ đồ có thể sai: " + r.loi + " Bấm Làm tự động để vẽ lại, hoặc Tạo video nếu thấy ổn.", true); return makeVideo(); }
      msg("Đang tạo ảnh thật… (khoảng nửa phút)"); const ph = await toBlob(await window.LHMAdmin.aiPhoto(picPrompt(kind === "clip"), kind === "clip" || isWide() ? "16:9" : "5:4")); if (dead) return;
      await setFile(ph); if (dead) return;
      const im = media.el, tooLong = B.tooLong; let pl = null;
      msg("AI đang soát ảnh, vẽ vectơ và số liệu…"); try { pl = await aiAnn(im); } catch {} if (dead) return;
      const place = () => pl && annBy(pl);
      place();
      if (tooLong) return msg("⚠️ Lời giải quá dài so với một trang. Rút gọn ở mục Sửa chữ, bấm Vẽ lại rồi Tạo video.", true);
      if (pl && pl.loi) return msg("⚠️ Ảnh có thể chưa đúng: " + pl.loi + " Bấm Làm tự động để tạo ảnh khác (tính phí thêm), hoặc Tạo video nếu thấy ổn.", true);
      if (kind === "clip") { msg("Đang làm ảnh chuyển động… (có thể vài phút, giữ nguyên trang này)");
        let cl; try { cl = await toBlob(await window.LHMAdmin.aiClip(movePrompt(), ph)); } catch (e) { throw Error(e.message + " Ảnh vẫn còn, bấm Tạo video để dùng ảnh tĩnh."); }
        if (dead) return; await setFile(cl); place(); }
      if (!dead) await makeVideo();
    };
    // ChatGPT nhận nội dung qua link (?q=); Gemini và Flow không nhận nên phải dán. Luôn chép kèm để phòng khi link không điền được
    const simInstead = () => run(async () => { try { await drawSim(); } catch { msg("AI đang dựng hoạt cảnh…"); setSim(await aiSim("Chọn mẫu động đúng nội dung câu này.", "")); showSim(); await drawSim(); } if (!dead) msg("Câu này không có cảnh thật để chụp nên không cần tạo ảnh. Web đã dựng hoạt cảnh, bấm 🎬 Tạo video."); });
    const goGpt = () => { const t = picPrompt(), u = GPT + "?q=" + encodeURIComponent(t), ok = u.length < 7500; window.open(ok ? u : GPT, "_blank", "noopener"); copyText(t);
      msg(ok ? "✅ ChatGPT đã mở với nội dung điền sẵn, chỉ cần bấm gửi. Nếu ô trống thì nhấn Ctrl+V. Có ảnh thì tải về rồi bấm nút số 3." : "✅ Đề dài nên không điền sẵn được. Nhấn Ctrl+V trong ChatGPT rồi gửi."); };
    const go = async (t, m, u = GEM) => { await copyText(t); window.open(u, "_blank", "noopener"); msg(m); };
    box.addEventListener("click", e => {
      const p = e.target.closest("[data-p]")?.dataset.p; if (!p) return; readScene();
      if (p === "x") { if (busy && !confirm("Đang xử lý, đóng luôn?")) return; dead = true; drop(); box.remove(); }
      else if (p === "kshow") { const on = kt.style.webkitTextSecurity === "disc"; kt.style.webkitTextSecurity = on ? "none" : "disc"; e.target.textContent = on ? "🙈 Ẩn" : "👁 Hiện"; }
      else if (p === "kchk") run(async () => { kout.textContent = "Đang kiểm tra…"; const r = await window.LHMAdmin.checkKeys(kt.value); kout.textContent = r.join("\n") || "Chưa có khoá nào."; });
      else if (p === "ksave") run(async () => { if (!window.LHMAdmin) throw Error("Chưa đăng nhập ADMIN."); let all = false; try { all = await window.LHMAdmin.setGeminiKey(kt.value); } catch (e) { kout.textContent = "⚠️ Đã lưu trên máy này, chưa đồng bộ sang máy khác: " + e.message; return; } kout.textContent = all ? "✅ Đã lưu cho mọi máy (mã hoá bằng mật khẩu ADMIN)." : "✅ Đã lưu trên máy này."; });
      else if (/^(gpt|pic|fl|move)$/.test(p) && noPhoto()) simInstead();
      else if (p === "gpt") goGpt();
      else if (p === "pic") go(picPrompt(), "✅ Đã chép. Dán vào Gemini, tải tranh về rồi bấm nút số 3.");
      else if (p === "fl") go(picPrompt(true), "✅ Đã chép prompt ẢNH. Trong Flow nhấn Ctrl+V rồi gửi. Có ảnh thì quay lại đây bấm nút số 2.", FLOW);
      else if (p === "move") copyText(movePrompt()).then(() => msg("✅ Đã chép prompt CHUYỂN ĐỘNG. Sang tab Flow, đính kèm ảnh vừa tạo rồi nhấn Ctrl+V và gửi. Tải clip về, bấm nút số 3."));
      else if (p === "old") { dead = true; drop(); box.remove(); openOld(); }
      else if (p === "nopic") run(async () => { drop(); await draw(); });
      else if (p === "draw") run(async () => { note = ""; if (media && media.sim) await drawSim(); else await draw(); });
      else if (p === "ai") run(async () => { await compose(); if (media && media.sim) await drawSim(); else await draw(); });
      else if (p === "dia") run(drawDia);
      else if (p === "sim") run(drawSim);
      else if (p === "simai") run(fillSim);
      else if (p === "pg") { if (B && B.sc) { B.view = ((B.view || 0) + 1) % B.sc.length; showPg(); paint(cv.getContext("2d"), B, media); } }
      else if (p === "auto") run(auto);
      else if (p === "png") run(async () => { if (!B) await draw(); const keep = B.view; for (const n of B.sc ? B.sc.map((x, i) => i + 1) : [0]) { if (n) B.view = n - 1; const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; paint(c.getContext("2d"), B, media); const b = await new Promise(r => c.toBlob(r, "image/png")); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `Infographic cau ${A.no || 1}${n ? " phan " + n : ""}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); await new Promise(r => setTimeout(r, 400)); } B.view = keep; msg(B.sc ? `✅ Đã tải ${B.sc.length} ảnh.` : "✅ Đã tải ảnh."); });
      else if (p === "vid") run(async () => { // chưa soạn xong hoặc chưa có hình động: chạy trọn quy trình thay vì báo thiếu
        const kd = $("kind").value; if (window.LHMAdmin?.hasAI() && !media && kd === "sim") return auto();
        if (window.LHMAdmin?.hasAI() && $("voice").value && !speech(parseText(ta.value).ld).length && !edited) { await compose(); if (dead) return; if (media && media.sim) await drawSim(); else await draw(); }
        return makeVideo(); });
    });
    $("fmt").onchange = () => { const v = $("fmt").value; try { localStorage.setItem("lhm-video-kho", v); } catch {} useFmt(v === "ngang"); run(async () => { if (media && media.sim) await drawSim(); else await draw(); }); };
    $("mon").onchange = () => { mon = $("mon").value; fillMau(); run(async () => { if (window.LHMAdmin?.hasAI() && (!edited || confirm("AI soạn lại theo môn mới? Phần chữ Thầy vừa sửa sẽ bị thay."))) await compose(); showSim(); if (media && media.sim) await drawSim(); else await draw(); }); };
    $("tone").onchange = () => { try { localStorage.setItem("lhm-video-giong", $("tone").value); } catch {} run(async () => { if (!window.LHMAdmin?.hasAI()) return; if (edited && !confirm("AI soạn lại lời giảng theo kiểu mới? Phần chữ Thầy vừa sửa sẽ bị thay.")) return; await compose(); if (media && media.sim) await drawSim(); else await draw(); }); };
    $("lg").onchange = () => run(async () => { if (window.LHMAdmin?.hasAI()) await compose(); if (media && media.sim) await drawSim(); else await draw(); });
    if (SM) SM.fig = null; ta.value = draftText(); readScene(); preferFig(); showSim();
    run(async () => { let e1 = ""; if (window.LHMAdmin?.hasAI()) { try { await compose(); } catch (e) { e1 = e.message; } } if (dead) return; await draw(); if (e1) msg("⚠️ " + e1 + " Đang tạm dùng lời giải gốc, bấm ⚡ Làm tự động để thử lại.", true); });
  }
  function openOld() {
    let kind = "video";
    const box = document.createElement("div"); box.className = "vdWrap";
    box.innerHTML = `<div class="vdBox"><div class="vdTop"><h3>📋 Prompt Gemini${A.no ? " – Câu " + A.no : ""}</h3><button class="btn sm ghost" data-p="x">✕ Đóng</button></div>
      <div class="vdCtl"><select data-p="k"><option value="video">🎬 Video vở ô ly (V110)</option><option value="ig">🖼 Infographic vở ô ly (V108)</option></select>
      <button class="btn sm primary" data-p="go">✨ Chép &amp; mở Gemini</button><button class="btn sm" data-p="copy">📋 Chỉ chép</button></div>
      <p class="muted sm" style="margin:6px 0">Bấm <b>Chép &amp; mở Gemini</b>, rồi dán (Ctrl+V) vào Gemini và gửi. Muốn ra video thì chọn công cụ <b>Video</b> trong Gemini (nếu tài khoản có).</p>
      <textarea style="width:100%;height:55vh;font:13px/1.45 ui-monospace,Consolas,monospace" spellcheck="false"></textarea></div>`;
    document.body.append(box);
    const ta = box.querySelector("textarea"), cb = box.querySelector("[data-p=copy]"), gb = box.querySelector("[data-p=go]");
    const copy = async () => { try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); document.execCommand("copy"); } cb.textContent = "✅ Đã chép"; };
    const fill = () => { ta.value = buildPrompt(kind); cb.textContent = "📋 Chỉ chép"; copy(); };
    box.querySelector("[data-p=k]").onchange = e => { kind = e.target.value; fill(); };
    box.addEventListener("click", e => {
      const p = e.target.closest("[data-p]")?.dataset.p;
      if (p === "x") box.remove();
      else if (p === "copy") copy();
      else if (p === "go") { window.open("https://gemini.google.com/app", "_blank", "noopener"); copy(); gb.textContent = "✅ Đã chép – dán vào Gemini"; }
    });
    fill();
  }
  window.LHMVideo = { open };
})();
