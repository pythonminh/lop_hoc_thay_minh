// Thay emoji đầu nhãn của nút, chip, tiêu đề bằng biểu tượng nét mảnh cùng màu chữ.
// Emoji gốc vẫn nằm ẩn trong DOM (.icT) nên mã nào đọc textContent của nút rồi ghi lại vẫn đúng; ghi lại xong thì tự đổi tiếp.
(() => {
  const V = {
    "📘": '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M20 18v3H6.5A2.5 2.5 0 0 1 4 18.5"/>',
    "📝": '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M8.5 13l2.5 2.5 4.5-5"/>',
    "📒": '<path d="M5 3h10l4 4v14H5z"/><path d="M9 11h6M9 15h6"/>',
    "📥": '<path d="M12 3v11M7.5 10l4.5 4.5 4.5-4.5M4 16v4h16v-4"/>',
    "📈": '<path d="M4 4v16h16M8 15l4-5 3 3 5-7"/>',
    "📊": '<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>',
    "🧰": '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    "✏": '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    "✎": '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    "🖊": '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3M13 20h7"/>',
    "👁": '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    "📅": '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    "🔑": '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    "⭐": '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.200L12 17l-5.6 3 1.2-6.200L3 9.500l6.3-.8z"/>',
    "👑": '<path d="M4 18h16l1-10-5 4-4-7-4 7-5-4z"/>',
    "🎁": '<path d="M5 11h14v10H5zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8.2 3.4 8 7 12 7s6.1-3.2 3.8-3.600S12 7 12 7z"/>',
    "📱": '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.500h2"/>',
    "📲": '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M12 7v7M9.5 11.500L12 14l2.5-2.5"/>',
    "💡": '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.700c.8.7 1.1 1.4 1.2 2.300h5.200c.1-.9.4-1.6 1.2-2.300A6 6 0 0 0 12 3z"/>',
    "🔊": '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.500a7.8 7.8 0 0 1 0 11"/>',
    "🤖": '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4.500M2.5 12v3M21.5 12v3M9.5 16h5"/><circle cx="12" cy="3.5" r="1"/><path d="M9 12v.6M15 12v.6"/>',
    "⏺": '<circle cx="12" cy="12" r="7" fill="currentColor"/>',
    "🔖": '<path d="M7 3.500h10V20.500L12 16.5 7 20.500z"/>',
    "🚩": '<path d="M6 21V4M6 4.500h12l-3 4 3 4H6"/>',
    "🎯": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    "⏱": '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.500V9.500M9.5 2.500h5M18.5 6.500l1.5-1.5"/>',
    "⚔": '<path d="M4 3.500l12.5 12.500M20 3.500L7.5 16M14 18.500l4.5-4.500M18 17.500l2.5 2.500M10 18.500L5.5 14M6 17.500L3.5 20"/>',
    "📂": '<path d="M3 19V5h6l2 2.500h8V10M3 19l3-9h16l-3 9z"/>',
    "📁": '<path d="M3 5h6l2 2.500h10V19H3z"/>',
    "⚙": '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    "🔗": '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
    "📎": '<path d="M19 11.500l-7.5 7.500a4.5 4.5 0 0 1-6.4-6.400L13 4.700a3 3 0 0 1 4.3 4.300l-7.7 7.700a1.5 1.5 0 0 1-2.1-2.100l7-7"/>',
    "💬": '<path d="M4 5h16v11h-9l-4.5 4v-4H4zM8 9.500h8M8 12.500h5"/>',
    "🎓": '<path d="M2.5 9L12 4.5 21.5 9 12 13.500zM6.5 11v5c3 2.5 8 2.5 11 0v-5M21.5 9v5.5"/>',
    "🧑": '<circle cx="12" cy="8" r="4"/><path d="M4.5 21c.5-4 3.5-6 7.5-6s7 2 7.5 6"/>',
    "🎬": '<rect x="3" y="6.5" width="12.5" height="11" rx="2"/><path d="M15.5 10.500L21 7.500v9l-5.5-3"/>',
    "🗑": '<path d="M4.5 6.500h15M9 6.500V4h6v2.500M6.5 6.500l1 14h9l1-14M10 10.500v6M14 10.500v6"/>',
    "⬇": '<path d="M12 4v13M6.5 11.5L12 17l5.5-5.5M5 20.5h14"/>',
    "📄": '<path d="M6 3h8.5L19 7.5V21H6zM14 3v5h5M9 12.5h7M9 16.5h7"/>',
    "📦": '<path d="M4 7.5L12 3.5l8 4v9l-8 4-8-4zM4 7.5l8 4 8-4M12 11.5v9"/>',
    "📋": '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 6V3h6v3zM8.5 11h7M8.5 15h7"/>',
    "💾": '<path d="M4 4h12l4 4v12H4zM8 4v5h7V4M8 20v-6h8v6"/>',
    "🖼": '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M4 17.5l5.5-4.5 3 2.5 3.5-3.5 4.5 4.5"/>',
    "✨": '<path d="M11 4l1.8 5.200L18 11l-5.2 1.800L11 18l-1.8-5.200L4 11l5.2-1.800zM18.5 15.500v5M16 18h5"/>',
    "🖥": '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M12 16.500V20M8 20h8"/>',
    "📤": '<path d="M12 15V4M7.5 8.500L12 4l4.5 4.500M4 15v5h16v-5"/>',
    "📷": '<path d="M4 7.500h4L9.5 5h5L16 7.500h4V19H4z"/><circle cx="12" cy="13" r="3.5"/>',
    "👥": '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.4-3.5 3-5.2 6.5-5.200s6.1 1.7 6.5 5.200M15.5 5.300a3.5 3.5 0 0 1 0 6.400M18 15.300c2 .7 3.2 2.3 3.5 4.7"/>',
    "🔁": '<path d="M4 11V9.500a3 3 0 0 1 3-3h12M16 3.500l3 3-3 3M20 13v1.500a3 3 0 0 1-3 3H5M8 20.500l-3-3 3-3"/>',
    "📐": '<path d="M4 4v16h16zM8 13.500V16h2.5"/>',
    "🖨": '<path d="M7 9V3.500h10V9M7 17H4V9h16v8h-3M7 14h10v6.500H7z"/>'
  };
  const DAU = new RegExp("^\\s*(" + Object.keys(V).join("|") + ")(?:\\uFE0F)?(?:\\u200D[\\u{1F000}-\\u{1FAFF}\\u2600-\\u27BF]\\uFE0F?)*", "u");
  const NHAN = "h1.pageT,h2.h2,.btn,.chip,.fileChip,.lesson h3,.qnF button,.hQuick i,.ic,.pOpt>summary,.sol,.dnBox>b,.dnBox b,.mayGoi b,.watchNote,dialog h3,.vipMove b,#tlFab";
  const svg = k => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${V[k]}</svg>`;
  function doi(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), ds = [];
    while (w.nextNode()) { const n = w.currentNode, m = DAU.exec(n.data); if (m && !n.parentElement.closest(".icE,svg")) ds.push([n, m]); }
    for (const [n, m] of ds) {
      const s = document.createElement("lhm-ic"); s.className = "icE ic-" + m[1].codePointAt(0).toString(16); s.innerHTML = `<lhm-ic class="icT"></lhm-ic>${svg(m[1])}`; s.firstChild.textContent = m[0].trim();
      n.data = n.data.slice(m[0].length); n.before(s);
    }
  }
  const quet = g => { if (g.nodeType !== 1 || /^(mjx-|svg$|canvas$)/i.test(g.nodeName)) return; if (g.matches(NHAN)) doi(g); else for (const e of g.querySelectorAll(NHAN)) doi(e); };
  new MutationObserver(ds => {
    const t = new Set();
    for (const d of ds) {
      const c = d.target.nodeType === 1 ? d.target : d.target.parentElement; if (!c) continue;
      if (d.type === "characterData") { const e = c.closest(NHAN); if (e) t.add(e); continue; }
      for (const n of d.addedNodes) { if (n.nodeType === 3) { const e = c.closest(NHAN); if (e) t.add(e); } else if (n.nodeType === 1 && !n.classList.contains("icE") && n.isConnected) { const e = c.closest(NHAN); t.add(e || n); } }
    }
    t.forEach(quet);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  quet(document.body);
})();
