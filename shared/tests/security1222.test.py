# 上學期後端：老師功能要驗老師身分（2026-12-22）
# 跑法：python3 shared/tests/security1222.test.py
#
# ⛔ 起因：_require_admin() 原本「一律放行」，而 ngrok 網址寫在公開的 config.js ⇒
#    Colab 開著時，知道網址的人不用登入就能讀全部批改紀錄、改設定、取消任何學生的通關。
import ast, io, json, os, sys, time, types
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
P = [0, 0]
def ok(c, l):
    P[0 if c else 1] += 1
    print(('  ✅ ' if c else '  ❌ ') + l)

nb = json.load(io.open(os.path.join(ROOT, 'shared', 'backend.ipynb'), encoding='utf-8'))
SRC = ''.join(nb['cells'][8]['source']).split('\n', 1)[1]
tree = ast.parse(SRC)

print('── ① 每一支老師端點的第一件事都是驗身分 ──')
TEACHER_READS = {'/api/grade-stats', '/api/grade-log', '/api/dupe-works', '/api/dupe-shots'}
seen = set()
for fn in [n for n in tree.body if isinstance(n, ast.FunctionDef)]:
    for d in fn.decorator_list:
        if not (isinstance(d, ast.Call) and getattr(d.func, 'attr', '') == 'route'):
            continue
        url = d.args[0].value
        if not (url.startswith('/api/teacher/') or url in TEACHER_READS):
            continue
        seen.add(url)
        body = [s for s in fn.body if not (isinstance(s, ast.Expr) and isinstance(s.value, ast.Constant))]
        first, second = body[0], body[1]
        good = (isinstance(first, ast.Assign) and isinstance(first.value, ast.Call)
                and getattr(first.value.func, 'id', '') == '_require_admin'
                and isinstance(second, ast.If) and isinstance(second.body[0], ast.Return))
        ok(good, '★★★ ' + url)
ok(TEACHER_READS <= seen and len([u for u in seen if u.startswith('/api/teacher/')]) >= 13, '端點都有檢查到（%d 支）' % len(seen))

print('\n── ② 真的打一次 ──')
try:
    from flask import Flask, request, jsonify
except ImportError:
    print('  （本機沒有 flask，略過這一段）')
else:
    seg = SRC[SRC.index('# ── 老師身分（2026-12-22）'):SRC.index('def _cfg(unit=')]
    app = Flask('t')
    ns = dict(app=app, request=request, jsonify=jsonify, core=types.SimpleNamespace(FIREBASE={'project_id': 'p'}))
    exec(seg, ns)
    N = [0]
    T = {'teacher': ('suyungsheng@mail.qfm.kh.edu.tw', True, 3600), 'stu': ('qfm1410101@mail.qfm.kh.edu.tw', True, 3600),
         'fake': ('suyungsheng@mail.qfm.kh.edu.tw', False, 3600), 'old': ('suyungsheng@mail.qfm.kh.edu.tw', True, -5)}
    def verify(t):
        N[0] += 1
        if t not in T:
            raise ValueError('bad')
        e, v, s = T[t]
        return {'email': e, 'email_verified': v, 'exp': time.time() + s}
    ns['VERIFY_TOKEN'] = verify
    @app.route('/x', methods=['GET', 'POST'])
    def x():
        return ns['_require_admin']() or 'ok'
    c = app.test_client()
    ok(c.post('/x', json={}).status_code == 403 and c.get('/x').status_code == 403, '★★★ 沒帶憑證 ⇒ 403')
    ok(c.post('/x', json={'idToken': 'stu'}).status_code == 403, '★★★ 學生的憑證 ⇒ 403')
    ok(c.post('/x', json={'idToken': 'fake'}).status_code == 403, '★★★ email 沒驗證過 ⇒ 403')
    ok(c.post('/x', json={'idToken': '亂寫'}).status_code == 403, '★★★ 假憑證 ⇒ 403')
    ok(c.post('/x', json=['teacher']).status_code == 403, '內容不是物件 ⇒ 403，不會當掉')
    ok(c.get('/x?idToken=teacher').status_code == 403, '★★ 網址上的憑證不收（網址會被記下來）')
    ok(c.post('/x', json={'idToken': 'teacher'}).status_code == 200, '★★★ 老師（JSON）⇒ 通過')
    ok(c.post('/x', data={'idToken': 'teacher'}).status_code == 200, '★★ 老師（表單，上傳檔案那幾支）⇒ 通過')
    ok(c.get('/x', headers={'Authorization': 'Bearer teacher'}).status_code == 200, '老師（標頭）⇒ 通過')
    n0 = N[0]; c.post('/x', json={'idToken': 'teacher'})
    ok(N[0] == n0, '同一張憑證到期前不重複驗（不必每次去抓公鑰）')
    c.post('/x', json={'idToken': 'old'}); n1 = N[0]; c.post('/x', json={'idToken': 'old'})
    ok(N[0] == n1 + 1, '★★ 到期的不可以從暫存放行（會重驗）')
    ok('請重新整理' in c.post('/x', json={}).get_json()['error'], '被擋時講得出怎麼辦')

print('\n── ③ 頁面都有帶憑證 ──')
def rd(p): return io.open(os.path.join(ROOT, p), encoding='utf-8').read()
import re
TE = rd('11501/teacher.html')
calls = [m.start() for m in re.finditer(r"'/api/teacher/", TE)]
bad = [TE[i:i + 40] for i in calls if 'gdTok()' not in TE[max(0, i - 260):i + 420]]
ok(len(calls) == 9 and not bad, '★★★ 上學期教師端 %d 個功能都附憑證　%s' % (len(calls), bad))
ok('idToken: tok' in rd('11501/revoke.html') and 'idToken: tok' in rd('shared/audit.html'), '★★ 取消成績頁、可疑紀錄頁也有')
ST = rd('shared/status.html')
ok(ST.count('TEACHER_TOKEN.fetch(') == 3 and 'needLogin()' in ST, '★★ 狀態檢查頁三格走老師憑證，沒登入會說')
TT = rd('shared/teacher-token.js')
ok('r.status === 405' in TT and "method: 'POST'" in TT, '★★ 後端還沒重跑時（405）退回原本的問法')
for t in ('11501', '11502'):
    ok('status.html?term=%s" target="_blank" rel="opener"' % t in rd(t + '/teacher.html'), '★ %s 開狀態檢查帶得過去登入' % t)

print('\n通過 %d／失敗 %d' % tuple(P))
sys.exit(1 if P[1] else 0)
