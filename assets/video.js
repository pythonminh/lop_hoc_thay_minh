/* video.js — chỉ tạo prompt bài giảng cho một câu rồi gửi sang Gemini (ADMIN).
   Đã bỏ phần dựng/ghi video trong trình duyệt vì quá chậm; Gemini tự dựng video/infographic. */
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
  // ---- kiểu "infographic sinh động": 1 trang cố định, chỉ khung tranh minh hoạ chuyển động ----
  const P_IG2 = `Vẽ 1 ảnh infographic dọc 9:16 (1080×1920), phong cách poster bài giảng Việt Nam tươi sáng: nền xanh dương chuyển sắc, khung trắng bo góc viền xanh, nhãn mục xanh đậm chữ trắng, công thức nằm trong ô vàng, số liệu quan trọng màu đỏ. Chữ in đậm, rõ dấu tiếng Việt, không viết tay.
BỐ CỤC từ trên xuống:
1. Dải đầu: môn, lớp; dòng lớn: tên bài học; dòng nhỏ: tên tình huống của câu.
2. Hàng một, bên trái: "Đề bài" – nguyên văn đề (và đủ phương án/ý nếu có). Bên phải, chiếm hơn nửa chiều rộng: TRANH MINH HOẠ hoạt hình đúng tình huống của đề, có người/vật thật, gắn vectơ, góc, quãng đường và số liệu đúng đề. Đại lượng cần tìm ghi dấu "?". Câu không có tình huống thực tế thì vẽ hình/đồ thị/sơ đồ của câu.
3. Hàng hai: "Phân tích" (2 ý ngắn, công thức chính) và "Dữ kiện" (mỗi dòng một đại lượng).
4. "Lời giải chi tiết": các bước đánh số tròn 1, 2, 3; tiêu đề bước màu đỏ, phép tính trong ô vàng. Câu đúng/sai: mỗi ý một dòng, ghi Đúng (xanh) hoặc Sai (đỏ) kèm lí do ngắn.
5. "Kết luận": dải vàng, đáp số chữ lớn.
6. Chân trang: Lớp học thầy Minh • Zalo 0946111107. Để trống khoảng 250 px dưới cùng vì Reels/TikTok che phần này.
QUY TẮC: giữ nguyên đề và số liệu, không thêm dữ kiện; tính lại, nếu nguồn sai thì báo rõ thay vì tự sửa. Dấu thập phân là dấu phẩy. Không chép tên, logo của kênh khác. Lời giải dài thì rút gọn câu chữ, không thu nhỏ chữ.`;
  const P_MOVE = `Dùng ảnh infographic đính kèm làm khung hình đầu, tạo video dọc 9:16.
CHỈ khung tranh minh hoạ chuyển động. Mọi thứ còn lại (chữ, công thức, số, khung, nhãn, màu nền) ĐỨNG YÊN tuyệt đối, không biến dạng, không viết lại, không nhấp nháy.
Trong tranh: nhân vật và vật thể chuyển động tự nhiên, đúng chiều và đúng hiện tượng vật lí/toán học của đề dưới đây; mây, cỏ cây lay nhẹ. Vectơ và nhãn số liệu giữ nguyên nội dung.
Máy quay cố định, không zoom, không chuyển cảnh. Khung cuối gần giống khung đầu để lặp liền mạch. Âm thanh: tiếng nền nhẹ hợp cảnh, không lời thoại, không thêm phụ đề.`;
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
    if (kind === "ig2") return "CHỦ ĐỀ: " + topic + "\n\n" + P_IG2 + "\n\n" + data;
    if (kind === "move") return P_MOVE + "\n\nTÌNH HUỐNG CỦA ĐỀ:\n" + plainTex(q.stem);
    const mode = kind === "ig" ? "CHẾ ĐỘ XUẤT: 1 câu · 1 ảnh infographic dọc." : "CHẾ ĐỘ XUẤT: 1 câu · 1 clip dọc riêng, giải theo thứ tự nguồn.";
    return mode + "\nCHỦ ĐỀ: " + topic + "\n\n" + (kind === "ig" ? igPlan(q, ans) : scenePlan(q, ans, L)) + "\n\n" + (kind === "ig" ? P_IG : P_VIDEO) + "\n\n" + data;
  }
  function open(api) {
    A = api; css();
    let kind = "ig2";
    if (A.gem) { // đường nhanh: 1 cú bấm = chép prompt + mở Gemini (giữ Shift khi bấm để bỏ qua bước xem prompt)
      const t = buildPrompt("ig2"), w = A.gem;
      (async () => { try { await navigator.clipboard.writeText(t); } catch { const x = document.createElement("textarea"); x.value = t; document.body.append(x); x.select(); document.execCommand("copy"); x.remove(); } })();
      try { w.location.href = "https://gemini.google.com/app"; } catch {}
      A.toast && A.toast("✅ Đã chép prompt – dán (Ctrl+V) vào Gemini rồi gửi.");
      return;
    }
    const box = document.createElement("div"); box.className = "vdWrap";
    box.innerHTML = `<div class="vdBox"><div class="vdTop"><h3>📋 Prompt Gemini${A.no ? " – Câu " + A.no : ""}</h3><button class="btn sm ghost" data-p="x">✕ Đóng</button></div>
      <div class="vdCtl"><select data-p="k"><option value="ig2">① Ảnh infographic sinh động</option><option value="move">② Làm tranh trong ảnh chuyển động</option><option value="video">🎬 Video vở ô ly (V110)</option><option value="ig">🖼 Infographic vở ô ly (V108)</option></select>
      <button class="btn sm primary" data-p="go">✨ Chép &amp; mở Gemini</button><button class="btn sm" data-p="copy">📋 Chỉ chép</button></div>
      <p class="muted sm" style="margin:6px 0">Bấm <b>Chép &amp; mở Gemini</b>, rồi dán (Ctrl+V) vào Gemini và gửi. Kiểu infographic sinh động làm 2 bước: gửi <b>①</b> để lấy ảnh, soát lại chữ và số; rồi chọn công cụ <b>Video</b> trong Gemini (nếu tài khoản có), đính kèm ảnh đó và gửi <b>②</b>.</p>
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
