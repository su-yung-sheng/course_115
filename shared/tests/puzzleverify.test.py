# -*- coding: utf-8 -*-
"""後端重跑積木拼圖的完整測試裡有每一關的正解，不能放在公開的網站。
正本在老師電腦的「Claude outputs/puzzle-tests-private/puzzleverify.test.py」（git 忽略）；有那份就跑，沒有就略過。"""
import os, subprocess, sys
f = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'Claude outputs', 'puzzle-tests-private', 'puzzleverify.test.py')
if not os.path.exists(f):
    print('  （沒有正解檔，略過）\n通過 0／失敗 0'); sys.exit(0)
sys.exit(subprocess.call([sys.executable, f]))
