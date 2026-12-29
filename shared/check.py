#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
推送前的檔案完整性檢查
==========================================================
擋下幾種最容易出包、又最難事後發現的情形：

  1. 0 KB 空檔          → 學生點進去看到白畫面
  2. HTML 結構壞掉      → 缺 <html>/<body>/</html>、標籤數量對不上
  3. <script> 語法錯誤  → 整頁 JS 停擺，畫面卡在「載入中」
  4. 死連結             → 參照到不存在的 .html / .js / .css
  5. 名冊設定不一致     → 會讓全班被當成首次登入
  6. .bat 換行是 LF     → Windows 批次檔會出現「找不到指定的路徑」

用法：
  python shared/check.py            檢查後回報，有錯回傳碼 1
  python shared/check.py --quiet    只在有錯時輸出

由 git 的 pre-commit hook 自動呼叫，所以 GitHub Desktop 按 Commit 也會跑。
"""

import os
import re
import sys

# ── 輸出編碼：不能讓「印字」把整支檢查弄掛 ──────────────
#
# ★ 2026-08-06 真的發生過，而且症狀完全看不出原因：
#   Windows 的 Git Bash 主控台常是 cp950（繁中預設），
#   而這支會印 ✅ ❌ ⚠️。cp950 編不出這些字元 → UnicodeEncodeError
#   → 整支 crash、離開碼非 0 → pre-commit hook 判定「檢查沒過」
#   → **提交被取消，檔案留在 staged**。
#
#   使用者看到的是「按了 Commit 沒反應、按 Push 也推不上去」，
#   完全聯想不到是「印一個勾勾印掛了」。老師連續兩次卡在這裡。
#
#   改成一律用 UTF-8 輸出，編不出來的字用替代字元頂替 ——
#   顯示醜一點沒關係，絕對不可以因為顯示而讓檢查失敗。
import glob
import shutil
import subprocess
import tempfile

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass          # Python 3.6 以下沒有 reconfigure；印不出來也不該中斷

# 這支放在 shared/ 底下，要檢查的是它的上一層（repo 根目錄）
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE) if os.path.basename(_HERE) == 'shared' else _HERE
QUIET = '--quiet' in sys.argv

# 學期資料夾（新增學年度時加進來）
TERMS = ['11501', '11502']

# 允許為空的檔案（GitHub Pages 用的旗標檔）
ALLOW_EMPTY = {'.nojekyll'}

# 不做「參照檔案是否存在」檢查的頁面：
#   範本檔的路徑是以「複製到學期資料夾之後」的視角寫的，
#   放在 shared/ 裡當然對不上，不是錯誤。
SKIP_REF_CHECK = {'shared/template.html'}

errors = []
warns = []


def log(msg):
    if not QUIET:
        print(msg)


def rel(path):
    return os.path.relpath(path, ROOT).replace('\\', '/')


def case_exact(target):
    """
    大小寫是否與實際檔名完全一致。

    ★ 為什麼需要這個：Windows 的檔案系統不分大小寫，`os.path.exists('Hub.html')`
      在本機是 True；但 GitHub Pages 分大小寫，推上去就是 404。
      這種錯在本機測不出來，只能靠逐層核對目錄列表。
    """
    cur = ROOT
    for part in os.path.relpath(target, ROOT).replace('\\', '/').split('/'):
        if part in ('', '.'):
            continue
        try:
            if part not in os.listdir(cur):
                return False
        except (FileNotFoundError, NotADirectoryError):
            return False
        cur = os.path.join(cur, part)
    return True


def strip_comments(s):
    """
    粗略拿掉註解，只給「找殘留舊寫法」用。

    ★ 為什麼需要：註解裡常常會寫「原本是 11502_hub.html，已改掉」，
      那是說明不是錯誤。不拿掉的話，寫得越清楚的註解越容易被誤報，
      久了就會有人把檢查關掉。
    不求精準（字串裡的 // 之類不管），寧可漏報也不要誤報。
    """
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)      # HTML 註解
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)       # JS 區塊註解
    # 整行註解（含 JSDoc 續行的 *）；行尾註解不處理，避免誤刪網址裡的 //
    s = re.sub(r'^[ \t]*(//|\*).*$', '', s, flags=re.M)
    return s


def all_pages():
    """repo 裡所有要檢查的 HTML：根目錄、shared/、各學期資料夾"""
    pats = [os.path.join(ROOT, '*.html'),
            os.path.join(ROOT, 'shared', '*.html')]
    pats += [os.path.join(ROOT, t, '*.html') for t in TERMS]
    out = []
    for p in pats:
        out += sorted(glob.glob(p))
    return out


def all_scripts():
    pats = [os.path.join(ROOT, 'shared', '*.js')]
    pats += [os.path.join(ROOT, t, '*.js') for t in TERMS]
    pats += [os.path.join(ROOT, t, 'content', '*.js') for t in TERMS]
    out = []
    for p in pats:
        out += sorted(glob.glob(p))
    return out


# ── 1. 空檔檢查 ─────────────────────────────────────────
def check_empty():
    bases = [ROOT, os.path.join(ROOT, 'shared')] + [os.path.join(ROOT, t) for t in TERMS]
    for base in bases:
        for path in glob.glob(os.path.join(base, '*')):
            name = os.path.basename(path)
            if not os.path.isfile(path) or name in ALLOW_EMPTY:
                continue
            if os.path.getsize(path) == 0:
                errors.append(f'空檔（0 KB）：{rel(path)}')


# ── 2. HTML 結構與死連結 ────────────────────────────────
def check_html():
    for path in all_pages():
        name = rel(path)
        if os.path.getsize(path) == 0:
            continue                      # 已在空檔檢查回報過
        try:
            s = open(path, encoding='utf-8').read()
        except UnicodeDecodeError:
            errors.append(f'{name}：不是 UTF-8 編碼')
            continue

        low = s.lower()
        for tag in ('<html', '<head', '<body', '</body>', '</html>'):
            if tag not in low:
                errors.append(f'{name}：缺少 {tag}')

        for tag in ('div', 'script', 'section', 'main'):
            opens = len(re.findall(r'<%s[\s>]' % tag, low))
            closes = low.count('</%s>' % tag)
            if opens != closes:
                errors.append(f'{name}：<{tag}> 開合不對稱（開 {opens}／關 {closes}）')

        if name in SKIP_REF_CHECK:
            continue

        # 相對路徑以「這個 HTML 自己的位置」為基準解析
        #
        # ★ 不只看 href=/src= 屬性，也看「引號裡的檔名」——
        #   hub.html 的 MODULES 是 JS 物件（href:'social.html'），
        #   只檢查 HTML 屬性會整批漏掉，實際上就發生過：
        #   頁面檔名改了但 MODULES 沒跟，登入後每個課程連結都是 404。
        here = os.path.dirname(path)
        refs = set(re.findall(r'href=[\'"]([^\'"#?:]+\.html)[\'"]', s))
        refs |= set(re.findall(r'src=[\'"]([^\'"#?:]+\.js)[\'"]', s))
        refs |= set(re.findall(r'href=[\'"]([^\'"#?:]+\.css)[\'"]', s))
        refs |= set(re.findall(r'[\'"]([A-Za-z0-9_\-./]+\.html)(?:\?[^\'"]*)?[\'"]', s))

        for ref in refs:
            # 略過：外部網址、絕對路徑、以及 JS 字串拼接的片段（例如 term + '/hub.html'）
            if ref.startswith(('http', '//', 'mailto:', '/')):
                continue
            target = os.path.normpath(os.path.join(here, ref))
            if not os.path.exists(target):
                errors.append(f'{name}：參照到不存在的檔案 {ref}')
            elif not case_exact(target):
                errors.append(f'{name}：{ref} 的大小寫與實際檔名不符 '
                              '（本機可以開，GitHub Pages 會 404）')



def _find_node():
    """找 node —— **不要只靠 PATH**。

    ⚠️⚠️ 2026-09-03 才發現：老師用 GitHub Desktop 提交時，
       hook 拿到的 PATH 裡**沒有 node**。於是
         · check.py 的 JS 語法檢查被跳過
         · pre-commit 的 70 支 *.test.js **從來沒跑過**
       而畫面上只有一行「⚠️ 找不到 node」，看起來像個無害的提醒 ——
       那是「看起來有保護、其實沒有」的典型（見 hook 檔頭的說明）。
    ★ Node 的安裝位置就那幾個，直接找比要老師改環境變數可靠。
    ⚠️ 找不到時**不擋提交**（缺套件不算失敗），但要講得夠大聲。
    """
    p = shutil.which('node')
    if p:
        return p
    cands = [
        r'C:\Program Files\nodejs\node.exe',
        r'C:\Program Files (x86)\nodejs\node.exe',
        os.path.expanduser(r'~\AppData\Local\Programs\nodejs\node.exe'),
        os.path.expanduser(r'~\AppData\Local\Volta\bin\node.exe'),
        os.path.expanduser(r'~\scoop\apps\nodejs\current\node.exe'),
        '/usr/local/bin/node', '/opt/homebrew/bin/node', '/usr/bin/node',
    ]
    # nvm（macOS／Linux）：挑版本號最大的那個
    cands += sorted(glob.glob(os.path.expanduser('~/.nvm/versions/node/*/bin/node')),
                    reverse=True)
    for c in cands:
        if os.path.isfile(c):
            return c
    return None


# ── 3. JS 語法檢查（需要 node；沒有就跳過並提醒）────────
def check_js():
    node = _find_node()
    if not node:
        warns.append('找不到 node，跳過 JS 語法檢查 —— '
                     '⚠️ 提交前的 70 支測試也一起沒跑到，見最後的提醒')
        return

    def node_check(code, label, is_module=False):
        fd, tmp = tempfile.mkstemp(suffix='.mjs' if is_module else '.js')
        try:
            with os.fdopen(fd, 'w', encoding='utf-8') as f:
                f.write(code)
            # ⚠️ 同上：不指定編碼的話，node 的錯誤訊息在繁中 Windows 上
            #    會用 cp950 解碼而炸掉（檔名、訊息都可能含非 ASCII）。
            r = subprocess.run([node, '--check', tmp], capture_output=True,
                               text=True, encoding='utf-8', errors='replace')
            if r.returncode:
                line = next((l for l in r.stderr.splitlines()
                             if 'Error' in l or 'error' in l), r.stderr.strip()[:120])
                errors.append(f'{label}：JS 語法錯誤 — {line.strip()}')
        finally:
            os.unlink(tmp)

    for path in all_scripts():
        node_check(open(path, encoding='utf-8').read(), rel(path))

    for path in all_pages():
        name = rel(path)
        s = open(path, encoding='utf-8').read()
        n = 0
        for attrs, code in re.findall(r'<script([^>]*)>(.*?)</script>', s, re.S):
            if 'src=' in attrs or 'babel' in attrs or not code.strip():
                continue
            n += 1
            node_check(code, f'{name} 第 {n} 個 script', is_module='module' in attrs)


# ── 4. 關鍵檔案是否齊全 ─────────────────────────────────
def check_required():
    required = ['index.html', '.nojekyll',
                'shared/guard.js', 'shared/grading.js',
                'shared/sso.js', 'shared/report.js']
    for t in TERMS:
        required += [f'{t}/config.js', f'{t}/hub.html']
    for r in required:
        if not os.path.exists(os.path.join(ROOT, r)):
            errors.append(f'缺少必要檔案：{r}')


# ── 5. 名冊設定一致性（★ 會讓全班登不進去的那種錯）──────
def check_roster():
    """
    hub 的登入判斷看的是 roster 的 `hasCode` 旗標，
    所以 config 的 COLLECTIONS.ROSTER 必須指向共用的 roster 集合。
    指到舊的 {學期}-roster 會讓全班被判定成首次登入。
    """
    for t in TERMS:
        hub = os.path.join(ROOT, t, 'hub.html')
        cfg_path = os.path.join(ROOT, t, 'config.js')
        if not os.path.exists(hub) or not os.path.exists(cfg_path):
            continue
        if 'hasCode' not in open(hub, encoding='utf-8').read():
            continue                       # 還是舊版 hub，不適用

        cfg = open(cfg_path, encoding='utf-8').read()
        m_col = re.search(r"ROSTER:\s*'([^']+)'", cfg)
        m_shared = re.search(r"SHARED:\s*\{[^}]*?ROSTER:\s*'([^']+)'", cfg, re.S)
        if not m_col or not m_shared:
            continue
        if m_col.group(1) != m_shared.group(1):
            errors.append(
                f'{t}/config.js：hub 已改用 hasCode 判斷，但 COLLECTIONS.ROSTER 還是 '
                f'「{m_col.group(1)}」，應為「{m_shared.group(1)}」，'
                '否則全班會被當成首次登入。')


# ── 6. 批次檔換行（Windows 的 .bat 必須是 CRLF）──────────
def check_bat_crlf():
    """
    .bat 只要變成 LF 換行，cmd 解析 goto／標籤／括號區塊就會錯亂，
    典型症狀是莫名其妙的「系統找不到指定的路徑」。
    """
    for path in glob.glob(os.path.join(ROOT, '*.bat')):
        raw = open(path, 'rb').read()
        if b'\n' in raw and b'\r\n' not in raw:
            errors.append(f'{os.path.basename(path)}：換行是 LF，Windows 批次檔必須用 CRLF')


# ── 7. 學期鎖：測試帳號清單前後端必須一致 ───────────────
def check_test_ids():
    """
    測試帳號豁免清單在兩個地方各有一份：
      shared/semester.js     前端（擋畫面）
      shared/firestore.rules 後端（擋寫入）
    安全規則沒辦法載入 JS，所以只能複製。只改一邊會出現
    「畫面進得去但存不了進度」這種很難查的狀況，這裡守住。
    """
    js = os.path.join(ROOT, 'shared', 'semester.js')
    rl = os.path.join(ROOT, 'shared', 'firestore.rules')
    if not (os.path.exists(js) and os.path.exists(rl)):
        return

    m = re.search(r'TEST_IDS\s*=\s*\[([^\]]*)\]', open(js, encoding='utf-8').read())
    n = re.search(r'isTestAccount\(sid\)\s*\{[^}]*?sid in \[([^\]]*)\]',
                  open(rl, encoding='utf-8').read(), re.S)
    if not m or not n:
        warns.append('找不到 TEST_IDS 或 isTestAccount，略過測試帳號一致性檢查')
        return

    ids = lambda t: sorted(x.strip().strip('\'"') for x in t.split(',') if x.strip())
    a, b = ids(m.group(1)), ids(n.group(1))
    if a != b:
        errors.append('學期鎖的測試帳號清單不一致：\n'
                      f'     semester.js     → {a}\n'
                      f'     firestore.rules → {b}\n'
                      '     兩邊必須相同，否則畫面進得去但進度存不了。')


# ── 7.3 金鑰外洩防線（★ 最高優先）────────────────────────
def check_secrets():
    """
    擋住「私密金鑰被 commit 進來」。

    ★ 2026-08-04 真的發生過：一把 firebase-adminsdk 服務帳戶金鑰
      被放在 repo 根目錄，`git add -A` 直接掃進來，推上公開 repo。
      那把金鑰等於資料庫的完整管理權限。

      這種錯的特性是「一次就毀了」——事後刪檔、改寫歷史都救不回來，
      唯一有效的處置是把金鑰作廢重發。所以這裡擋在 commit 之前。

    掃兩種訊號：
      ① 檔名長得像金鑰
      ② 檔案內容有服務帳戶 JSON 的特徵欄位
    只掃「git 追蹤中或即將加入」的檔案不容易做到，
    這裡直接掃工作目錄裡的可疑檔案，寧可多問一次。
    """
    import fnmatch
    NAME_PATTERNS = ['*firebase-adminsdk*.json', '*service-account*.json',
                     '*serviceAccount*.json', '*-key.json', '*.pem']
    MARKERS = ('"type": "service_account"', '"private_key"', 'BEGIN PRIVATE KEY')

    ignored = set()
    gi = os.path.join(ROOT, '.gitignore')
    if os.path.exists(gi):
        ignored = {l.strip() for l in open(gi, encoding='utf-8') if l.strip() and not l.startswith('#')}

    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames
                       if d not in ('.git', 'node_modules', '_archive')
                       and not d.startswith('course_115')]
        for fn in filenames:
            path = os.path.join(dirpath, fn)
            name = rel(path)
            hit = any(fnmatch.fnmatch(fn, p) for p in NAME_PATTERNS)
            if not hit and fn.endswith('.json') and os.path.getsize(path) < 20000:
                try:
                    txt = open(path, encoding='utf-8', errors='ignore').read()
                    hit = any(m in txt for m in MARKERS)
                except OSError:
                    pass
            if not hit:
                continue
            covered = any(fnmatch.fnmatch(fn, p) for p in ignored)
            if covered:
                warns.append(f'{name} 看起來是私密金鑰（已被 .gitignore 排除，不會進版本控制）'
                             '。建議還是別放在 repo 資料夾裡，改放 Colab Secrets。')
            else:
                errors.append(f'❗ {name} 看起來是私密金鑰，而且**沒有**被 .gitignore 排除。'
                              '推上去等於公開資料庫的管理權限。'
                              '請把它移出這個資料夾，或加進 .gitignore。')


# ── 7.4 每支 config 都要有 HUB_PAGE ─────────────────────
def check_hub_page():
    """
    guard.js 與 shared/grader.html 都靠 CONFIG.HUB_PAGE 組出闖關基地的網址。

    ★ 為什麼要檢查而不是在程式裡寫後備值：
      後備值 `CONFIG.HUB_PAGE || 'hub.html'` 會讓死連結檢查看到一個
      無法解析的字串常數而誤報；更糟的是它會把「設定漏了」變成
      靜悄悄可以跑，等到檔名一改才 404。在這裡擋住比較實在。
    """
    for t in TERMS:
        p = os.path.join(ROOT, t, 'config.js')
        if not os.path.exists(p):
            continue
        m = re.search(r"HUB_PAGE:\s*'([^']+)'", open(p, encoding='utf-8').read())
        if not m:
            errors.append(f'{t}/config.js：缺少 HUB_PAGE（guard.js 與 shared/grader.html 要用它組網址）')
            continue
        target = os.path.join(ROOT, t, m.group(1))
        if not os.path.exists(target):
            errors.append(f'{t}/config.js：HUB_PAGE 指到不存在的 {m.group(1)}')


# ── 7.5 舊檔名前綴殘留 ──────────────────────────────────
def check_old_prefix():
    """
    整併成單一 repo 時，檔名去掉了學期前綴：
        11502_flowchart.html → 11502/flowchart.html

    但有些參照是「用字串拼出來的」，例如
        location.replace(term + '_hub.html')
    死連結檢查看不到這種寫法（它只認完整的引號字串），
    結果 guard.js 整整導向了一個不存在的檔案，
    任何直接貼網址進來的學生都吃 404 —— 而檢查還顯示全部通過。

    所以這裡改用「找舊檔名的樣子」：115xx_ 開頭又接 .html 的東西，
    以及 '_hub.html' 這種拼接殘骸。
    """
    # 不比對完整檔名，而是看「同一行裡同時出現學期前綴和 .html」——
    # 因為殘留可能寫成正規式（/^11501_[\w.-]+\.html/）或字串拼接（term + '_hub.html'），
    # 逐字比對檔名兩種都抓不到。
    prefix = re.compile(r'115\d{2}_')
    joined = re.compile(r'''['"]_[\w.\-]*\.html['"]''')
    # ⚠️ .ipynb 也要掃。2026-08-26 發現 shared/backend.ipynb 的標題還寫著
    #    「115 學年下學期 課程後端（11502_backend）」，而內文講的是 11501 的
    #    集合和檔名 —— 標題和內文自相矛盾，是併成單一 repo 時留下的殘骸。
    #    這個檢查本來只看 HTML／JS，所以一年都沒抓到。
    #    ★ notebook 是老師每次上課都會打開的東西，寫錯的代價不比程式碼小。
    nbs = sorted(glob.glob(os.path.join(ROOT, 'shared', '*.ipynb')))
    for path in all_pages() + all_scripts() + nbs:
        name = rel(path)
        try:
            s = strip_comments(open(path, encoding='utf-8').read())
        except (UnicodeDecodeError, FileNotFoundError):
            continue
        for i, line in enumerate(s.split('\n'), 1):
            if '.html' in line and prefix.search(line):
                errors.append(f'{name} 第 {i} 行：帶學期前綴的舊檔名（{prefix.search(line).group()}….html）。'
                              '檔名已改成「學期資料夾／不帶前綴」，這個參照會 404。')
            m = joined.search(line)
            if m:
                errors.append(f'{name} 第 {i} 行：拼接用的檔名片段 {m.group()}。'
                              '這是舊的 `{學期} + \'_xxx.html\'` 寫法，會導到不存在的檔案。')


# ── 7.6 兩學期的單元清單是不是還沒改 ────────────────────
def check_units_copied():
    """
    UNITS（單元代號＋名稱）是課程內容，兩學期不可能完全一樣。
    完全一樣就代表其中一邊還是複製過來的還沒改。

    這裡只給「提醒」不擋提交：課程本來就會晚一點才定案，
    每次 commit 都被擋住只會讓人把檢查關掉。
    """
    seen = {}
    for t in TERMS:
        p = os.path.join(ROOT, t, 'config.js')
        if not os.path.exists(p):
            continue
        m = re.search(r'UNITS:\s*\[(.*?)\]\s*,', open(p, encoding='utf-8').read(), re.S)
        if m:
            seen[t] = re.sub(r'\s+', '', m.group(1))

    terms = sorted(seen)
    for i in range(len(terms)):
        for j in range(i + 1, len(terms)):
            if seen[terms[i]] == seen[terms[j]]:
                warns.append(f'{terms[i]} 與 {terms[j]} 的 CONFIG.UNITS 完全相同，'
                             '其中一邊八成還是複製來的。單元代號同時是 AI 批改星數的 key '
                             '與作品備份的檔名編號，定案後記得只改 config.js。')


# ── 8. 每週評分的起算日 ─────────────────────────────────
def check_term_start():
    """
    TERM_START 是「第 1 週的星期一」，每週評分與出席週次都以它為準。

    擋兩件事：
      ① 兩學期填成同一天 —— 幾乎一定是複製忘了改，
         下學期的週次會從上學期開始算，成績全錯。
      ② 不是星期一 —— 週次會整個偏移。
    """
    seen = {}
    for t in TERMS:
        p = os.path.join(ROOT, t, 'config.js')
        if not os.path.exists(p):
            continue
        m = re.search(r"TERM_START:\s*'(\d{4}-\d{2}-\d{2})'", open(p, encoding='utf-8').read())
        if not m:
            continue
        d = m.group(1)
        seen.setdefault(d, []).append(t)

        try:
            import datetime
            if datetime.date.fromisoformat(d).weekday() != 0:
                errors.append(f'{t}/config.js：TERM_START {d} 不是星期一，週次會整個偏移')
        except ValueError:
            errors.append(f'{t}/config.js：TERM_START {d} 不是合法日期')

    for d, terms in seen.items():
        if len(terms) > 1:
            errors.append('／'.join(terms) + f' 的 TERM_START 都是 {d}。'
                          '兩學期不可能同一天開學，八成是複製忘了改 —— '
                          '週次算錯會讓每週評分整批失準。')


# ── 7.8 積木名稱要和 Scratch 官方繁中一致 ────────────────
def check_scratch_names():
    """
    積木模擬器上的字，必須和學生打開真的 Scratch 看到的一模一樣。

    ★ 為什麼值得一個檢查：
      名字取得「比較白話」是很自然的衝動 —— 落筆、提筆、全部擦掉，
      唸起來確實比下筆、停筆、筆跡全部清除順。
      但學生要在兩邊來回：模擬器練完，回 Scratch 找不到那塊積木，
      是我們自己造出來的障礙。這種錯不會有任何錯誤訊息，
      只會變成「老師，我找不到那個積木」，所以要在提交前擋。

    下面的字串抄自 Scratch 官方翻譯庫 scratch-l10n（zh-tw），
    只收模擬器實際用到的：
      editor/blocks/zh-tw.json      一般積木
      editor/extensions/zh-tw.json  畫筆等擴充積木
    模擬器裡標了「★自訂」的積木（Scratch 沒有對應的單塊積木）不在此列。
    """
    p = os.path.join(ROOT, 'shared', 'blocks.js')
    if not os.path.exists(p):
        return
    src = open(p, encoding='utf-8').read()

    # 積木代號 → Scratch 官方繁中（%n／%s 是我們的參數欄位，對應官方的 %1 %2）
    OFFICIAL = {
        'events.whenflag':  '當 %flag 被點擊',      # EVENT_WHENFLAGCLICKED「當 %1 被點擊」
        'motion.move':      '移動 %n 點',            # MOTION_MOVESTEPS
        'motion.turnright': '右轉 ↻ %n 度',          # MOTION_TURNRIGHT「右轉 %1 %2 度」
        'motion.turnleft':  '左轉 ↺ %n 度',          # MOTION_TURNLEFT
        'motion.goto':      '定位到 x:%n y:%n',      # MOTION_GOTOXY（冒號後沒有空格）
        'motion.changey':   'y 改變 %n',             # MOTION_CHANGEYBY
        'looks.say':        '說出 %s',               # LOOKS_SAY（不是「說」）
        'looks.sayfor':     '說出 %s 持續 %n 秒',     # LOOKS_SAYFORSECS
        'looks.next':       '造型換成下一個',          # LOOKS_NEXTCOSTUME（不是「下一個造型」）
        'looks.change':     '尺寸改變 %n',           # LOOKS_CHANGESIZEBY
        'sound.play':       '播放音效 %s',           # SOUND_PLAY
        'control.wait':     '等待 %n 秒',            # CONTROL_WAIT
        'control.repeat':   '重複 %n 次',            # CONTROL_REPEAT
        'data.setvar':      '變數 %s 設為 %n',       # DATA_SETVARIABLETO（不是「設定…為」）
        'data.changevar':   '變數 %s 改變 %n',       # DATA_CHANGEVARIABLEBY
        'pen.clear':        '筆跡全部清除',           # pen.clear（不是「全部擦掉」）
        'pen.down':         '下筆',                  # pen.penDown（不是「落筆」）
        'pen.up':           '停筆',                  # pen.penUp（不是「提筆」）
        'my.define':        '定義 %s',               # PROCEDURES_DEFINITION
    }
    CATS = {'my': '函式積木', 'pen': '畫筆', 'motion': '動作', 'looks': '外觀',
            'sound': '音效', 'events': '事件', 'control': '控制', 'data': '變數'}

    for bid, want in OFFICIAL.items():
        m = re.search(r"'" + re.escape(bid) + r"':\s*\{[^}]*?label:\s*'([^']*)'", src)
        if not m:
            warns.append(f'blocks.js 找不到積木 {bid}，略過名稱比對')
            continue
        if m.group(1) != want:
            errors.append(f'積木 {bid} 的名稱和 Scratch 官方繁中不一樣：\n'
                          f'     現在寫的 → 「{m.group(1)}」\n'
                          f'     Scratch  → 「{want}」\n'
                          '     學生要在模擬器和 Scratch 之間來回，名字必須一模一樣。')

    for cat, want in CATS.items():
        m = re.search(r'\b' + cat + r":\s*\{\s*name:\s*'([^']*)'", src)
        if m and m.group(1) != want:
            errors.append(f'積木分類 {cat} 叫「{m.group(1)}」，Scratch 官方是「{want}」')


# ── 7.9 關卡答案要和老師的 Scratch 原始檔一致 ─────────────
def check_wording():
    """
    關卡說明的用詞：同一個東西不能有三個名字。

    ★ 為什麼要擋
      課本（翰林 114 資科 2 下 4-2）叫「副程式」，
      Scratch 官方繁中的分類叫「函式積木」。
      學生同時看課本和網站，兩個名字已經是負擔；第三個「自訂積木」
      是我自己發明的，課本沒有、Scratch 也沒有 —— 純粹是多出來的翻譯成本。

    規則（也寫在 11502/content/blocks.js 檔頭）：
      · 積木上、調色盤上的字 → Scratch 官方，一字不改
      · 說明、提示裡講概念   → 課本的「副程式」

    ⚠️ 只檢查「會被學生看到的字」，也就是引號裡的字串。
       程式註解裡怎麼寫都行 —— 註解是寫給改程式的人看的，
       強迫註解也統一，只會逼人為了過檢查而寫得不清楚。
    """
    bad = '自訂積木'
    targets = ['11502/content/blocks.js', '11501/content/flowchart.js', 'shared/blocks.js']
    for t in targets:
        path = os.path.join(ROOT, *t.split('/'))
        if not os.path.exists(path):
            continue
        with open(path, encoding='utf-8') as f:
            src = strip_comments(f.read())
        for m in re.finditer(r"'([^'\n]*)'|\"([^\"\n]*)\"", src):
            txt = m.group(1) or m.group(2) or ''
            if bad in txt:
                errors.append(
                    f'{t} 第 {src[:m.start()].count(chr(10)) + 1} 行的顯示文字寫了「{bad}」：'
                    f'課本叫「副程式」、Scratch 叫「函式積木」，不要有第三種講法'
                    f'（規則寫在 11502/content/blocks.js 檔頭）')


def check_sb3_levels():
    """
    把 Claude outputs/reference-sb3/*.sb3（老師課堂用的原始檔）直接解出來，
    和 11502/content/blocks.js 裡寫的答案逐格比對。

    ★ 為什麼要比：
      模擬器的答案是人抄過去的，抄錯一個數字不會有任何徵兆 ——
      學生照課堂投影片組出來卻被判錯，只會以為自己不會。
      「我看起來一樣」不算檢查，這裡是機器逐格比。

    ★ 2026-12-29：.sb3 是完整解答，搬出公開的 repo，放在老師電腦（git 忽略）。
      老師電腦上照樣比對；別台電腦沒有那個資料夾就跳過。

    只比對得出對應關係的關卡；沒有 .sb3 的關卡（例如第 3 關）不管。
    """
    import zipfile, json as _json
    refdir = os.path.join(ROOT, 'Claude outputs', 'reference-sb3')
    lvpath = os.path.join(ROOT, '11502', 'content', 'blocks.js')
    if not os.path.isdir(refdir) or not os.path.exists(lvpath):
        return

    # 檔名 → 單元代號。新增參考檔時在這裡加一行。
    # ⚠️ 2026-08-12：這裡原本寫的是舊代號 2-1-1／2-1-2。
    #    11502 改用課本章節編號（4-2-1／4-2-2）時漏了這一支，
    #    於是下面那句 `uid not in levels` 一直成立 →  continue → 整個比對安靜地死掉。
    #    改名時沒有人會想到來看 check.py，所以下面補了一條「代號查無此關就報錯」。
    PAIRS = {'11502_單元一.sb3': '4-2-1', '11502_單元二.sb3': '4-2-2'}
    OPS = {'event_whenflagclicked': 'events.whenflag', 'pen_clear': 'pen.clear',
           'pen_penDown': 'pen.down', 'pen_penUp': 'pen.up',
           'motion_turnright': 'motion.turnright', 'motion_turnleft': 'motion.turnleft',
           'motion_gotoxy': 'motion.goto', 'control_repeat': 'control.repeat',
           'control_wait': 'control.wait'}

    def n(x):
        f = float(x)
        return int(f) if f == int(f) else f

    def convert(bl):
        def raw(b, name):
            inp = b.get('inputs', {}).get(name)
            if not inp:
                return None
            v = inp[1]
            return v[1] if isinstance(v, list) else bl.get(v)

        def walk(k):
            out = []
            while k:
                b = bl[k]
                op = b['opcode']
                if op == 'procedures_definition':
                    mut = bl[b['inputs']['custom_block'][1]]['mutation']
                    code = mut['proccode']
                    try:
                        names = _json.loads(mut.get('argumentnames', '[]'))
                    except (ValueError, TypeError):
                        names = []
                    # 有參數的定義：積木名 ＋ 參數名（參數名也是學生自己取的）
                    node = {'id': 'my.definep' if ' %' in code else 'my.define',
                            'args': [code.split(' %')[0]] + (names[:1] if ' %' in code else []),
                            'children': walk(b.get('next'))}
                    out.append(node)
                    return out                       # 定義底下整串都是它的內容
                if op == 'procedures_call':
                    code = b['mutation']['proccode']
                    ids = _json.loads(b['mutation']['argumentids'])
                    out.append({'id': 'my.callp', 'args': [code.split(' %')[0], n(b['inputs'][ids[0]][1][1])]}
                               if ids else {'id': 'my.call', 'args': [code.split(' %')[0]]})
                elif op == 'motion_movesteps':
                    v = raw(b, 'STEPS')
                    if isinstance(v, dict):
                        # 空格裡塞著一顆橢圓積木（函式的參數），不是寫死的數字
                        pname = v.get('fields', {}).get('VALUE', [''])[0]
                        out.append({'id': 'motion.move',
                                    'args': [{'id': 'arg.param', 'args': [pname]}]})
                    else:
                        out.append({'id': 'motion.move', 'args': [n(v)]})
                elif op in OPS:
                    node = {'id': OPS[op]}
                    if op == 'motion_gotoxy':
                        node['args'] = [n(raw(b, 'X')), n(raw(b, 'Y'))]
                    elif op == 'control_repeat':
                        node['args'] = [n(raw(b, 'TIMES'))]
                        sub = b['inputs'].get('SUBSTACK')
                        node['children'] = walk(sub[1]) if sub else []
                    elif op == 'control_wait':
                        node['args'] = [n(raw(b, 'DURATION'))]
                    elif op in ('motion_turnright', 'motion_turnleft'):
                        node['args'] = [n(raw(b, 'DEGREES'))]
                    out.append(node)
                else:
                    raise KeyError(op)
                k = b.get('next')
            return out

        tops = [k for k, b in bl.items() if isinstance(b, dict) and b.get('topLevel')]
        tops.sort(key=lambda k: 0 if bl[k]['opcode'] == 'procedures_definition' else 1)
        r = []
        for t in tops:
            r += walk(t)
        return r

    # 用 node 把 blocks.js 的 goal 讀出來（它是 JS，不是 JSON）
    #
    # ⚠️ 2026-08-12 踩到的坑：原本是把**整個檔案的內容**當成 node -e 的參數傳。
    #    blocks.js 長到 14 萬字之後，超過單一參數的長度上限（Linux 是 128KB），
    #    subprocess 直接丟 OSError「Argument list too long」——
    #    而那個例外被下面的 except 接住，變成一行警告就跳過了。
    #    也就是說：**與 .sb3 的比對安靜地停掉了，而畫面上還是印✅**。
    #    ⇒ 改成把「檔案路徑」傳進去，讓 node 自己讀。檔案再長都不會爆。
    #
    # ⚠️ 而且「node 沒裝」和「資料讀不出來」要分開講。
    #    混成同一句的話，真的壞掉時看起來就像環境問題。
    import subprocess
    if not _find_node():
        warns.append('找不到 node，略過與 .sb3 的比對（不是失敗，是這台機器沒裝）')
        return
    try:
        out = subprocess.run(
            ['node', '-e',
             "global.window = {};"
             "(0, eval)(require('fs').readFileSync(process.argv[1], 'utf8'));"
             "console.log(JSON.stringify(window.BLOCK_LEVELS));",
             lvpath],
            # ⚠️ 同上：一律寫死 utf-8，不要看系統語系
            capture_output=True, text=True, timeout=20,
            encoding='utf-8', errors='replace')
        if out.returncode != 0:
            # 挑「看得懂的那一行」—— node 的錯誤訊息最後一行常常只是版本號
            lines = (out.stderr or '').strip().splitlines()
            hint = next((l.strip() for l in lines if 'Error' in l or 'error' in l),
                        (lines[0].strip() if lines else ''))
            errors.append('11502 關卡資料讀不出來，與 .sb3 的比對沒跑到'
                          + ('：' + hint[:160] if hint else ''))
            return
        levels = _json.loads(out.stdout)
    except (OSError, ValueError, _json.JSONDecodeError) as e:
        errors.append('11502 關卡資料讀不出來，與 .sb3 的比對沒跑到：%s' % e)
        return

    def norm(x):
        def a(v):
            return norm(v) if isinstance(v, dict) else v      # 空格裡可能是一顆橢圓積木
        d = {'id': x['id']}
        if x.get('args') is not None:
            d['args'] = [a(v) for v in x['args']]
        if x.get('children') is not None:
            d['children'] = [norm(c) for c in x['children']]
        return d

    for fn, uid in PAIRS.items():
        path = os.path.join(refdir, fn)
        if not os.path.exists(path):
            warns.append(f'找不到 {fn}，略過這一關與 .sb3 的比對')
            continue
        # ★ 代號對不上要**吵**，不可以安靜跳過。
        #   安靜跳過的話，關卡改名的那一刻這個比對就死了，
        #   而畫面上還是印 ✅ —— 2026-08-12 就是這樣死了一整天。
        if uid not in levels:
            errors.append(f'check.py 的 PAIRS 指到不存在的關卡代號 {uid}'
                          f'（{fn} 沒有比對到）—— 關卡改名時忘了同步這裡')
            continue
        try:
            with zipfile.ZipFile(path) as z:
                proj = _json.loads(z.read('project.json').decode('utf-8'))
            tgt = [t for t in proj['targets'] if t.get('blocks')][0]
            want = [norm(x) for x in convert(tgt['blocks'])]
        except KeyError as e:
            warns.append(f'{fn} 用到模擬器還沒有的積木（{e.args[0]}），略過這一關的比對')
            continue
        except (zipfile.BadZipFile, ValueError, IndexError):
            warns.append(f'{fn} 讀不開，略過比對')
            continue

        got = [norm(x) for x in levels[uid]['goal']]
        if got != want:
            errors.append(f'第 {uid} 關的答案和 {fn} 不一致 —— '
                          '學生照課堂教材組出來會被判錯。\n'
                          f'     .sb3   → {_json.dumps(want, ensure_ascii=False)}\n'
                          f'     關卡   → {_json.dumps(got, ensure_ascii=False)}')


# ── 7.10 Python 測試（pre-commit 只跑 *.test.js，跑不到這些）─────
def check_py_tests():
    """跑 shared/tests/*.test.py。

    ⚠️ 為什麼掛在這裡而不是 pre-commit：
       那支 hook 的測試迴圈寫死了 `shared/tests/*.test.js`，
       Python 測試放進 tests/ 也不會被執行 —— 而且改 hook 之後
       老師要重跑一次「安裝檢查掛鉤.bat」才生效，
       忘了重跑就是又一個「看起來有保護、其實沒有」的狀況。
       check.py 本來就一定會被 hook 呼叫，掛這裡最穩。

    ★ 和 hook 的做法一致：缺套件不算失敗，真的紅了才擋。
    """
    # ⚠️ ROOT 是字串不是 pathlib.Path —— 這裡一律用 os.path。
    d = os.path.join(ROOT, 'shared', 'tests')
    if not os.path.isdir(d):
        return
    for f in sorted(glob.glob(os.path.join(d, '*.test.py'))):
        name = os.path.basename(f)
        try:
            # ⚠️⚠️ encoding 一定要寫死 utf-8。
            #    text=True 但不指定編碼時，Python 會用**系統語系**去解碼子程序的
            #    輸出 —— 在老師的 Windows 上那是 cp950，而測試印的是 UTF-8 的
            #    ✅ ❌ ⚠️（✅ 的第一個位元組就是 0xe2）。
            #    2026-09-03 老師實際看到的是三條這個：
            #        Exception in thread Thread-1 (_readerthread)
            #        UnicodeDecodeError: 'cp950' codec can't decode byte 0xe2
            #    ★ 更糟的是它**不會讓檢查失敗** —— 炸的是 subprocess 內部的
            #      讀取執行緒，r.returncode 照樣是 0，於是畫面上印一堆
            #      traceback 卻結論「檢查通過」。而真的有測試紅了的時候，
            #      下面那行 r.stdout + r.stderr 會因為 None 直接 TypeError，
            #      hook 只會說「檢查程式本身出錯了」，看不到是哪一條紅。
            #    ⇒ 寫死 utf-8（測試那端也各自 reconfigure 成 utf-8），
            #      errors='replace' 讓萬一有壞位元組也只是顯示成 ?，不會中斷。
            r = subprocess.run([sys.executable, f],
                               capture_output=True, text=True, timeout=120,
                               encoding='utf-8', errors='replace')
        except Exception as e:                      # noqa: BLE001
            warns.append(f'{name} 跑不起來（{e}）—— 沒測到，不是通過')
            continue
        if r.returncode != 0:
            # ⚠️ 用 `or ''`：串流真的拿不到時不要再變成 TypeError，
            #    那會把「測試紅了」蓋成「檢查程式壞了」。
            bad = [l.strip() for l in ((r.stdout or '') + (r.stderr or '')).split('\n')
                   if l.strip().startswith('❌')]
            errors.append(f'{name} 沒過：' +
                          ('；'.join(bad[:4]) if bad
                           else f'（看完整輸出：python shared/tests/{name}）'))


def backend_fingerprint():
    """repo 這一份 colab_server.py 的內容指紋（sha1 前 8 碼）。

    ⚠️⚠️ 2026-09-02 老師問「backend.ipynb 目前是最新版本嗎」。
       檔案本身好查（git 就知道），難的是**Colab 上跑的那份是不是它**。
       SERVER_VERSION 是手寫的日期，而 09-01 那三次改動都沒動到它 ——
       老師看到 "2026-08-26" 時分不出「跑的是舊版」還是「沒人改字串」。
       ★ 和 firestore.rules 一樣的病：手動維護的日期一定會漂，
         而且漂掉時沒有任何徵兆。
    ⇒ 這裡印出 repo 版的指紋，後端的 /api/health 會回報它算出來的那份，
      兩個 8 位數字一比就知道 Colab 跑的是不是這一份。

    ⚠️ 算法要和後端的 _server_fingerprint() 完全一致：
       %%writefile 寫出的是「cell 內容去掉第一行」，
       而且兩邊都先 .strip()（吸收結尾換行的差異，
       不然會變成每次都說不一致的假警報 —— 比沒有更糟）。
    """
    # ⚠️ check.py 頂層只 import os/re/sys/glob/shutil/subprocess/tempfile，
    #    io 和 json 都沒有 —— 在這裡就地 import，不要假設它們在。
    import hashlib
    import io as _io
    import json as _json
    nb_path = os.path.join(ROOT, 'shared', 'backend.ipynb')
    if not os.path.isfile(nb_path):
        return None
    try:
        with _io.open(nb_path, encoding='utf-8') as f:
            nb = _json.load(f)
    except Exception:                               # noqa: BLE001
        return None
    # ⛔⛔ 2026-09-05：這裡原本**只算 colab_server.py**。
    #    而 scratch_grader_core.py 裡是 load_config、single_agent_grading、
    #    parse_chain_recursive —— 決定學生分數的東西全在那一格。
    #    ★ 當天的實例：model_name 那個 bug 修在 core，指紋從頭到尾沒變 ——
    #      老師只比指紋會看到「一樣」，然後以為不必重跑步驟 2。
    #    ⇒ 兩格都算。順序 core 在前、server 在後，中間一個 \n；
    #      演算法要和 colab_server.py 的 _combined_fingerprint() 完全一致，
    #      改一邊就要改另一邊，不然會變成永遠不一致的假警報。
    def _one(marker):
        for cell in nb.get('cells', []):
            src = ''.join(cell.get('source', []))
            if src.startswith('%%writefile ' + marker):
                body = '\n'.join(src.split('\n')[1:]).strip()
                return hashlib.sha1(body.encode('utf-8')).hexdigest()[:8]
        return None

    core = _one('scratch_grader_core.py')
    server = _one('colab_server.py')
    if not core or not server:
        return None
    joined = core + '\n' + server
    return (hashlib.sha1(joined.encode('utf-8')).hexdigest()[:8], core, server)


def main():
    log('檢查中…\n')
    check_empty()
    check_required()
    check_html()
    check_js()
    check_roster()
    check_bat_crlf()
    check_test_ids()
    check_secrets()
    check_hub_page()
    check_old_prefix()
    check_units_copied()
    check_term_start()
    check_scratch_names()
    check_sb3_levels()
    check_wording()
    check_py_tests()

    if warns:
        for w in warns:
            log(f'  ⚠️  {w}')
        log('')

    if errors:
        print('❌ 檢查沒過，先修好再推送：\n')
        for e in errors:
            print(f'   • {e}')
        print(f'\n共 {len(errors)} 個問題。')
        return 1

    fp = backend_fingerprint()
    if fp:
        # ★ 分開印兩份：合起來的那個拿去和 /api/health 的 fingerprint 比；
        #   兩個分項是「對不上時，到底是哪一格沒重跑」的答案。
        log(f'✅ 檢查通過，可以推送。（後端指紋 {fp[0]} —— '
            f'和 /api/health 回報的 fingerprint 比對，'
            f'就知道 Colab 跑的是不是這一份）')
        log(f'   分項：core {fp[1]}（步驟 2）／server {fp[2]}（步驟 3）'
            f' —— 對不上的那一格就是沒重跑的那一格')
    else:
        log('✅ 檢查通過，可以推送。')
    return 0


if __name__ == '__main__':
    sys.exit(main())
