/* deon.js — ADMIN: tạo thêm đề ôn cho một bài từ kho bài tập của chính bài đó.
   Số câu chuẩn từng loại (giống tools/gen_de_on.py); chỉ tạo khi đủ TRỌN số câu mọi loại; câu phải có lời giải, không trùng câu đã nằm trong đề ôn nào của bài. */
(function () {
  const TARGET = { "Toán|10": { TN: 12, DS: 4, TLN: 6, TL: 2 }, "Toán|11": { TN: 12, DS: 4, TLN: 6, TL: 2 }, "Toán|12": { TN: 18, DS: 4, TLN: 6, TL: 0 },
    "Vật lý|10": { TN: 18, DS: 4, TLN: 6, TL: 2 }, "Vật lý|11": { TN: 18, DS: 4, TLN: 6, TL: 0 }, "Vật lý|12": { TN: 18, DS: 4, TLN: 6, TL: 0 } };
  const NAMES = { TN: "Phần I. Trắc nghiệm nhiều phương án lựa chọn", DS: "Phần II. Trắc nghiệm đúng sai", TLN: "Phần III. Trắc nghiệm trả lời ngắn", TL: "Phần IV. Tự luận" };
  const MAX = 6; // tối đa số đề ôn của một bài
  const SKIP = /^(lt|pp|khbd)\.tex$/, ON = /^de-on-(\d+)\.tex$/;
  const qtype = b => b.includes("\\choiceTF") ? "DS" : /\\choice\b/.test(b) ? "TN" : b.includes("\\shortans") ? "TLN" : "TL";
  const norm = b => b.replace(/\\dangbt\{[^}]*\}/g, "").replace(/^\s*%.*$/gm, "").replace(/\\loigiai\{[\s\S]*/, "").replace(/[\s$\\{}]+/g, "");
  const blocks = t => [...t.matchAll(/\\begin\{(ex|bt)\}[\s\S]*?\\end\{\1\}/g)].map(m => m[0]);
  const dang = b => (/\\dangbt\{([^}]*)\}/.exec(b) || [, ""])[1].trim();
  const level = b => (/^%\s*Mức:\s*(\w+)/m.exec(b) || [, ""])[1];
  function rngOf(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pick(pool, need, rnd) {
    const g = new Map(); for (const it of pool) { const k = dang(it.b); if (!g.has(k)) g.set(k, []); g.get(k).push(it); }
    for (const a of g.values()) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } a.sort((x, y) => level(x.b).localeCompare(level(y.b))); }
    const keys = [...g.keys()]; for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
    const out = [];
    while (out.length < need && keys.some(k => g.get(k).length)) for (const k of keys) { const a = g.get(k); if (a.length && out.length < need) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); }
    return out;
  }
  const dir = p => p.slice(0, p.lastIndexOf("/"));
  // files: các tệp cùng thư mục (manifest), texts: Map path -> nội dung. Trả về kế hoạch.
  function plan(path, subject, grade, files, texts) {
    const tg = TARGET[subject + "|" + (/\d+/.exec(grade) || [""])[0]]; if (!tg) return null;
    const d = dir(path), sib = files.filter(x => dir(x.path) === d), base = x => x.path.split("/").pop();
    const ons = sib.filter(x => ON.test(base(x))), used = new Set();
    for (const x of ons) for (const b of blocks(texts.get(x.path) || "")) used.add(norm(b));
    const pool = { TN: [], DS: [], TLN: [], TL: [] };
    for (const x of sib) { const n = base(x); if (!/\.tex$/.test(n) || SKIP.test(n) || ON.test(n) || x.kind === "kh") continue;
      for (const b of blocks(texts.get(x.path) || "")) { const k = norm(b); if (used.has(k) || !b.includes("\\loigiai")) continue; used.add(k); pool[qtype(b)].push({ b, k }); } }
    const strict = ["TN", "DS", "TLN"], can = Math.min(...strict.map(t => Math.floor(pool[t].length / tg[t])));
    const miss = strict.filter(t => pool[t].length < tg[t]).map(t => `${t} (còn ${pool[t].length}/${tg[t]})`);
    const next = Math.max(0, ...ons.map(x => +ON.exec(base(x))[1])) + 1;
    return { d, tg, pool, can: Math.min(can, Math.max(0, MAX - ons.length)), miss, nOn: ons.length, next, full: ons.length >= MAX };
  }
  function make(pl, subject, grade) {
    const rnd = rngOf((Math.random() * 2 ** 31) | 0), parts = pl.d.split("/"), chosen = {};
    for (const t of ["TN", "DS", "TLN", "TL"]) if (pl.tg[t]) chosen[t] = pick(pl.pool[t].slice(), t === "TL" ? Math.min(pl.tg[t], pl.pool[t].length) : pl.tg[t], rnd);
    const tot = Object.values(chosen).reduce((a, v) => a + v.length, 0);
    let text = `% Môn: ${subject}\n% Lớp: ${(/\d+/.exec(grade) || [""])[0]}\n% Chương: ${parts[4] || ""}\n% Bài: ${parts[5] || ""}\n% Số câu: ${tot}\n% Nguồn: tự sinh từ kho bài tập của bài (nút Tạo thêm đề ôn)\n`, k = 0;
    const counts = {};
    for (const t of ["TN", "DS", "TLN", "TL"]) { if (!chosen[t]?.length) continue; counts[t] = chosen[t].length; text += `\n\\subsection{${NAMES[t]}}\n`; for (const it of chosen[t]) { k++; text += `\n% ===== Câu ${k} =====\n${it.b.trim()}\n`; } }
    return { path: `${pl.d}/de-on-${pl.next}.tex`, text, counts };
  }
  window.LHMDeOn = { plan, make, TARGET };
})();
