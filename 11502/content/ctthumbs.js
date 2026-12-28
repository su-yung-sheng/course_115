/* 運算思維十題的縮圖（2026-12-28，老師：「重新設計運算思維挑戰的介面,重新排版,加入縮圖如何?」）
   ⚠️ 全部自己畫的向量圖，依題目名稱設計；不是因材網的遊戲畫面（那有版權，也會隨改版變掉）。
   編號＝thinking.html 的 challenge.id。每張 320×180，換圖只要改這裡。 */
(function (g) {
  'use strict';
  var R = function (x, y, w, h, f, r, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r || 0) + '" fill="' + f + '"' + (more || '') + '/>'; };
  var C = function (x, y, r, f, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (more || '') + '/>'; };
  var P = function (d, f, more) { return '<path d="' + d + '" fill="' + (f || 'none') + '"' + (more || '') + '/>'; };
  var L = function (d, s, w, more) { return P(d, 'none', ' stroke="' + s + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (more || '')); };
  var T = function (x, y, s, t, f) { return '<text x="' + x + '" y="' + y + '" font-size="' + s + '" font-weight="900" text-anchor="middle" fill="' + f + '" font-family="Noto Sans TC,system-ui,sans-serif">' + t + '</text>'; };
  var G = function (t, s) { return '<g transform="' + t + '">' + s + '</g>'; };
  var svg = function (bg, s) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + R(0, 0, 320, 180, bg) + s + '</svg>'; };
  var face = function (x, y, r, skin, hair) { return C(x, y, r, skin) + P('M' + (x - r) + ' ' + (y - 1) + 'a' + r + ' ' + r + ' 0 0 1 ' + 2 * r + ' 0q-' + r + ' -' + r * .7 + ' -' + 2 * r + ' 0z', hair) + C(x - r * .35, y + r * .15, r * .1, '#1e293b') + C(x + r * .35, y + r * .15, r * .1, '#1e293b') + L('M' + (x - r * .3) + ' ' + (y + r * .45) + 'q' + r * .3 + ' ' + r * .3 + ' ' + r * .6 + ' 0', '#1e293b', 1.8); };
  var card = function (inner, edge) { return R(-29, -42, 58, 84, '#0f172a', 9, ' opacity=".13" transform="translate(3 5)"') + R(-29, -42, 58, 84, '#fff', 9, ' stroke="' + (edge || '#cbd5e1') + '" stroke-width="' + (edge ? 5 : 2) + '"') + inner; };
  var car = function (c) { return R(-15, -8, 30, 16, c, 6) + R(-7, -6, 13, 12, '#e0f2fe', 3) + C(13, -5, 1.8, '#fef08a') + C(13, 5, 1.8, '#fef08a'); };
  var i, s, O = {};

  // 1 智慧選卡：一排卡片，放大鏡找到要的那一張
  O[1] = svg('#dbeafe', C(270, 30, 60, '#bfdbfe') + C(30, 170, 50, '#bfdbfe') +
    G('translate(66 98) rotate(-9)', card(C(0, 0, 15, '#f87171'))) + G('translate(128 90) rotate(-3)', card(P('M0 -17L17 14H-17Z', '#34d399'))) +
    G('translate(258 100) rotate(9)', card(R(-14, -14, 28, 28, '#a78bfa', 4))) + G('translate(194 86) rotate(3)', card(P('M0 -20L5.9 -6.2 20 -5.3 9.2 4.2 12.6 18.6 0 11 -12.6 18.6 -9.2 4.2 -20 -5.3 -5.9 -6.2Z', '#fbbf24'), '#f59e0b')) +
    L('M222 126L252 158', '#1e3a8a', 11) + C(200, 100, 32, '#fff', ' fill-opacity=".25" stroke="#1e3a8a" stroke-width="8"'));

  // 2 必勝棋局：棋盤上的黑白子，下一手的位置
  s = ''; for (i = 0; i < 6; i++) s += L('M' + (85 + i * 30) + ' 18V162', '#92400e', 1.6) + L('M73 ' + (24 + i * 27) + 'H247', '#92400e', 1.6);
  O[2] = svg('#fef3c7', R(62, 6, 196, 168, '#b45309', 12) + R(62, 4, 196, 164, '#fcd34d', 12) + s +
    [[2, 1], [3, 2], [1, 3], [3, 4]].map(function (p) { return C(85 + p[0] * 30, 26 + p[1] * 27, 12, '#92400e', ' opacity=".35"') + C(85 + p[0] * 30, 24 + p[1] * 27, 12, '#1e293b') + C(81 + p[0] * 30, 20 + p[1] * 27, 3, '#64748b'); }).join('') +
    [[2, 2], [1, 1], [4, 2], [2, 4]].map(function (p) { return C(85 + p[0] * 30, 26 + p[1] * 27, 12, '#92400e', ' opacity=".35"') + C(85 + p[0] * 30, 24 + p[1] * 27, 12, '#fff'); }).join('') +
    C(175, 105, 14, '#fff', ' fill-opacity=".5" stroke="#dc2626" stroke-width="4" stroke-dasharray="7 5"') + T(175, 112, 19, '?', '#dc2626'));

  // 3 變數謎題：兩個盒子，數字搬來搬去，剩一個不知道
  var box = function (x, c, d, name, v) { return P('M' + (x - 38) + ' 84L' + (x - 50) + ' 66H' + (x - 12) + 'L' + x + ' 84L' + (x + 12) + ' 66H' + (x + 50) + 'L' + (x + 38) + ' 84Z', d) + R(x - 38, 82, 76, 66, c, 6) + R(x - 22, 118, 44, 22, '#fff', 5) + T(x, 135, 16, name, d) + G('translate(' + x + ' 52)', R(-19, -19, 38, 38, '#fff', 9, ' stroke="' + d + '" stroke-width="4"') + T(0, 9, 25, v, d)); };
  O[3] = svg('#ede9fe', C(160, 90, 88, '#ddd6fe') + box(82, '#a78bfa', '#6d28d9', '甲', '7') + box(238, '#f9a8d4', '#be185d', '乙', '?') + L('M130 100H186', '#6d28d9', 7) + L('M174 88L188 100L174 112', '#6d28d9', 7));

  // 4 遊園專車：遊樂園的摩天輪和接駁車
  s = ''; for (i = 0; i < 8; i++) { var a = i * Math.PI / 4, x = 238 + 50 * Math.cos(a), y = 66 + 50 * Math.sin(a); s += L('M238 66L' + x.toFixed(1) + ' ' + y.toFixed(1), '#94a3b8', 2.5) + C(x.toFixed(1), y.toFixed(1), 8.5, ['#f87171', '#fbbf24', '#34d399', '#60a5fa'][i % 4]); }
  O[4] = svg('#cffafe', C(44, 36, 17, '#fde047') + P('M0 132Q70 96 160 124T320 116V180H0Z', '#86efac') + L('M238 66L212 138M238 66L264 138', '#64748b', 5) + C(238, 66, 50, 'none', ' stroke="#64748b" stroke-width="4"') + s + C(238, 66, 7, '#475569') +
    R(0, 142, 320, 38, '#64748b') + L('M8 162H312', '#f8fafc', 3, ' stroke-dasharray="18 16"') +
    R(34, 78, 146, 68, '#f97316', 13) + R(34, 122, 146, 9, '#fff') + [46, 78, 110].map(function (x) { return R(x, 88, 26, 26, '#e0f2fe', 5); }).join('') + R(145, 88, 28, 36, '#e0f2fe', 5) + C(66, 148, 14, '#1e293b') + C(66, 148, 5.5, '#cbd5e1') + C(148, 148, 14, '#1e293b') + C(148, 148, 5.5, '#cbd5e1') + C(59, 104, 7, '#fdba74') + C(91, 104, 7, '#fcd9b6') + C(176, 128, 4, '#fef08a'));

  // 5 智慧圓環：從上面看的圓環，車子依序進去
  O[5] = svg('#bbf7d0', R(0, 68, 320, 44, '#64748b') + R(138, 0, 44, 180, '#64748b') + L('M8 90H78M242 90H312M160 6V18M160 162V174', '#f8fafc', 3, ' stroke-dasharray="11 9"') + C(160, 90, 73, '#64748b') + C(160, 90, 49, 'none', ' stroke="#f8fafc" stroke-width="2.5" stroke-dasharray="10 9"') + C(160, 90, 30, '#4ade80', ' stroke="#f8fafc" stroke-width="5"') + C(152, 86, 10, '#16a34a') + C(168, 92, 12, '#15803d') + C(158, 98, 8, '#22c55e') +
    G('translate(38 101)', car('#ef4444')) + G('translate(282 79) rotate(180)', car('#3b82f6')) + G('translate(118 48) rotate(135)', car('#fbbf24')) + G('translate(204 132) rotate(-45)', car('#a855f7')) + G('translate(171 160) rotate(-90)', car('#fff')) +
    [[42, 34], [280, 148], [36, 150], [284, 32]].map(function (p) { return C(p[0], p[1], 16, '#22c55e') + C(p[0] + 9, p[1] + 7, 11, '#16a34a'); }).join(''));

  // 6 烤車輪餅：烤盤上一格一格的車輪餅
  s = ''; for (i = 0; i < 8; i++) { var cx = 74 + (i % 4) * 57, cy = 72 + Math.floor(i / 4) * 56, f = ['#d97706', '#fbbf24', '#d97706', '', '#fbbf24', '#d97706', '', '#fef3c7'][i]; s += C(cx, cy, 24, '#1e293b') + (f ? C(cx, cy, 20, f) + C(cx, cy, 13, 'none', ' stroke="#92400e" stroke-opacity=".45" stroke-width="2.5"') + (f === '#fef3c7' ? C(cx, cy, 9, '#7c2d12') : L('M' + (cx - 5) + ' ' + cy + 'h10M' + cx + ' ' + (cy - 5) + 'v10', '#92400e', 2.5, ' opacity=".5"')) : ''); }
  O[6] = svg('#ffedd5', L('M90 26q-8 -8 0 -16M160 26q-8 -8 0 -16M230 26q-8 -8 0 -16', '#fdba74', 5) + R(34, 36, 252, 130, '#334155', 16) + R(34, 32, 252, 128, '#475569', 16) + s + R(12, 86, 26, 16, '#7c2d12', 7) + R(282, 86, 26, 16, '#7c2d12', 7));

  // 7 合作學習：四個人一起把拼圖拼起來
  O[7] = svg('#fce7f3', C(160, 96, 86, '#fbcfe8') + '<ellipse cx="160" cy="112" rx="116" ry="50" fill="#a16207"/><ellipse cx="160" cy="106" rx="116" ry="50" fill="#fbbf24"/>' +
    G('translate(160 104)', R(-37, -31, 36, 30, '#60a5fa', 4) + R(1, -31, 36, 30, '#f87171', 4) + R(-37, 1, 36, 30, '#34d399', 4) + G('translate(8 7) rotate(10)', R(1, 1, 36, 30, '#a78bfa', 4) + C(1, 16, 6, '#a78bfa')) + C(0, -16, 6, '#60a5fa') + C(-19, 1, 6, '#60a5fa') + C(19, 1, 6, '#f87171')) +
    R(62, 40, 36, 34, '#3b82f6', 13) + face(80, 32, 19, '#fcd9b6', '#1e293b') + R(222, 40, 36, 34, '#ef4444', 13) + face(240, 32, 19, '#fdba74', '#78350f') + R(24, 142, 44, 38, '#10b981', 14) + face(46, 130, 21, '#fdba74', '#44403c') + R(252, 142, 44, 38, '#8b5cf6', 14) + face(274, 130, 21, '#fcd9b6', '#1e293b'));

  // 8 校慶點心：園遊會攤位
  s = ''; for (i = 0; i < 8; i++) s += P('M' + (40 + i * 30) + ' 30h30v28a15 13 0 0 1 -30 0z', i % 2 ? '#fff' : '#ef4444');
  O[8] = svg('#fef9c3', L('M0 12Q80 34 160 12T320 12', '#94a3b8', 2) + [24, 66, 254, 296].map(function (x, k) { return P('M' + (x - 8) + ' 20h16l-8 15z', ['#34d399', '#60a5fa', '#f472b6', '#fbbf24'][k]); }).join('') + R(48, 50, 7, 122, '#b45309') + R(265, 50, 7, 122, '#b45309') + s + R(38, 24, 244, 10, '#b91c1c', 4) +
    R(36, 122, 248, 58, '#f59e0b', 7) + R(36, 122, 248, 11, '#b45309', 5) + R(116, 141, 88, 28, '#fff', 7) + T(160, 161, 17, '園遊會', '#b45309') +
    P('M70 102h30l-5 20h-20z', '#a16207') + C(77, 98, 10, '#f9a8d4') + C(93, 98, 10, '#f9a8d4') + C(85, 90, 10, '#fbcfe8') + C(85, 80, 4.5, '#dc2626') +
    P('M122 92h26l-4 30h-18z', '#a7f3d0') + R(119, 87, 32, 7, '#fff', 3) + L('M138 87L144 70', '#ef4444', 4) + L('M182 74V122', '#d6a467', 4) + C(182, 78, 8.5, '#fb923c') + C(182, 94, 8.5, '#fbcfe8') + C(182, 110, 8.5, '#86efac') +
    P('M212 122L230 86L248 122Z', '#fcd34d') + P('M223.500 99L230 86L236.500 99Z', '#d97706') + C(226, 111, 3.5, '#dc2626') + C(236, 114, 3.5, '#dc2626'));

  // 9 夾娃娃機
  var doll = function (x, y, c, d) { return C(x - 9, y - 13, 5.5, d) + C(x + 9, y - 13, 5.5, d) + C(x, y, 16, c) + C(x - 5, y - 2, 2, '#1e293b') + C(x + 5, y - 2, 2, '#1e293b') + L('M' + (x - 3) + ' ' + (y + 4) + 'q3 3 6 0', '#1e293b', 1.8); };
  O[9] = svg('#e0e7ff', C(50, 50, 5, '#a5b4fc') + C(272, 40, 7, '#a5b4fc') + C(290, 110, 5, '#a5b4fc') + C(34, 118, 7, '#a5b4fc') + R(78, 6, 164, 172, '#ec4899', 14) + R(78, 6, 164, 22, '#be185d', 14) + [98, 122, 146, 170, 194, 218].map(function (x) { return C(x, 17, 4, '#fde047'); }).join('') + R(90, 32, 140, 100, '#eff6ff', 6) +
    doll(112, 116, '#fbbf24', '#d97706') + doll(146, 118, '#86efac', '#22c55e') + doll(208, 117, '#93c5fd', '#3b82f6') + L('M90 40H230', '#94a3b8', 4) + R(162, 36, 28, 10, '#64748b', 3) + L('M176 46V62', '#64748b', 4) + doll(176, 90, '#f9a8d4', '#ec4899') + L('M176 62L160 74L164 88M176 62L192 74L188 88', '#475569', 4.5) +
    R(90, 138, 62, 32, '#9d174d', 6) + T(121, 160, 13, '取物口', '#fbcfe8') + R(182, 156, 22, 6, '#831843', 3) + L('M193 156V146', '#1e293b', 4) + C(193, 143, 6, '#ef4444') + C(219, 156, 8, '#fde047'));

  // 10 兌領福袋：三個福袋，其中一個要打開
  var bag = function (c, d, t) { return C(0, 24, 37, c) + P('M-17 -12Q0 -3 17 -12L24 -36Q12 -28 8 -38Q0 -28 -8 -38Q-12 -28 -24 -36Z', c) + R(-20, -16, 40, 9, d, 4) + C(0, 26, 19, '#fff', ' fill-opacity=".92"') + T(0, 34, 22, t, d); };
  O[10] = svg('#fee2e2', C(160, 98, 82, '#fecaca') + '<ellipse cx="160" cy="160" rx="132" ry="11" fill="#fca5a5"/>' + G('translate(72 100) scale(.88)', bag('#fbbf24', '#b45309', '？')) + G('translate(248 100) scale(.88)', bag('#fb923c', '#9a3412', '？')) + G('translate(160 88) scale(1.14)', bag('#ef4444', '#b91c1c', '福')) +
    [[108, 28], [214, 30], [28, 60], [292, 58], [160, 16]].map(function (p) { return P('M' + p[0] + ' ' + (p[1] - 8) + 'l2.300 5.700 5.700 2.300 -5.700 2.300 -2.300 5.700 -2.300 -5.700 -5.700 -2.300 5.700 -2.300z', '#f59e0b'); }).join(''));

  g.CT_THUMBS = O;
})(typeof window !== 'undefined' ? window : globalThis);
