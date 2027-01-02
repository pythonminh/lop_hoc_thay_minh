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
    "⭐": '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
    "👑": '<path d="M4 18h16l1-10-5 4-4-7-4 7-5-4z"/>',
    "🎁": '<path d="M5 11h14v10H5zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8.2 3.4 8 7 12 7s6.1-3.2 3.8-3.6S12 7 12 7z"/>',
    "📱": '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
    "📲": '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M12 7v7M9.5 11.5L12 14l2.5-2.5"/>',
    "💡": '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.7c.8.7 1.1 1.4 1.2 2.3h5.2c.1-.9.4-1.6 1.2-2.3A6 6 0 0 0 12 3z"/>',
    "🔊": '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
    "🤖": '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4.5M2.5 12v3M21.5 12v3M9.5 16h5"/><circle cx="12" cy="3.5" r="1"/><path d="M9 12v.6M15 12v.6"/>',
    "⏺": '<circle cx="12" cy="12" r="7" fill="currentColor"/>',
    "🔖": '<path d="M7 3.5h10V20.5L12 16.5 7 20.5z"/>',
    "🚩": '<path d="M6 21V4M6 4.5h12l-3 4 3 4H6"/>',
    "🎯": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    "⏱": '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M18.5 6.5l1.5-1.5"/>',
    "⚔": '<path d="M4 3.5l12.5 12.5M20 3.5L7.5 16M14 18.5l4.5-4.5M18 17.5l2.5 2.5M10 18.5L5.5 14M6 17.5L3.5 20"/>',
    "📂": '<path d="M3 19V5h6l2 2.5h8V10M3 19l3-9h16l-3 9z"/>',
    "📁": '<path d="M3 5h6l2 2.5h10V19H3z"/>',
    "⚙": '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    "🔗": '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
    "📎": '<path d="M19 11.5l-7.5 7.5a4.5 4.5 0 0 1-6.4-6.4L13 4.7a3 3 0 0 1 4.3 4.3l-7.7 7.7a1.5 1.5 0 0 1-2.1-2.1l7-7"/>',
    "💬": '<path d="M4 5h16v11h-9l-4.5 4v-4H4zM8 9.5h8M8 12.5h5"/>',
    "🎓": '<path d="M2.5 9L12 4.5 21.5 9 12 13.5zM6.5 11v5c3 2.5 8 2.5 11 0v-5M21.5 9v5.5"/>',
    "🧑": '<circle cx="12" cy="8" r="4"/><path d="M4.5 21c.5-4 3.5-6 7.5-6s7 2 7.5 6"/>',
    "🎬": '<rect x="3" y="6.5" width="12.5" height="11" rx="2"/><path d="M15.5 10.5L21 7.5v9l-5.5-3"/>',
    "🗑": '<path d="M4.5 6.5h15M9 6.5V4h6v2.5M6.5 6.5l1 14h9l1-14M10 10.5v6M14 10.5v6"/>',
    "⬇": '<path d="M12 4v13M6.5 11.5L12 17l5.5-5.5M5 20.5h14"/>',
    "📄": '<path d="M6 3h8.5L19 7.5V21H6zM14 3v5h5M9 12.5h7M9 16.5h7"/>',
    "📦": '<path d="M4 7.5L12 3.5l8 4v9l-8 4-8-4zM4 7.5l8 4 8-4M12 11.5v9"/>',
    "📋": '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 6V3h6v3zM8.5 11h7M8.5 15h7"/>',
    "💾": '<path d="M4 4h12l4 4v12H4zM8 4v5h7V4M8 20v-6h8v6"/>',
    "🖼": '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M4 17.5l5.5-4.5 3 2.5 3.5-3.5 4.5 4.5"/>',
    "✨": '<path d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM18.5 15.5v5M16 18h5"/>',
    "🖥": '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M12 16.5V20M8 20h8"/>',
    "📤": '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v5h16v-5"/>',
    "📷": '<path d="M4 7.5h4L9.5 5h5L16 7.5h4V19H4z"/><circle cx="12" cy="13" r="3.5"/>',
    "👥": '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.4-3.5 3-5.2 6.5-5.2s6.1 1.7 6.5 5.2M15.5 5.3a3.5 3.5 0 0 1 0 6.4M18 15.3c2 .7 3.2 2.3 3.5 4.7"/>',
    "🔁": '<path d="M4 11V9.5a3 3 0 0 1 3-3h12M16 3.5l3 3-3 3M20 13v1.5a3 3 0 0 1-3 3H5M8 20.5l-3-3 3-3"/>',
    "📐": '<path d="M4 4v16h16zM8 13.5V16h2.5"/>',
    "⚠": '<path d="M12 4L2.5 20h19zM12 10v4.5M12 17.3v.2"/>',
    "✅": '<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16 9.5"/>',
    "❌": '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    "⏳": '<path d="M6 3h12M6 21h12M7.5 3v3.5L12 12l4.5-5.5V3M7.5 21v-3.5L12 12l4.5 5.5V21"/>',
    "⏰": '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.5M3 6l3-3M21 6l-3-3"/>',
    "➕": '<path d="M12 5v14M5 12h14"/>',
    "➖": '<path d="M5 12h14"/>',
    "🔄": '<path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/>',
    "🧹": '<path d="M19 3l-7 8M8.5 10.5l5 4.5-3 6L3 15z"/>',
    "🧽": '<path d="M9 19.5L3.5 14 14 3.5l6.5 6.5-9.5 9.5zM8.5 9l6.5 6.5M9 19.5h11"/>',
    "🛠": '<path d="M14.5 6.5a4.5 4.5 0 0 1 6-2L17.5 7.5l1 1 3-2.5a4.5 4.5 0 0 1-6 5.5L7 20a2.1 2.1 0 0 1-3-3l8.5-8.5a4.5 4.5 0 0 1 2-2z"/>',
    "🏷": '<path d="M3.5 3.5H12l9 9-8.5 8.5-9-9z"/><circle cx="8" cy="8" r="1.4"/>',
    "🐙": '<path d="M10 5H4v15h15v-6M14 3.5h6.5V10M20.5 3.5L11 13"/>',
    "📡": '<path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M5.5 18.5a9.2 9.2 0 0 1 0-13M18.5 5.5a9.2 9.2 0 0 1 0 13"/><circle cx="12" cy="12" r="1.4"/>',
    "📺": '<rect x="3" y="6.5" width="18" height="12.5" rx="2"/><path d="M8 2.5l4 4 4-4"/>',
    "🎲": '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5v.1M15.5 8.5v.1M12 12v.1M8.5 15.5v.1M15.5 15.5v.1"/>',
    "📚": '<path d="M4 4h4.5v16H4zM8.5 4H13v16H8.5zM13.5 5l4-1 3.5 15-4 1z"/>',
    "📖": '<path d="M12 6c-2-1.7-5-2-9-2v14c4 0 7 .3 9 2 2-1.7 5-2 9-2V4c-4 0-7 .3-9 2zM12 6v14"/>',
    "📕": '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M20 18v3H6.5A2.5 2.5 0 0 1 4 18.5"/>',
    "✍": '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3M13 20h7"/>',
    "🔎": '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    "🔍": '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    "📨": '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    "🔒": '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11M12 15v2"/>',
    "🔐": '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11M12 15v2"/>',
    "🔓": '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.7-1.5M12 15v2"/>',
    "📜": '<path d="M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4.5l3 2"/>',
    "🆕": '<path d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM18.5 15.5v5M16 18h5"/>',
    "✂": '<circle cx="6" cy="6.5" r="2.8"/><circle cx="6" cy="17.5" r="2.8"/><path d="M8.3 8L20 17M8.3 16L20 7"/>',
    "🩹": '<path d="M4 15.5L15.5 4a3.2 3.2 0 0 1 4.5 4.5L8.5 20A3.2 3.2 0 0 1 4 15.5zM8.5 11l4.5 4.5M11 8.5l4.5 4.5"/>',
    "⏹": '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
    "⏸": '<path d="M8.5 5v14M15.5 5v14"/>',
    "⏮": '<path d="M6 5v14M18.5 5.5L9 12l9.5 6.5z"/>',
    "⏭": '<path d="M18 5v14M5.5 5.5L15 12l-9.5 6.5z"/>',
    "⬆": '<path d="M12 20V5M6 11l6-6 6 6"/>',
    "➡": '<path d="M4 12h15M13 6l6 6-6 6"/>',
    "🏁": '<path d="M5 21V4h14l-2.5 4.5L19 13H5M12 4v9"/>',
    "⚽": '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.8 2.8-1.5 4.4H9.7l-1.5-4.4zM12 8V3M15.8 10.8l4.8-1.5M14.3 15.2l3 4M9.7 15.2l-3 4M8.2 10.8L3.4 9.3"/>',
    "🏆": '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 5.5H3.5C3.5 9 5 10.5 7.5 11M17 5.5h3.5c0 3.5-1.5 5-4 5.5M12 15v4M8 20h8"/>',
    "⚡": '<path d="M13 3L5 13.5h6L10.5 21 19 10h-6z"/>',
    "🔥": '<path d="M12 3c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.3-4 2.3-5 .3 1.5 1 2.3 1.9 2.5C10.2 8.5 10.5 5.5 12 3z"/>',
    "🔇": '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>',
    "🎤": '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
    "🎙": '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
    "🌐": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18"/>',
    "📌": '<path d="M8.5 3.5h7M9.5 3.5v6L6.5 13.5h11l-3-4v-6M12 13.5V21"/>',
    "🗺": '<path d="M3 6l6-2.5 6 2.5 6-2.5V18l-6 2.5L9 18l-6 2.5zM9 3.5V18M15 6v14.5"/>',
    "🔔": '<path d="M5 17.5h14c-1.5-1.5-2-3-2-7a5 5 0 0 0-10 0c0 4-.5 5.5-2 7zM10 20.5h4M12 5.5V3.5"/>',
    "👀": '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    "🙈": '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM4 20L20 4"/>',
    "🎨": '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8H18c2 0 3-1.5 3-4 0-5-4-9-9-9zM7.5 12v.1M9.5 7.8v.1M14.5 7.8v.1"/>',
    "🔢": '<path d="M9.5 4L7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16"/>',
    "🔀": '<path d="M3 7h4l9 10h5M3 17h4l2.5-2.8M13.5 9.8L16 7h5M18 4l3 3-3 3M18 14l3 3-3 3"/>',
    "🧩": '<path d="M4 8h4.5a2.2 2.2 0 1 1 4 0H17v4.5a2.2 2.2 0 1 1 0 4V21H4z"/>',
    "✋": '<path d="M7.5 12.5V6.5a1.4 1.4 0 0 1 2.8 0V11 4.5a1.4 1.4 0 0 1 2.8 0V11 5.5a1.4 1.4 0 0 1 2.8 0V12 8.5a1.4 1.4 0 0 1 2.8 0V15c0 4-2.5 6.5-6 6.5-3 0-4.5-1.5-6-4l-2.4-4a1.4 1.4 0 0 1 2.3-1.6z"/>',
    "📏": '<path d="M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2"/>',
    "🧊": '<path d="M4 7.5L12 3l8 4.5v9L12 21l-8-4.5zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
    "🔷": '<path d="M12 3l9 9-9 9-9-9z"/>',
    "🧮": '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7h7M8.5 11.5v.1M12 11.5v.1M15.5 11.5v.1M8.5 16v.1M12 16v.1M15.5 16v.1"/>',
    "🧪": '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7.5 15h9"/>',
    "🔬": '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7.5 15h9"/>',
    "🌟": '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
    "🧠": '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.7c.8.7 1.1 1.4 1.2 2.3h5.2c.1-.9.4-1.6 1.2-2.3A6 6 0 0 0 12 3z"/>',
    "💚": '<path d="M12 20C5 15.5 3 12 3 8.8A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.8C21 12 19 15.5 12 20z"/>',
    "🤝": '<circle cx="8" cy="8.5" r="3"/><circle cx="16" cy="8.5" r="3"/><path d="M2.5 19c.3-3.5 2.5-5 5.5-5s4 1 4 1 1-1 4-1 5.2 1.5 5.5 5"/>',
    "💻": '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 19h19"/>',
    "🏫": '<path d="M3 10l9-6 9 6M5 9v11h14V9M10 20v-6h4v6"/>',
    "↶": '<path d="M8.5 4L4 8.500l4.5 4.500M4 8.500h10a5.5 5.5 0 0 1 0 11H8"/>',
    "↺": '<path d="M4 4v5h5M4.5 9a8 8 0 1 1-.5 4"/>',
    "◠": '<path d="M2.5 18.5a9.5 9.5 0 0 1 19 0zM12 9v3M5.3 11.8l2.1 2.1M18.7 11.8l-2.1 2.1M12 18.5v-2"/>',
    "🆑": '<path d="M3 15c2.5-8 5-8 5.5-4s2.500 4 4-1 4-5 4.500-2.500M14.5 14.500l6 6M20.5 14.500l-6 6"/>',
    "🖨": '<path d="M7 9V3.5h10V9M7 17H4V9h16v8h-3M7 14h10v6.5H7z"/>'
  };
  const DAU = new RegExp("^\\s*(" + Object.keys(V).join("|") + ")(?:\\uFE0F)?(?:\\u200D[\\u{1F000}-\\u{1FAFF}\\u2600-\\u27BF]\\uFE0F?)*", "u");
  const NHAN = "h1.pageT,h2.h2,.btn,.chip,.fileChip,.lesson h3,.qnF button,.hQuick i,.ic,.pOpt>summary,.sol,.dnBox>b,.dnBox b,.mayGoi b,.watchNote,dialog h3,.vipMove b,#tlFab,button,summary,legend,label,th,.muted,.sm,.box-h,.facts li,.noteBar b,.qno,.noteWrap p,.toast,.msg,.bd-shell h1,.bd-shell h2,.bd-shell h3,.bd-shell h4,.bd-shell dd,.bd-shell p,.bd-shell div,.bd-shell span,.bd-shell small,main h2,main h3,main h4,dialog h2,dialog p,dialog b,.wpPlan,main b,main a,main li,.dCalc,.docB";
  // Nội dung câu hỏi, lời giải, ô soạn thảo: giữ nguyên chữ.
  const BO = ".icE,svg,.stem,.opt,.sb,pre,code,option,textarea,[contenteditable=true],mjx-container";
  const svg = k => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${V[k]}</svg>`;
  function doi(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), ds = [];
    while (w.nextNode()) { const n = w.currentNode, m = DAU.exec(n.data); if (m && !n.parentElement.closest(BO)) ds.push([n, m]); }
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
