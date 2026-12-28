/* 積木拼圖的完整測試裡有**每一關的正解**，不能放在公開的網站（這個資料夾會推上 GitHub Pages）。
   正本在老師電腦的「Claude outputs/puzzle-tests-private/puzzlelevels.test.js」（git 忽略）；有那份就跑，沒有就略過。 */
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', '..', 'Claude outputs', 'puzzle-tests-private', 'puzzlelevels.test.js');
if (!fs.existsSync(f)) { console.log('  （沒有正解檔，略過）\n通過 0／失敗 0'); process.exit(0); }
process.exit(require('child_process').spawnSync(process.execPath, [f], { stdio: 'inherit' }).status);
