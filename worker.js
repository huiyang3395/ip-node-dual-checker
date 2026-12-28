import { connect } from "cloudflare:sockets";

/*
 * IP 节点批量筛查器 - Cloudflare Worker 免安装版 v3 双检测
 * 将此完整文件粘贴到 Cloudflare Workers 的在线代码编辑器，然后 Deploy。
 * 必需 Secret：IPAPI_KEY、APP_PASSWORD。
 * 可选普通变量：SOURCE_HOSTS（以逗号分隔的 HTTPS API 域名精确允许名单）。
 * 默认允许的 API 来源域名：youxuan.sjzt.de5.net。
 */
const INDEX_HTML = "<!doctype html>\n<html lang=\"zh-CN\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <meta name=\"color-scheme\" content=\"light\">\n  <meta name=\"description\" content=\"批量 IP 端点筛查：支持普通 IP、IP:端口#地区、TXT 文件和受信任的 HTTPS API 地址。\">\n  <title>IP 安全性与节点可用性双检测器</title>\n  <style>\n    :root {\n      --ink: #17243a;\n      --muted: #6b778b;\n      --line: #e3e8f0;\n      --paper: #f4f7fb;\n      --white: #fff;\n      --blue: #2459d3;\n      --blue-dark: #163f9f;\n      --green: #14845b;\n      --amber: #ad6a0c;\n      --red: #c43d42;\n      --shadow: 0 12px 34px rgba(25, 44, 78, .07);\n      font-family: Inter, ui-sans-serif, system-ui, -apple-system, \"Segoe UI\", \"Microsoft YaHei\", sans-serif;\n    }\n    * { box-sizing: border-box; }\n    body { margin: 0; color: var(--ink); background: var(--paper); }\n    button, input, textarea, select { font: inherit; }\n    .shell { max-width: 1440px; margin: 0 auto; padding: 30px 28px 60px; }\n    .topbar { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin-bottom: 26px; }\n    .brand { display: flex; align-items: center; gap: 13px; }\n    .logo { width: 46px; height: 46px; display: grid; place-items: center; border-radius: 14px; background: #e8efff; color: var(--blue); }\n    .logo svg { width: 26px; height: 26px; }\n    h1 { margin: 0; font-size: 22px; letter-spacing: -.4px; }\n    .subtitle { color: var(--muted); font-size: 12px; margin-top: 4px; }\n    .top-right { display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: 12px; }\n    .status-dot { width: 8px; height: 8px; display: inline-block; border-radius: 50%; background: #a1aab8; margin-right: 6px; }\n    .status-dot.ok { background: #20a06c; box-shadow: 0 0 0 3px #e2f6ec; }\n    .status-dot.bad { background: #d85858; box-shadow: 0 0 0 3px #fdeaea; }\n    .hero { margin-bottom: 22px; }\n    .hero h2 { font-size: clamp(25px, 3vw, 34px); line-height: 1.2; margin: 0 0 9px; letter-spacing: -1px; }\n    .hero p { max-width: 850px; margin: 0; color: var(--muted); line-height: 1.7; font-size: 14px; }\n    .layout { display: grid; grid-template-columns: minmax(320px, 390px) minmax(0, 1fr); gap: 20px; align-items: start; }\n    .left-col, .right-col { min-width: 0; display: grid; gap: 18px; }\n    .card { background: var(--white); border: 1px solid var(--line); border-radius: 16px; box-shadow: var(--shadow); padding: 20px; }\n    .card-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }\n    .card-title h3 { font-size: 15px; margin: 0; }\n    .step { display: inline-grid; place-items: center; width: 25px; height: 25px; border-radius: 8px; background: #edf2ff; color: var(--blue); font-weight: 750; font-size: 12px; margin-right: 8px; }\n    .muted { color: var(--muted); }\n    .small { font-size: 12px; line-height: 1.6; }\n    .auth-row { display: flex; gap: 9px; }\n    .field { width: 100%; border: 1px solid #d6deeb; border-radius: 10px; padding: 11px 12px; color: var(--ink); background: #fff; outline: none; min-width: 0; }\n    .field:focus, textarea:focus, select:focus { border-color: #83a3ed; box-shadow: 0 0 0 3px #edf2ff; }\n    button { border: 0; cursor: pointer; transition: transform .08s ease, background .15s ease, opacity .15s ease; }\n    button:active { transform: translateY(1px); }\n    button:disabled { opacity: .45; cursor: not-allowed; transform: none; }\n    .btn { border-radius: 10px; padding: 10px 14px; font-size: 13px; font-weight: 650; white-space: nowrap; }\n    .btn-primary { background: var(--blue); color: #fff; }\n    .btn-primary:hover { background: var(--blue-dark); }\n    .btn-light { background: #f0f3f8; color: #33445f; border: 1px solid #e4e9f1; }\n    .btn-light:hover { background: #e8edf5; }\n    .btn-outline { background: #fff; border: 1px solid #d5deeb; color: #34455f; }\n    .btn-danger { color: #a43a40; background: #fff2f2; border: 1px solid #f5dddd; }\n    .auth-message { margin-top: 10px; padding: 9px 11px; border-radius: 9px; background: #f5f7fa; color: var(--muted); font-size: 12px; line-height: 1.6; }\n    .auth-message.good { background: #eaf8f1; color: #146c4a; }\n    .auth-message.bad { background: #fff0f0; color: #a4363b; }\n    textarea { width: 100%; min-height: 205px; resize: vertical; border: 1px solid #d6deeb; border-radius: 11px; padding: 13px; outline: none; line-height: 1.65; color: var(--ink); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 13px; }\n    .input-tools { display: flex; flex-wrap: wrap; gap: 8px; margin: 11px 0 13px; }\n    .file-label { display: inline-flex; align-items: center; }\n    .file-label input { display: none; }\n    .preview { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }\n    .preview-pill { background: #f1f4f8; color: #596a83; border-radius: 8px; padding: 6px 9px; font-size: 11px; }\n    .preview-pill strong { color: var(--ink); }\n    .preview-pill.warn { background: #fff4e5; color: #96600f; }\n    .input-hint { font-size: 11px; color: var(--muted); line-height: 1.65; margin: 8px 0 0; }\n    .query-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 15px; }\n    .query-note { color: var(--muted); font-size: 11px; line-height: 1.5; }\n    .query-btn { padding: 12px 18px; min-width: 145px; }\n    .warning { padding: 12px 13px; border: 1px solid #f0dfbd; border-radius: 11px; background: #fff9ed; color: #7e5b1e; font-size: 12px; line-height: 1.65; }\n    .formula { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; background: #f4f6fa; padding: 9px 10px; border-radius: 9px; color: #3b4c66; font-size: 11px; line-height: 1.65; overflow-wrap: anywhere; }\n    .progress-card { display: none; }\n    .progress-card.show { display: block; }\n    .progress-track { background: #edf1f7; height: 7px; border-radius: 99px; overflow: hidden; margin: 12px 0 8px; }\n    .progress-bar { width: 38%; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #4c7ce4, #86a7f5); animation: move 1.15s ease-in-out infinite alternate; }\n    @keyframes move { from { transform: translateX(-30%); } to { transform: translateX(180%); } }\n    .stats { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin-bottom: 16px; }\n    .stat { padding: 14px; border: 1px solid var(--line); background: #fbfcfe; border-radius: 12px; min-width: 0; }\n    .stat .number { font-size: 24px; font-weight: 760; letter-spacing: -.7px; }\n    .stat .label { color: var(--muted); font-size: 11px; margin-top: 4px; }\n    .result-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin: 18px 0 13px; }\n    .toolbar-left, .toolbar-right { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }\n    .toolbar-input { width: min(230px, 48vw); padding: 9px 10px; border-radius: 9px; border: 1px solid #d8e0ec; font-size: 12px; outline: none; }\n    select { border: 1px solid #d8e0ec; padding: 9px 10px; border-radius: 9px; color: #35455e; background: #fff; outline: none; font-size: 12px; }\n    .table-wrap { border: 1px solid var(--line); border-radius: 12px; overflow: auto; }\n    table { width: 100%; min-width: 1260px; border-collapse: collapse; font-size: 12px; }\n    thead { background: #f7f9fc; color: #68768b; text-align: left; }\n    th { padding: 12px 11px; border-bottom: 1px solid var(--line); font-size: 11px; font-weight: 700; white-space: nowrap; }\n    td { padding: 12px 11px; border-bottom: 1px solid #edf0f5; vertical-align: top; }\n    tbody tr:last-child td { border-bottom: 0; }\n    tbody tr:hover { background: #fbfcff; }\n    .ip-cell { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-weight: 700; white-space: nowrap; color: #20395e; }\n    .score { font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; }\n    .score.na { color: #9aa4b2; font-size: 12px; font-weight: 600; }\n    .score.good { color: #14845b; }\n    .score.mid { color: #ad6a0c; }\n    .score.bad { color: #c43d42; }\n    .ip-sub { color: #7a8799; font-size: 10px; margin-top: 4px; white-space: normal; max-width: 190px; line-height: 1.45; }\n    .score.good { color: #14845b; }\n    .score.mid { color: #ad6a0c; }\n    .score.bad { color: #c43d42; }\n    .ip-sub { color: #7a8799; font-size: 10px; margin-top: 4px; white-space: normal; max-width: 190px; line-height: 1.45; }\n    .score.good { color: #14845b; }\n    .score.mid { color: #ad6a0c; }\n    .score.bad { color: #c43d42; }\n    .ip-sub { color: #7a8799; font-size: 10px; margin-top: 4px; white-space: normal; max-width: 190px; line-height: 1.45; }\n    .badge { display: inline-flex; align-items: center; margin: 2px 3px 2px 0; padding: 4px 7px; border-radius: 6px; font-size: 10px; line-height: 1.2; white-space: nowrap; background: #eef1f5; color: #576579; }\n    .badge.red { background: #ffeded; color: #b3343b; }\n    .badge.orange { background: #fff0e6; color: #a95019; }\n    .badge.amber { background: #fff6df; color: #8f6411; }\n    .badge.blue { background: #edf3ff; color: #315cb5; }\n    .badge.green { background: #e9f7ef; color: #17724d; }\n    .badge.gray { background: #f0f2f5; color: #697588; }\n    .reason { min-width: 220px; max-width: 320px; color: #66748a; line-height: 1.55; }\n    details { margin-top: 7px; }\n    summary { cursor: pointer; color: var(--blue); font-size: 11px; }\n    pre { white-space: pre-wrap; word-break: break-word; max-width: 520px; max-height: 300px; overflow: auto; background: #f5f7fb; padding: 10px; border-radius: 8px; font-size: 10px; color: #35445c; }\n    .empty { text-align: center; padding: 58px 16px; color: #8190a5; }\n    .empty-icon { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 15px; margin: 0 auto 12px; background: #eef2f8; color: #71819a; font-size: 22px; }\n    .empty strong { display: block; color: #53637b; font-size: 13px; margin-bottom: 6px; }\n    .footer-note { color: #7b8799; font-size: 11px; line-height: 1.7; margin-top: 14px; }\n    .foot-links { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 9px; }\n    a { color: #315db8; text-decoration: none; }\n    a:hover { text-decoration: underline; }\n    @media (max-width: 980px) {\n      .layout { grid-template-columns: 1fr; }\n      .left-col { grid-template-columns: 1fr 1fr; align-items: start; }\n      .left-col .input-card { grid-column: 1 / -1; }\n    }\n    @media (max-width: 650px) {\n      .shell { padding: 20px 13px 42px; }\n      .topbar { align-items: flex-start; }\n      .top-right { font-size: 0; }\n      .left-col { display: grid; grid-template-columns: 1fr; }\n      .left-col .input-card { grid-column: auto; }\n      .card { padding: 15px; }\n      .auth-row { flex-direction: column; }\n      .query-row { align-items: stretch; flex-direction: column; }\n      .query-btn { width: 100%; }\n      .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n      .result-toolbar { align-items: stretch; }\n      .toolbar-left, .toolbar-right { width: 100%; }\n      .toolbar-input { flex: 1; width: 100%; }\n      .toolbar-right select { flex: 1; }\n    }\n  </style>\n</head>\n<body>\n  <main class=\"shell\">\n    <header class=\"topbar\">\n      <div class=\"brand\">\n        <div class=\"logo\" aria-hidden=\"true\">\n          <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3Z\"/><path d=\"m8.5 12 2.2 2.2 4.8-5\"/></svg>\n        </div>\n        <div>\n          <h1>IP 安全性与节点可用性双检测器</h1>\n          <div class=\"subtitle\">双检测 · 批量导入 · TCP 连通性 · 延迟与稳定性 · 结果导出</div>\n        </div>\n      </div>\n      <div class=\"top-right\"><span id=\"connectionDot\" class=\"status-dot\"></span><span id=\"connectionText\">尚未连接服务器</span></div>\n    </header>\n\n    <section class=\"hero\">\n      <h2>一次检测一批节点，同时检查安全性与可用性。</h2>\n      <p>粘贴 IP、IP:端口#地区备注、节点列表 API，或上传 TXT。工具分别检查 IP 情报和 TCP 端口可达性；两项结果独立展示。</p>\n    </section>\n\n    <div class=\"layout\">\n      <section class=\"left-col\">\n        <div class=\"card\">\n          <div class=\"card-title\"><h3><span class=\"step\">1</span>连接你的查询服务器</h3><span class=\"badge gray\">首次使用需要</span></div>\n          <div class=\"small muted\" style=\"margin-bottom:10px\">部署到 Cloudflare 后，在这里输入你自己设置的访问口令。IP 数据服务的 API 密钥保存在云端，不会放进网页。</div>\n          <div class=\"auth-row\">\n            <input id=\"appPassword\" class=\"field\" type=\"password\" autocomplete=\"current-password\" placeholder=\"输入 Cloudflare Worker 访问口令\">\n            <button id=\"connectBtn\" class=\"btn btn-primary\">连接</button>\n          </div>\n          <div id=\"authMessage\" class=\"auth-message\">还没有连接。请先按照项目压缩包中的《保姆式部署教程》部署 Worker。</div>\n        </div>\n\n        <div class=\"card input-card\">\n          <div class=\"card-title\"><h3><span class=\"step\">2</span>放入要查询的 IP / 节点</h3><span class=\"badge blue\">情报最多 1,000 个 IP；TCP 最多 100 个节点</span></div>\n          <textarea id=\"ipInput\" spellcheck=\"false\" placeholder=\"支持以下格式，混合放入也可以：\\n\\n8.8.8.8\\n1.1.1.1:443#🇰🇷 韩国¹\\n123.111.169.70:2053#🇰🇷 韩国²\\n[2001:db8::1]:443#日本节点\\n\\n也可以直接放入 HTTPS API 地址：\\nhttps://youxuan.sjzt.de5.net/edgetunnel/KR?limit=10\"></textarea>\n          <div class=\"test-options\" style=\"display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;background:#f7f9fc;border:1px solid #e3e8f0;border-radius:11px;padding:12px;margin:12px 0;\">\n            <label class=\"small\"><input id=\"securityCheck\" type=\"checkbox\" checked> <strong>检测 IP 安全性</strong><br><span class=\"muted\">查询 ipapi.is 风险情报</span></label>\n            <label class=\"small\"><input id=\"availabilityCheck\" type=\"checkbox\" checked> <strong>检测 TCP 端口可用性</strong><br><span class=\"muted\">实际尝试建立 TCP 连接</span></label>\n            <label class=\"small\">未写端口时默认使用<br><select id=\"defaultPort\" style=\"margin-top:5px;width:100%\"><option value=\"443\" selected>443</option><option value=\"80\">80</option><option value=\"2053\">2053</option><option value=\"2083\">2083</option><option value=\"2087\">2087</option><option value=\"2096\">2096</option><option value=\"8443\">8443</option></select></label>\n            <label class=\"small\">TCP 重复测试次数<br><select id=\"probeRounds\" style=\"margin-top:5px;width:100%\"><option value=\"3\" selected>3 次（推荐）</option><option value=\"5\">5 次（更严格）</option></select></label>\n            <label class=\"small\">单次连接超时<br><select id=\"probeTimeout\" style=\"margin-top:5px;width:100%\"><option value=\"1200\">1.2 秒</option><option value=\"2000\" selected>2 秒（推荐）</option><option value=\"3000\">3 秒</option></select></label>\n          </div>\n          <div class=\"input-tools\">\n            <label class=\"btn btn-light file-label\">导入 TXT 文件<input id=\"txtFile\" type=\"file\" accept=\".txt,text/plain\"></label>\n            <button id=\"sampleBtn\" class=\"btn btn-light\">填入示例</button>\n            <button id=\"clearBtn\" class=\"btn btn-outline\">清空</button>\n          </div>\n          <div class=\"preview\" aria-live=\"polite\">\n            <span class=\"preview-pill\"><strong id=\"validCount\">0</strong> 个有效节点</span>\n            <span class=\"preview-pill\"><strong id=\"uniqueIpCount\">0</strong> 个不同 IP（计费数）</span>\n            <span class=\"preview-pill\"><strong id=\"apiCount\">0</strong> 个 API 地址</span>\n            <span class=\"preview-pill warn\"><strong id=\"invalidCount\">0</strong> 项格式不正确</span>\n            <span class=\"preview-pill\"><strong id=\"duplicateCount\">0</strong> 个重复节点已去重</span>\n          </div>\n          <div class=\"input-hint\">支持 IPv4、IPv6、IP:端口#国家地区备注、[IPv6]:端口#备注、TXT 和 HTTPS 节点 API。没有端口时使用上方默认端口。相同 IP 的不同端口只查询一次 IP 情报，但会分别测试端口。安全情报最多 1,000 个不同 IP；TCP 测试最多 100 个 IP:端口节点。TCP 延迟从 Cloudflare 机房测量，不等于你本地设备的 Ping。仅测试你拥有或获准测试的目标；不支持网段扫描。</div>\n          <div class=\"query-row\">\n            <div class=\"query-note\">安全情报按不同 IP 计费；TCP 检测按 IP:端口分别测试。<br>两项检测可以单独选择，也可以同时执行。</div>\n            <button id=\"queryBtn\" class=\"btn btn-primary query-btn\" disabled>开始双重检测</button>\n          </div>\n        </div>\n\n        <div class=\"card\">\n          <div class=\"card-title\"><h3><span class=\"step\">3</span>分数怎么来的？</h3></div>\n          <div class=\"formula\">安全性：纯净度分（0–100）<br>可用性：TCP 成功率 + 建连中位延迟 + 延迟波动</div>\n          <p class=\"small muted\" style=\"margin:11px 0 8px\">分数方向与常见纯净度网站一致：100 越干净，0 风险证据越强。IP 级直接滥用证据权重最高；公司/ASN 滥用比例按对数曲线扣分；Tor、代理、VPN 只按最强一项轻度扣分，机房属性小幅提示，不把它们当成攻击事实。</p>\n          <div class=\"warning\">两项不能合成一个分数。TCP 成功表示从 Cloudflare 到目标 IP:端口完成 TCP 建连；不代表代理协议/TLS 一定可用，也不等于你本地网络延迟。无响应可能是关闭、过滤或路由问题。只测试你拥有或获准测试的目标。</div>\n        </div>\n      </section>\n\n      <section class=\"right-col\">\n        <div id=\"progressCard\" class=\"card progress-card\">\n          <strong id=\"progressTitle\">正在查询……</strong>\n          <div class=\"progress-track\"><div class=\"progress-bar\"></div></div>\n          <div id=\"progressText\" class=\"small muted\">请求已发送到你的 Cloudflare Worker。Worker 正在按每组最多 100 个 IP 查询。</div>\n        </div>\n\n        <div class=\"card\">\n          <div class=\"card-title\">\n            <h3>筛查结果</h3>\n            <span id=\"resultStatus\" class=\"badge gray\">等待查询</span>\n          </div>\n          <div class=\"stats\">\n            <div class=\"stat\"><div id=\"statTotal\" class=\"number\">0</div><div class=\"label\">输入节点数</div></div>\n            <div class=\"stat\"><div id=\"statDirect\" class=\"number\" style=\"color:var(--red)\">0</div><div class=\"label\">IP 级直接滥用</div></div>\n            <div class=\"stat\"><div id=\"statHigh\" class=\"number\" style=\"color:var(--amber)\">0</div><div class=\"label\">纯净度低于 65</div></div>\n            <div class=\"stat\"><div id=\"statNoScore\" class=\"number\">0</div><div class=\"label\">无安全评分 / 查询失败</div></div>\n            <div class=\"stat\"><div id=\"statTcpOpen\" class=\"number\" style=\"color:var(--green)\">0</div><div class=\"label\">TCP 全部测试成功</div></div>\n          </div>\n\n          <div class=\"result-toolbar\">\n            <div class=\"toolbar-left\">\n              <input id=\"searchInput\" class=\"toolbar-input\" placeholder=\"搜索 IP、国家、运营商、ASN…\">\n              <select id=\"filterSelect\" aria-label=\"筛选结果\">\n                <option value=\"all\">显示全部</option>\n                <option value=\"direct\">仅看直接滥用标记</option>\n                <option value=\"risk\">只看纯净度低于 65</option>\n                <option value=\"scored\">只看有分数的</option>\n                <option value=\"unscored\">只看安全数据不足</option>\n                <option value=\"tcp-open\">只看 TCP 全部成功</option>\n                <option value=\"tcp-failed\">只看 TCP 未连通</option>\n              </select>\n            </div>\n            <div class=\"toolbar-right\">\n              <select id=\"sortSelect\" aria-label=\"排序方式\">\n                <option value=\"score-desc\">纯净度：从高到低（较干净优先）</option>\n                <option value=\"score-asc\">纯净度：从低到高（风险优先）</option>\n                <option value=\"ip-asc\">IP：从小到大（文本顺序）</option>\n                <option value=\"country-asc\">国家 / 地区</option>\n                <option value=\"company-asc\">运营商 / 公司</option>\n                <option value=\"tcp-stability\">TCP 成功率：从高到低</option>\n                <option value=\"tcp-latency\">TCP 延迟：从低到高</option>\n              </select>\n              <button id=\"csvBtn\" class=\"btn btn-light\" disabled>导出 CSV</button>\n              <button id=\"jsonBtn\" class=\"btn btn-light\" disabled>导出 JSON</button>\n            </div>\n          </div>\n\n          <div class=\"table-wrap\">\n            <table>\n              <thead>\n                <tr>\n                  <th style=\"width:42px\">序号</th>\n                  <th>IP 地址</th>\n                  <th>纯净度分（高=更干净）</th>\n                  <th>TCP 端口状态</th>\n                  <th>建连中位延迟</th>\n                  <th>TCP 成功率</th>\n                  <th>安全评级</th>\n                  <th>主要证据 / 说明</th>\n                  <th>网络特征</th>\n                  <th>运营商 / 公司</th>\n                  <th>ASN</th>\n                  <th>位置</th>\n                </tr>\n              </thead>\n              <tbody id=\"resultBody\">\n                <tr><td colspan=\"12\"><div class=\"empty\"><div class=\"empty-icon\">⌕</div><strong>还没有查询结果</strong>先连接服务器，再输入 IP 或导入 TXT 文件。</div></td></tr>\n              </tbody>\n            </table>\n          </div>\n          <div class=\"footer-note\">安全性与可用性是两个独立维度，不生成误导性的总分。TCP 延迟由 Cloudflare 出口测得，不是用户本地网络 Ping；防火墙、目标限流及 Cloudflare 出口路由可能影响结果。只测试你拥有或获准测试的目标。API URL 由 Worker 读取，域名必须在允许名单中。</div>\n          <div class=\"foot-links\">\n            <a href=\"https://ipapi.is/developers.html\" target=\"_blank\" rel=\"noopener noreferrer\">ipapi.is 接口文档</a>\n            <a href=\"https://ipapi.is/pricing.html\" target=\"_blank\" rel=\"noopener noreferrer\">查询额度与价格</a>\n            <a href=\"https://developers.cloudflare.com/workers/\" target=\"_blank\" rel=\"noopener noreferrer\">Cloudflare Workers 文档</a>\n          </div>\n        </div>\n      </section>\n    </div>\n  </main>\n\n<script>\n    const $ = (id) => document.getElementById(id);\n    let appPassword = \"\";\n    let records = [];\n    let rawInputTotal = 0;\n    let connected = false;\n    let apiKeyConfigured = false;\n\n    function validateIPv4(value) {\n      const parts = value.split(\".\");\n      if (parts.length !== 4) return false;\n      return parts.every((part) => /^\\d{1,3}$/.test(part) && !(part.length > 1 && part.startsWith(\"0\")) && Number(part) >= 0 && Number(part) <= 255);\n    }\n    function validateIPv6(value) {\n      if (!value || !value.includes(\":\" ) || value.includes(\"%\") || (value.match(/::/g) || []).length > 1) return false;\n      let candidate = value;\n      if (candidate.includes(\".\")) {\n        const p = candidate.lastIndexOf(\":\");\n        if (p < 0 || !validateIPv4(candidate.slice(p + 1))) return false;\n        const n = candidate.slice(p + 1).split(\".\").map(Number);\n        candidate = candidate.slice(0, p + 1) + (((n[0] << 8) | n[1]).toString(16)) + \":\" + (((n[2] << 8) | n[3]).toString(16));\n      }\n      const compressed = candidate.includes(\"::\");\n      const halves = candidate.split(\"::\");\n      if (halves.length > 2) return false;\n      const groups = [...(halves[0] ? halves[0].split(\":\") : []), ...(compressed && halves[1] ? halves[1].split(\":\") : [])];\n      if (!groups.every((g) => /^[0-9a-fA-F]{1,4}$/.test(g))) return false;\n      return compressed ? groups.length < 8 : groups.length === 8;\n    }\n    function isIP(value) { return validateIPv4(value) || validateIPv6(value); }\n\n    function parseEndpoint(token, label, fallbackPort) {\n      let t = String(token || \"\").trim().replace(/^[({\"'`]+|[)},;\"'`]+$/g, \"\");\n      if (!t) return null;\n      let ip = \"\", port = null;\n      const bracketed = t.match(/^\\[([0-9a-fA-F:.]+)\\](?::(\\d+))?$/);\n      const ipv4Port = t.match(/^((?:\\d{1,3}\\.){3}\\d{1,3}):(\\d+)$/);\n      if (bracketed) {\n        ip = bracketed[1]; port = bracketed[2] || null;\n        if (!validateIPv6(ip)) return null;\n      } else if (ipv4Port) {\n        ip = ipv4Port[1]; port = ipv4Port[2];\n        if (!validateIPv4(ip)) return null;\n      } else if (isIP(t)) {\n        ip = t;\n      } else {\n        return null;\n      }\n      if (port !== null) {\n        const n = Number(port);\n        if (!Number.isInteger(n) || n < 1 || n > 65535) return null;\n        port = String(n);\n      } else {\n        port = String(fallbackPort || 443);\n      }\n      const cleanLabel = String(label || \"\")\n        .replace(/(?:\\d{1,3}\\.){3}\\d{1,3}(?::\\d{1,5})?/g, \"\")\n        .replace(/\\[[0-9a-fA-F:]+\\](?::\\d{1,5})?/g, \"\")\n        .trim();\n      return { ip, port, label: cleanLabel, original: t };\n    }\n\n    function parseInput() {\n      const text = $(\"ipInput\").value || \"\";\n      const entries = [];\n      const invalid = [];\n      const urls = [];\n      const uniqueEntries = new Map();\n      const uniqueIps = new Map();\n      let recognized = 0;\n      for (const rawLine of text.split(/\\r?\\n/)) {\n        const line = rawLine.replace(/^\\uFEFF/, \"\").trim();\n        if (!line || line.startsWith(\"//\") || line.startsWith(\";\") || line.startsWith(\"#\")) continue;\n        if (/^https:\\/\\/\\S+$/i.test(line)) {\n          if (!urls.includes(line)) urls.push(line);\n          continue;\n        }\n        if (/^http:\\/\\//i.test(line)) { invalid.push(line + \"（API 地址必须使用 HTTPS）\"); continue; }\n        const hashAt = line.indexOf(\"#\");\n        const left = (hashAt >= 0 ? line.slice(0, hashAt) : line).trim();\n        const label = hashAt >= 0 ? line.slice(hashAt + 1).trim() : \"\";\n        if (!left) continue;\n        const tokens = left.split(/[\\s,;]+/).filter(Boolean);\n        for (const token of tokens) {\n          const node = parseEndpoint(token, label, $(\"defaultPort\").value);\n          if (!node) { invalid.push(token); continue; }\n          recognized += 1;\n          const endpointKey = node.ip.toLowerCase() + \"|\" + (node.port || \"\");\n          if (!uniqueEntries.has(endpointKey)) uniqueEntries.set(endpointKey, node);\n          if (!uniqueIps.has(node.ip.toLowerCase())) uniqueIps.set(node.ip.toLowerCase(), node.ip);\n        }\n      }\n      entries.push(...uniqueEntries.values());\n      return {\n        entries,\n        ips: [...uniqueIps.values()],\n        urls,\n        invalid,\n        duplicates: Math.max(0, recognized - entries.length),\n        recognized,\n      };\n    }\n\n    function refreshPreview() {\n      const p = parseInput();\n      $(\"validCount\").textContent = p.entries.length;\n      $(\"uniqueIpCount\").textContent = p.ips.length;\n      $(\"apiCount\").textContent = p.urls.length;\n      $(\"invalidCount\").textContent = p.invalid.length;\n      $(\"duplicateCount\").textContent = p.duplicates;\n      const securityWanted = $(\"securityCheck\").checked;\n      const tcpWanted = $(\"availabilityCheck\").checked;\n      const tcpTooMany = tcpWanted && p.entries.length > 100;\n      const keyMissing = securityWanted && !apiKeyConfigured;\n      const canStart = connected && (securityWanted || tcpWanted) && (p.entries.length > 0 || p.urls.length > 0) && p.invalid.length === 0 && p.urls.length <= 5 && (!securityWanted || p.ips.length <= 1000) && !tcpTooMany && !keyMissing;\n      $(\"queryBtn\").disabled = !canStart;\n      if (p.urls.length > 5) $(\"queryBtn\").title = \"一次最多读取 5 个 API 地址。\";\n      else if (p.invalid.length) $(\"queryBtn\").title = \"请先修正格式错误的项目。\";\n      else if (securityWanted && p.ips.length > 1000) $(\"queryBtn\").title = \"安全情报一次最多查询 1,000 个不同 IP。\";\n      else if (tcpTooMany) $(\"queryBtn\").title = \"TCP 连通性一次最多检测 100 个节点，请分批。\";\n      else if (keyMissing) $(\"queryBtn\").title = \"要检测 IP 安全性，请先在 Cloudflare 配置 IPAPI_KEY；或者先取消安全性检测。\";\n      else if (!securityWanted && !tcpWanted) $(\"queryBtn\").title = \"至少选择一项检测。\";\n      else $(\"queryBtn\").title = \"开始所选检测\";\n    }\n\n    function setConnection(ok, message) {\n      connected = ok;\n      $(\"connectionDot\").className = \"status-dot\" + (ok ? \" ok\" : \" bad\");\n      $(\"connectionText\").textContent = ok ? \"已连接安全查询服务器\" : \"尚未连接服务器\";\n      $(\"authMessage\").className = \"auth-message \" + (ok ? \"good\" : \"bad\");\n      $(\"authMessage\").textContent = message;\n      $(\"connectBtn\").textContent = ok ? \"已连接\" : \"连接\";\n      refreshPreview();\n    }\n\n    async function connect() {\n      const password = $(\"appPassword\").value;\n      if (!password) { setConnection(false, \"请先输入 Cloudflare 中设置的 APP_PASSWORD。它不是 ipapi.is 的 API 密钥。\"); return; }\n      $(\"connectBtn\").disabled = true; $(\"connectBtn\").textContent = \"连接中…\";\n      try {\n        const response = await fetch(\"/api/health\", { headers: { \"Authorization\": \"Bearer \" + password } });\n        const payload = await response.json().catch(() => ({}));\n        if (!response.ok) throw new Error(payload.error || `连接失败（HTTP ${response.status}）`);\n        apiKeyConfigured = Boolean(payload.apiKeyConfigured);\n        appPassword = password;\n        setConnection(true, apiKeyConfigured\n          ? \"连接成功。口令只保存在当前网页内存中，刷新页面后需要重新输入。\"\n          : \"连接成功，但还没有配置 IPAPI_KEY。可以先进行 TCP 端口检测；如需 IP 安全情报，请在 Cloudflare 添加该 Secret。\");\n      } catch (error) {\n        appPassword = \"\"; apiKeyConfigured = false; setConnection(false, error.message || \"连接失败，请检查访问口令。\");\n      } finally { $(\"connectBtn\").disabled = false; $(\"connectBtn\").textContent = connected ? \"已连接\" : \"连接\"; }\n    }\n\n    async function resolveApiUrls(urls) {\n      if (!urls.length) return;\n      if (urls.length > 5) throw new Error(\"一次最多读取 5 个 API 地址。\");\n      $(\"progressCard\").classList.add(\"show\");\n      $(\"progressTitle\").textContent = `正在读取 ${urls.length} 个 API 地址……`;\n      $(\"progressText\").textContent = \"Worker 会检查 HTTPS 和域名允许名单，再读取纯文本节点列表。\";\n      const response = await fetch(\"/api/import-sources\", {\n        method: \"POST\",\n        headers: { \"Content-Type\": \"application/json\", \"Authorization\": \"Bearer \" + appPassword },\n        body: JSON.stringify({ urls })\n      });\n      const payload = await response.json().catch(() => ({}));\n      if (!response.ok) throw new Error(payload.error || `读取 API 地址失败（HTTP ${response.status}）`);\n      const current = $(\"ipInput\").value.split(/\\r?\\n/).filter((line) => !/^\\s*https:\\/\\/\\S+\\s*$/i.test(line));\n      const imported = [];\n      for (const item of (payload.sources || [])) {\n        imported.push(`# 已读取 API 来源：${item.url}`);\n        imported.push(item.text || \"\");\n      }\n      $(\"ipInput\").value = [...current, ...imported].filter((v) => v !== \"\").join(\"\\n\");\n      refreshPreview();\n    }\n\n    function badge(label, color = \"gray\") {\n      const span = document.createElement(\"span\"); span.className = \"badge \" + color; span.textContent = label; return span;\n    }\n    function cell(text, className = \"\") {\n      const td = document.createElement(\"td\"); if (className) td.className = className;\n      td.textContent = text === null || text === undefined || text === \"\" ? \"—\" : String(text); return td;\n    }\n    function getFlags(data) {\n      const list = []; if (!data) return list;\n      if (data.is_abuser === true) list.push([\"IP 直接滥用\", \"red\"]);\n      if (data.is_tor === true) list.push([\"Tor\", \"orange\"]);\n      if (data.is_proxy === true) list.push([\"代理\", \"amber\"]);\n      if (data.is_vpn === true) list.push([\"VPN\", \"blue\"]);\n      if (data.is_datacenter === true) list.push([\"机房 / 托管\", \"blue\"]);\n      if (data.is_crawler) list.push([typeof data.is_crawler === \"string\" ? \"爬虫：\" + data.is_crawler : \"爬虫\", \"gray\"]);\n      if (data.is_mobile === true) list.push([\"移动网络\", \"gray\"]);\n      if (data.is_satellite === true) list.push([\"卫星网络\", \"gray\"]);\n      if (data.is_anycast === true) list.push([\"Anycast\", \"gray\"]);\n      if (data.is_bogon === true) list.push([\"非公网\", \"gray\"]);\n      return list;\n    }\n    function sortRecords(source) {\n      const list = [...source], mode = $(\"sortSelect\").value;\n      const val = (r) => r.score === null || r.score === undefined ? null : Number(r.score);\n      list.sort((a, b) => {\n        const x = val(a), y = val(b);\n        if (mode === \"score-desc\" || mode === \"score-asc\") {\n          if (x === null && y !== null) return 1;\n          if (x !== null && y === null) return -1;\n          if (x === null && y === null) return a.ip.localeCompare(b.ip);\n          return mode === \"score-desc\" ? y - x : x - y;\n        }\n        if (mode === \"ip-asc\") return a.ip.localeCompare(b.ip) || Number(a.port || 0) - Number(b.port || 0);\n        if (mode === \"country-asc\") return String(a.data?.location?.country || \"\").localeCompare(String(b.data?.location?.country || \"\")) || a.ip.localeCompare(b.ip);\n        if (mode === \"company-asc\") return String(a.data?.company?.name || \"\").localeCompare(String(b.data?.company?.name || \"\")) || a.ip.localeCompare(b.ip);\n        if (mode === \"tcp-stability\") return (Number(b.portCheck?.successRate ?? -1) - Number(a.portCheck?.successRate ?? -1)) || a.ip.localeCompare(b.ip);\n        if (mode === \"tcp-latency\") {\n          const x = a.portCheck?.medianMs, y = b.portCheck?.medianMs;\n          if (x == null && y != null) return 1; if (x != null && y == null) return -1;\n          return (x ?? Infinity) - (y ?? Infinity);\n        }\n        return 0;\n      });\n      return list;\n    }\n    function getFilteredRecords() {\n      const query = $(\"searchInput\").value.trim().toLowerCase(), filter = $(\"filterSelect\").value;\n      return sortRecords(records.filter((r) => {\n        const d = r.data || {};\n        const hay = [r.ip, r.port, r.label, d.company?.name, d.asn?.org, d.asn?.descr, d.location?.country, d.location?.city, d.location?.state].filter(Boolean).join(\" \").toLowerCase();\n        if (query && !hay.includes(query)) return false;\n        if (filter === \"direct\" && d.is_abuser !== true) return false;\n        if (filter === \"risk\" && !(r.score !== null && r.score < 65)) return false;\n        if (filter === \"scored\" && r.score === null) return false;\n        if (filter === \"unscored\" && r.score !== null) return false;\n        if (filter === \"tcp-open\" && r.portCheck?.status !== \"稳定可达\") return false;\n        if (filter === \"tcp-failed\" && !(r.portCheck && r.portCheck.successes === 0)) return false;\n        return true;\n      }));\n    }\n\n    function renderResults() {\n      const directCount = records.filter((r) => r.data?.is_abuser === true).length;\n      const lowCount = records.filter((r) => r.score !== null && r.score < 65).length;\n      const noScoreCount = records.filter((r) => r.score === null || r.score === undefined || r.error).length;\n      const tcpOpenCount = records.filter((r) => r.portCheck?.status === \"稳定可达\").length;\n      $(\"statTcpOpen\").textContent = tcpOpenCount;\n      $(\"statTotal\").textContent = records.length;\n      $(\"statDirect\").textContent = directCount;\n      $(\"statHigh\").textContent = lowCount;\n      $(\"statNoScore\").textContent = noScoreCount;\n      $(\"csvBtn\").disabled = records.length === 0; $(\"jsonBtn\").disabled = records.length === 0;\n      $(\"resultStatus\").textContent = records.length ? `${records.length} 条节点结果` : \"等待查询\";\n      $(\"resultStatus\").className = \"badge \" + (records.length ? \"blue\" : \"gray\");\n      const body = $(\"resultBody\"); body.replaceChildren();\n      const shown = getFilteredRecords();\n      if (!shown.length) {\n        const tr = document.createElement(\"tr\"), td = document.createElement(\"td\"); td.colSpan = 12;\n        const empty = document.createElement(\"div\"); empty.className = \"empty\";\n        empty.innerHTML = '<div class=\"empty-icon\">⌕</div><strong>没有符合条件的结果</strong>尝试调整搜索文字或筛选条件。';\n        td.appendChild(empty); tr.appendChild(td); body.appendChild(tr); return;\n      }\n      shown.forEach((r, index) => {\n        const d = r.data || {}, tr = document.createElement(\"tr\");\n        tr.appendChild(cell(index + 1));\n        const ipTd = document.createElement(\"td\"), ipMain = document.createElement(\"div\"); ipMain.className = \"ip-cell\"; ipMain.textContent = r.ip; ipTd.appendChild(ipMain);\n        if (r.port) { const port = document.createElement(\"div\"); port.className = \"ip-sub\"; port.textContent = \"端口：\" + r.port; ipTd.appendChild(port); }\n        if (r.label) { const label = document.createElement(\"div\"); label.className = \"ip-sub\"; label.textContent = r.label; ipTd.appendChild(label); }\n        tr.appendChild(ipTd);\n\n        const scoreTd = document.createElement(\"td\");\n        if (r.score === null || r.score === undefined) { const s = document.createElement(\"span\"); s.className = \"score na\"; s.textContent = \"数据不足\"; scoreTd.appendChild(s); }\n        else { const s = document.createElement(\"span\"); s.className = \"score \" + (r.score >= 80 ? \"good\" : r.score >= 45 ? \"mid\" : \"bad\"); s.textContent = Number(r.score).toFixed(1); scoreTd.appendChild(s); }\n        tr.appendChild(scoreTd);\n\n        const tcp = r.portCheck;\n        const tcpStatusTd = document.createElement(\"td\");\n        if (!tcp) tcpStatusTd.appendChild(badge(\"未检测\", \"gray\"));\n        else tcpStatusTd.appendChild(badge(tcp.status || \"检测失败\", tcp.status === \"稳定可达\" ? \"green\" : tcp.status === \"间歇可达\" ? \"amber\" : \"red\"));\n        if (tcp?.error) { const extra = document.createElement(\"div\"); extra.className = \"ip-sub\"; extra.textContent = tcp.error; tcpStatusTd.appendChild(extra); }\n        tr.appendChild(tcpStatusTd);\n        const latencyTd = document.createElement(\"td\");\n        latencyTd.textContent = tcp?.medianMs != null ? `${Number(tcp.medianMs).toFixed(1)} ms` : \"—\";\n        if (tcp?.jitterMs != null) { const sub = document.createElement(\"div\"); sub.className = \"ip-sub\"; sub.textContent = `波动范围 ${Number(tcp.jitterMs).toFixed(1)} ms`; latencyTd.appendChild(sub); }\n        tr.appendChild(latencyTd);\n        const stabilityTd = document.createElement(\"td\");\n        stabilityTd.textContent = tcp ? `${tcp.successes}/${tcp.rounds}（${tcp.successRate}%）` : \"—\";\n        tr.appendChild(stabilityTd);\n\n        const levelTd = document.createElement(\"td\"); levelTd.appendChild(badge(r.level || (r.error ? \"查询失败\" : \"数据不足\"), r.levelColor || (r.error ? \"red\" : \"gray\"))); tr.appendChild(levelTd);\n\n        const reasonTd = document.createElement(\"td\"); reasonTd.className = \"reason\";\n        const reason = document.createElement(\"div\"); reason.textContent = r.error || r.scoreBasis || \"没有足够的可解释数据。\"; reasonTd.appendChild(reason);\n        if (!r.error && r.confidence) reasonTd.appendChild(badge(\"情报覆盖度：\" + r.confidence, r.confidence === \"高\" ? \"green\" : r.confidence === \"中\" ? \"blue\" : \"amber\"));\n        if (r.error) reasonTd.appendChild(badge(r.errorCode || \"查询失败\", \"red\"));\n        if (r.data) { const details = document.createElement(\"details\"), summary = document.createElement(\"summary\"), pre = document.createElement(\"pre\"); summary.textContent = \"查看原始数据\"; pre.textContent = JSON.stringify(r.data, null, 2); details.append(summary, pre); reasonTd.appendChild(details); }\n        tr.appendChild(reasonTd);\n\n        const flagsTd = document.createElement(\"td\"), flags = getFlags(d);\n        if (flags.length) flags.forEach(([label, color]) => flagsTd.appendChild(badge(label, color))); else flagsTd.textContent = r.error ? \"—\" : \"未检出这些特征\";\n        tr.appendChild(flagsTd);\n\n        const companyTd = document.createElement(\"td\"), companyName = document.createElement(\"div\"), companyType = document.createElement(\"div\");\n        companyName.textContent = d.company?.name || \"—\"; companyType.className = \"muted small\"; companyType.textContent = d.company?.type || \"\"; companyTd.append(companyName, companyType);\n        if (r.companyPercent !== null && r.companyPercent !== undefined) { const rate = document.createElement(\"div\"); rate.className = \"muted small\"; rate.textContent = `网络滥用比例 ${Number(r.companyPercent).toFixed(2)}%`; companyTd.appendChild(rate); }\n        tr.appendChild(companyTd);\n\n        const asnTd = document.createElement(\"td\"), asnName = document.createElement(\"div\"), asnOrg = document.createElement(\"div\");\n        asnName.textContent = d.asn?.asn ? `AS${d.asn.asn}` : \"—\"; asnOrg.className = \"muted small\"; asnOrg.textContent = d.asn?.org || d.asn?.descr || \"\"; asnTd.append(asnName, asnOrg);\n        if (r.asnPercent !== null && r.asnPercent !== undefined) { const rate = document.createElement(\"div\"); rate.className = \"muted small\"; rate.textContent = `网络滥用比例 ${Number(r.asnPercent).toFixed(2)}%`; asnTd.appendChild(rate); }\n        tr.appendChild(asnTd);\n        const loc = d.location ? [d.location.country, d.location.state, d.location.city].filter(Boolean).join(\" / \") : \"—\"; tr.appendChild(cell(loc));\n        body.appendChild(tr);\n      });\n    }\n\n    async function runQuery() {\n      if (!connected) return;\n      const doSecurity = $(\"securityCheck\").checked;\n      const doTcp = $(\"availabilityCheck\").checked;\n      if (!doSecurity && !doTcp) { alert(\"请至少选择一项检测。\"); return; }\n      $(\"queryBtn\").disabled = true; $(\"progressCard\").classList.add(\"show\");\n      try {\n        let parsed = parseInput();\n        if (parsed.invalid.length) throw new Error(\"输入中有格式不正确的项目，请先修正：\\n\" + parsed.invalid.slice(0, 15).join(\"\\n\"));\n        if (parsed.urls.length) {\n          $(\"progressTitle\").textContent = \"正在读取节点 API 地址……\";\n          await resolveApiUrls(parsed.urls);\n          parsed = parseInput();\n        }\n        if (parsed.invalid.length) throw new Error(\"API 返回内容中有无法识别的项目，请检查导入结果：\\n\" + parsed.invalid.slice(0, 15).join(\"\\n\"));\n        if (!parsed.entries.length) throw new Error(\"没有找到可检测的节点。\");\n        if (doSecurity && parsed.ips.length > 1000) throw new Error(\"IP 安全情报一次最多查询 1,000 个不同 IP，请分批导入。\");\n        if (doTcp && parsed.entries.length > 100) throw new Error(\"TCP 连通性一次最多检测 100 个 IP:端口节点。可以保留安全检测，或拆成多个批次进行 TCP 测试。\");\n        if (doSecurity && !apiKeyConfigured) throw new Error(\"尚未配置 IPAPI_KEY。请在 Cloudflare 添加 Secret，或取消勾选 IP 安全性检测。\");\n        const rounds = Number($(\"probeRounds\").value);\n        const timeoutMs = Number($(\"probeTimeout\").value);\n        const accepted = confirm(`识别到 ${parsed.entries.length} 个节点、${parsed.ips.length} 个不同 IP。\\n\\n${doSecurity ? `IP 安全情报：预计消耗 ${parsed.ips.length} 次查询额度。` : \"IP 安全情报：跳过。\"}\\n${doTcp ? `TCP 可用性：每个节点重复 ${rounds} 次，共最多 ${parsed.entries.length * rounds} 次连接测试；未写端口使用 ${$(\"defaultPort\").value}。` : \"TCP 可用性：跳过。\"}\\n\\nTCP 测量位置是 Cloudflare，不是你当前电脑。仅测试你拥有或获准测试的目标。\\n\\n现在开始吗？`);\n        if (!accepted) return;\n\n        let byIp = new Map();\n        if (doSecurity) {\n          $(\"progressTitle\").textContent = `正在查询 ${parsed.ips.length} 个 IP 的安全情报……`;\n          $(\"progressText\").textContent = \"安全情报来自 ipapi.is；同一个 IP 的多个端口只查询一次。\";\n          const response = await fetch(\"/api/lookup\", {\n            method: \"POST\", headers: { \"Content-Type\": \"application/json\", \"Authorization\": \"Bearer \" + appPassword },\n            body: JSON.stringify({ ips: parsed.ips })\n          });\n          const payload = await response.json().catch(() => ({}));\n          if (!response.ok) throw new Error(payload.error || `IP 安全情报查询失败（HTTP ${response.status}）`);\n          byIp = new Map((payload.results || []).map((x) => [String(x.ip).toLowerCase(), x]));\n        }\n\n        records = parsed.entries.map((entry) => {\n          const base = doSecurity\n            ? (byIp.get(entry.ip.toLowerCase()) || { ip: entry.ip, score: null, level: \"查询失败\", levelColor: \"red\", error: \"服务端没有返回该 IP 的安全情报。\" })\n            : { ip: entry.ip, score: null, level: \"未检测\", levelColor: \"gray\", scoreBasis: \"本次未选择 IP 安全情报检测。\", confidence: \"未检测\", data: null };\n          return { ...base, ip: entry.ip, port: Number(entry.port || $(\"defaultPort\").value), label: entry.label, original: entry.original, portCheck: null };\n        });\n\n        let tcpMeta = null;\n        if (doTcp) {\n          $(\"progressTitle\").textContent = `正在测试 ${records.length} 个 TCP 端口……`;\n          $(\"progressText\").textContent = `每个端口重复 ${rounds} 次；Cloudflare 单个请求最多并发 6 条出站 TCP 连接，工具会使用较低并发。`;\n          const endpoints = records.map((r) => ({ ip: r.ip, port: r.port }));\n          const response = await fetch(\"/api/port-check\", {\n            method: \"POST\", headers: { \"Content-Type\": \"application/json\", \"Authorization\": \"Bearer \" + appPassword },\n            body: JSON.stringify({ endpoints, rounds, timeoutMs })\n          });\n          const payload = await response.json().catch(() => ({}));\n          if (!response.ok) throw new Error(payload.error || `TCP 端口检测失败（HTTP ${response.status}）`);\n          const byEndpoint = new Map((payload.results || []).map((x) => [`${String(x.ip).toLowerCase()}|${Number(x.port)}`, x]));\n          records = records.map((r) => ({ ...r, portCheck: byEndpoint.get(`${r.ip.toLowerCase()}|${r.port}`) || { status: \"检测失败\", successes: 0, rounds, successRate: 0, error: \"没有收到该节点的 TCP 测试结果。\" } }));\n          tcpMeta = payload.meta;\n        }\n        rawInputTotal = parsed.recognized;\n        const directCount = records.filter((r) => r.data?.is_abuser === true).length;\n        const tcpGood = records.filter((r) => r.portCheck?.status === \"稳定可达\").length;\n        $(\"progressTitle\").textContent = `检测完成：${records.length} 个节点；IP 直接滥用 ${directCount} 个；TCP 全部成功 ${tcpGood} 个`;\n        $(\"progressText\").textContent = `${doSecurity ? `查询 ${parsed.ips.length} 个不同 IP 的安全情报。` : \"未执行 IP 安全情报查询。\"} ${tcpMeta ? `TCP 测试 ${tcpMeta.checked} 个端点、${tcpMeta.attempts} 次连接尝试，耗时 ${(Number(tcpMeta.elapsedMs || 0) / 1000).toFixed(1)} 秒。` : \"未执行 TCP 检测。\"}`;\n        renderResults();\n      } catch (error) {\n        $(\"progressTitle\").textContent = \"检测未完成\"; $(\"progressText\").textContent = error.message || \"未知错误\";\n        alert(error.message || \"检测失败\");\n      } finally { refreshPreview(); }\n    }\n\n    function csvEscape(value) { const s = value === null || value === undefined ? \"\" : String(value); return '\"' + s.replace(/\"/g, '\"\"') + '\"'; }\n    function downloadFile(filename, content, mime) {\n      const blob = new Blob([\"\\ufeff\", content], { type: mime }), url = URL.createObjectURL(blob), a = document.createElement(\"a\");\n      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);\n    }\n    function exportCSV() {\n      const headers = [\"IP\", \"端口\", \"地区备注\", \"纯净度分\", \"安全评级\", \"TCP状态\", \"TCP建连中位数(ms)\", \"TCP成功次数\", \"TCP测试次数\", \"TCP成功率(%)\", \"TCP延迟波动范围(ms)\", \"评分依据\", \"情报覆盖度\", \"直接滥用标记\", \"Tor\", \"代理\", \"VPN\", \"机房\", \"爬虫\", \"公司\", \"公司网络滥用比例(%)\", \"ASN\", \"ASN组织\", \"ASN网络滥用比例(%)\", \"国家\", \"地区\", \"城市\", \"错误\"];\n      const rows = records.map((r) => { const d = r.data || {}, p = r.portCheck || {}; return [r.ip, r.port, r.label, r.score, r.level, p.status, p.medianMs, p.successes, p.rounds, p.successRate, p.jitterMs, r.scoreBasis, r.confidence,\n        d.is_abuser, d.is_tor, d.is_proxy, d.is_vpn, d.is_datacenter, d.is_crawler, d.company?.name, r.companyPercent,\n        d.asn?.asn, d.asn?.org, r.asnPercent, d.location?.country, d.location?.state, d.location?.city, r.error]; });\n      downloadFile(\"IP节点双检测结果.csv\", [headers, ...rows].map((row) => row.map(csvEscape).join(\",\")).join(\"\\r\\n\"), \"text/csv;charset=utf-8\");\n    }\n    function exportJSON() {\n      const output = { exportedAt: new Date().toISOString(), scoringModel: \"IP cleanliness score is a transparent heuristic; TCP availability is separately reported by successful TCP handshakes, median connect latency and latency range.\",\n        warning: \"The two dimensions are not combined. TCP timing is measured from Cloudflare's outbound network, not the user's device; it is not ICMP ping, TLS verification, or proxy protocol validation.\",\n        inputEntryCount: rawInputTotal, resultCount: records.length, results: records };\n      downloadFile(\"IP节点双检测结果.json\", JSON.stringify(output, null, 2), \"application/json;charset=utf-8\");\n    }\n\n    $(\"connectBtn\").addEventListener(\"click\", connect);\n    $(\"appPassword\").addEventListener(\"keydown\", (e) => { if (e.key === \"Enter\") connect(); });\n    $(\"ipInput\").addEventListener(\"input\", refreshPreview);\n    $(\"securityCheck\").addEventListener(\"change\", refreshPreview);\n    $(\"availabilityCheck\").addEventListener(\"change\", refreshPreview);\n    $(\"defaultPort\").addEventListener(\"change\", refreshPreview);\n    $(\"queryBtn\").addEventListener(\"click\", runQuery);\n    $(\"sampleBtn\").addEventListener(\"click\", () => { $(\"ipInput\").value = \"8.8.8.8\\n1.1.1.1:443#🇺🇸 美国\\n123.111.169.70:2053#🇰🇷 韩国\\nhttps://youxuan.sjzt.de5.net/edgetunnel/KR?limit=10\"; refreshPreview(); });\n    $(\"clearBtn\").addEventListener(\"click\", () => { $(\"ipInput\").value = \"\"; refreshPreview(); });\n    $(\"txtFile\").addEventListener(\"change\", async (event) => {\n      const file = event.target.files?.[0]; if (!file) return;\n      if (file.size > 2 * 1024 * 1024) { alert(\"TXT 文件太大，请控制在 2 MB 以内并分批导入。\"); event.target.value = \"\"; return; }\n      try { $(\"ipInput\").value = await file.text(); refreshPreview(); }\n      catch { alert(\"读取 TXT 文件失败，请将文件保存为 UTF-8 编码后重试。\"); }\n      event.target.value = \"\";\n    });\n    $(\"sortSelect\").addEventListener(\"change\", renderResults);\n    $(\"filterSelect\").addEventListener(\"change\", renderResults);\n    $(\"searchInput\").addEventListener(\"input\", renderResults);\n    $(\"csvBtn\").addEventListener(\"click\", exportCSV); $(\"jsonBtn\").addEventListener(\"click\", exportJSON);\n    refreshPreview();\n  </script>\n</body>\n</html>\n";

const MAX_IPS_PER_JOB = 1000;
const UPSTREAM_BATCH_SIZE = 100;
const UPSTREAM_URL = "https://api.ipapi.is/";
const DEFAULT_SOURCE_HOSTS = ["youxuan.sjzt.de5.net"];
const MAX_SOURCE_URLS = 5;
const MAX_SOURCE_BYTES = 1024 * 1024;
const MAX_TCP_ENDPOINTS = 100;
const TCP_CONCURRENCY = 5;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store, max-age=0",
    "x-content-type-options": "nosniff",
  }});
}
function isValidIPv4(value) {
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  return parts.every((p) => /^\d{1,3}$/.test(p) && !(p.length > 1 && p.startsWith("0")) && Number(p) >= 0 && Number(p) <= 255);
}
function isValidIPv6(value) {
  if (!value || !value.includes(":") || value.includes("%") || (value.match(/::/g) || []).length > 1) return false;
  let candidate = value;
  if (candidate.includes(".")) {
    const p = candidate.lastIndexOf(":");
    if (p < 0 || !isValidIPv4(candidate.slice(p + 1))) return false;
    const n = candidate.slice(p + 1).split(".").map(Number);
    candidate = candidate.slice(0, p + 1) + ((n[0] << 8 | n[1]).toString(16)) + ":" + ((n[2] << 8 | n[3]).toString(16));
  }
  const compressed = candidate.includes("::"), halves = candidate.split("::");
  if (halves.length > 2) return false;
  const groups = [...(halves[0] ? halves[0].split(":") : []), ...(compressed && halves[1] ? halves[1].split(":") : [])];
  if (!groups.every((g) => /^[0-9a-fA-F]{1,4}$/.test(g))) return false;
  return compressed ? groups.length < 8 : groups.length === 8;
}
function isValidIP(value) { return typeof value === "string" && (isValidIPv4(value.trim()) || isValidIPv6(value.trim())); }

// ipapi.is 的 abuser_score 是 0~1 的网络地址比例，例如 0.0078 = 0.78%。
function parseAbuserRatio(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const m = String(raw).trim().match(/^([0-9]+(?:\.[0-9]+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n >= 0 && n <= 1 ? n : null;
}
function classifyCleanliness(score) {
  if (score >= 80) return { label: "纯净", color: "green" };
  if (score >= 65) return { label: "较纯净", color: "blue" };
  if (score >= 45) return { label: "需留意", color: "amber" };
  if (score >= 25) return { label: "高风险", color: "orange" };
  return { label: "极高风险", color: "red" };
}

/*
 * 纯净度分：100 = 在当前数据源情报下较干净；0 = 风险信号很强。
 * 权重是显式启发式规则，不是统计学习模型，也不是攻击概率。
 * 直接 IP 滥用标记权重最高；公司/ASN 取最大网络比例并作对数映射，避免重叠计数。
 * Tor/代理/VPN 只取最强一项，不重复叠加；机房只作轻微用途提示。
 */
function scoreIpData(data) {
  const empty = { score: null, level: "数据不足", levelColor: "gray", confidence: "无", scoreBasis: "服务商没有返回足够的评分字段。", companyPercent: null, asnPercent: null, penalties: {} };
  if (!data || typeof data !== "object") return empty;
  if (data.is_bogon === true) return { ...empty, level: "非公网地址", scoreBasis: "私有、保留或特殊用途地址，不适用公网 IP 纯净度评分。" };

  const companyRatio = parseAbuserRatio(data.company?.abuser_score);
  const asnRatio = parseAbuserRatio(data.asn?.abuser_score);
  const companyPercent = companyRatio === null ? null : companyRatio * 100;
  const asnPercent = asnRatio === null ? null : asnRatio * 100;
  const hasDirectField = typeof data.is_abuser === "boolean";
  if (!hasDirectField && companyPercent === null && asnPercent === null) {
    return { ...empty, companyPercent, asnPercent, scoreBasis: "缺少 IP 直接滥用标记和公司/ASN 网络滥用比例，不能可靠评分。" };
  }

  const directPenalty = data.is_abuser === true ? 60 : 0;
  const networkPercent = Math.max(companyPercent ?? 0, asnPercent ?? 0);
  // 网络比例以百分数计；20% 及以上达到本项满额扣分 30 分。
  const networkPenalty = (companyPercent !== null || asnPercent !== null)
    ? Math.min(30, 30 * Math.log1p(Math.min(networkPercent, 20)) / Math.log1p(20)) : 0;
  // 这些识别特征可能重叠，只取最高一项，不把 proxy+vpn+tor 重复相加。
  const relayPenalty = data.is_tor === true ? 15 : data.is_proxy === true ? 9 : data.is_vpn === true ? 6 : 0;
  const hostingPenalty = data.is_datacenter === true ? 3 : 0;
  const totalPenalty = directPenalty + networkPenalty + relayPenalty + hostingPenalty;
  const score = Math.round(Math.max(0, Math.min(100, 100 - totalPenalty)) * 10) / 10;
  const grade = classifyCleanliness(score);
  const evidenceCount = Number(hasDirectField) + Number(companyPercent !== null) + Number(asnPercent !== null);
  const confidence = evidenceCount >= 3 ? "高" : evidenceCount === 2 ? "中" : "低";
  const reasons = [];
  if (data.is_abuser === true) reasons.push(`IP 级近期滥用标记：是（−${directPenalty}）`);
  else if (data.is_abuser === false) reasons.push("IP 级近期滥用标记：未检出（不等于历史上从未发生滥用）");
  if (companyPercent !== null || asnPercent !== null) {
    const parts = [];
    if (companyPercent !== null) parts.push(`公司网络 ${companyPercent.toFixed(2)}%`);
    if (asnPercent !== null) parts.push(`ASN 网络 ${asnPercent.toFixed(2)}%`);
    reasons.push(`网络背景：${parts.join("；")}；取较高值映射扣分（−${networkPenalty.toFixed(1)}）`);
  } else reasons.push("没有公司/ASN 网络滥用比例");
  if (relayPenalty) reasons.push(`匿名/代理网络特征扣分（−${relayPenalty}；Tor、代理、VPN 只取最强一项）`);
  if (hostingPenalty) reasons.push(`数据中心/托管网络轻度提示（−${hostingPenalty}；不是恶意行为证明）`);
  if (!relayPenalty && !hostingPenalty) reasons.push("未发现本模型计分的代理/VPN/Tor/机房提示");
  reasons.push(`情报覆盖度：${confidence}`);
  return {
    score, level: grade.label, levelColor: grade.color, confidence,
    scoreBasis: reasons.join("。") + "。",
    scoreSource: "transparent-cleanliness-heuristic-v2",
    companyPercent, asnPercent, networkPercent: companyPercent === null && asnPercent === null ? null : networkPercent,
    penalties: { directAbuse: directPenalty, networkBackground: Number(networkPenalty.toFixed(2)), relayType: relayPenalty, datacenter: hostingPenalty, total: Number(totalPenalty.toFixed(2)) },
  };
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let diff = a.length ^ b.length; const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i % Math.max(a.length, 1)) || 0) ^ (b.charCodeAt(i % Math.max(b.length, 1)) || 0);
  return diff === 0;
}
function authorized(request, env) {
  const header = request.headers.get("authorization") || "";
  return Boolean(env.APP_PASSWORD) && header.startsWith("Bearer ") && safeEqual(header.slice(7), env.APP_PASSWORD);
}
function normalizeInputIps(rawIps) {
  if (!Array.isArray(rawIps) || rawIps.length === 0) return { error: "ips 必须是非空数组。" };
  const unique = new Map(), invalid = [];
  for (const raw of rawIps) {
    if (typeof raw !== "string") { invalid.push(String(raw)); continue; }
    const ip = raw.trim();
    if (!isValidIP(ip)) invalid.push(ip);
    else if (!unique.has(ip.toLowerCase())) unique.set(ip.toLowerCase(), ip);
  }
  if (invalid.length) return { error: "请求中包含无效 IP。", invalid: invalid.slice(0, 30) };
  const ips = [...unique.values()];
  if (ips.length > MAX_IPS_PER_JOB) return { error: `单次最多查询 ${MAX_IPS_PER_JOB} 个不同 IP。`, max: MAX_IPS_PER_JOB };
  return { ips };
}
function providerErrorMessage(status, payload) {
  const code = String(payload?.error_code || "");
  if (status === 401 || code === "ERR_FORBIDDEN_INVALID_API_KEY") return "ipapi.is API 密钥无效或已停用，请检查 IPAPI_KEY。";
  if (status === 403 && code === "ERR_FORBIDDEN_API_KEY_REQUIRED") return "服务商要求使用 API 密钥进行批量查询。";
  if (status === 429 || code.includes("QUOTA")) return "服务商额度已用完或暂时限流，请稍后再试。";
  if (status >= 500) return "IP 数据服务暂时发生服务器错误。";
  return payload?.error || `上游服务返回 HTTP ${status}。`;
}
async function lookupChunk(ips, apiKey) {
  const response = await fetch(UPSTREAM_URL, {
    method: "POST", headers: { "content-type": "application/json", "accept": "application/json" },
    body: JSON.stringify({ ips, key: apiKey }), signal: AbortSignal.timeout(25000),
  });
  let payload; try { payload = await response.json(); } catch { payload = null; }
  if (!response.ok || !payload || payload.error) {
    const msg = providerErrorMessage(response.status, payload);
    return ips.map((ip) => ({ ip, error: msg, errorCode: payload?.error_code || `HTTP_${response.status}` }));
  }
  const keys = Object.keys(payload).filter((k) => k !== "total_elapsed_ms");
  const byIp = new Map(keys.map((k) => [k.toLowerCase(), payload[k]]));
  return ips.map((ip) => {
    const data = byIp.get(ip.toLowerCase());
    if (!data || typeof data !== "object") return { ip, error: "服务商没有返回该 IP 的结果。", errorCode: "MISSING_RESULT" };
    return { ip, data, ...scoreIpData(data) };
  });
}

function allowedSourceHosts(env) {
  const extra = String(env.SOURCE_HOSTS || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  return new Set([...DEFAULT_SOURCE_HOSTS, ...extra]);
}
function extractJsonNodeLines(value, out = []) {
  if (Array.isArray(value)) {
    for (const item of value) extractJsonNodeLines(item, out);
    return out;
  }
  if (typeof value === "string") {
    const text = value.trim();
    if (/(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?|\[[0-9a-fA-F:]+\](?::\d{1,5})?/.test(text)) out.push(text);
    return out;
  }
  if (value && typeof value === "object") {
    const ipValue = [value.ip, value.address, value.server, value.host].find((v) => typeof v === "string" && isValidIP(v));
    if (ipValue) {
      const portValue = value.port;
      const port = Number.isInteger(Number(portValue)) && Number(portValue) >= 1 && Number(portValue) <= 65535 ? String(Number(portValue)) : "";
      const formattedIp = ipValue.includes(":") ? `[${ipValue}]` : ipValue;
      const label = [value.country, value.region, value.name, value.tag, value.remark, value.note].find((v) => typeof v === "string" && v.trim()) || "";
      out.push(formattedIp + (port ? ":" + port : "") + (label ? "#" + label.replace(/#/g, " ") : ""));
      return out;
    }
    for (const child of Object.values(value)) extractJsonNodeLines(child, out);
  }
  return out;
}

async function importOneSource(rawUrl, env) {
  let target;
  try { target = new URL(rawUrl); } catch { throw new Error("API 地址不是有效 URL：" + rawUrl); }
  if (target.protocol !== "https:") throw new Error("只允许 HTTPS API 地址：" + rawUrl);
  if (target.username || target.password || (target.port && target.port !== "443")) throw new Error("API 地址不能包含账号密码或非标准端口：" + rawUrl);
  if (!allowedSourceHosts(env).has(target.hostname.toLowerCase())) {
    throw new Error(`域名 ${target.hostname} 不在允许名单中。请在 Worker 的 SOURCE_HOSTS 变量中添加该域名。`);
  }
  const response = await fetch(target.toString(), {
    method: "GET", headers: { "accept": "text/plain, application/json, text/*" },
    redirect: "manual", signal: AbortSignal.timeout(15000),
  });
  if (response.status >= 300 && response.status < 400) throw new Error("API 地址返回了跳转。为防止跳转到未允许的站点，工具不会自动跟随。");
  if (!response.ok) throw new Error(`API 地址返回 HTTP ${response.status}：${target.hostname}`);
  const type = (response.headers.get("content-type") || "").toLowerCase();
  if (type.includes("text/html")) throw new Error("返回的是网页 HTML，不是节点文本或 JSON API。");
  const lengthHeader = Number(response.headers.get("content-length") || 0);
  if (lengthHeader > MAX_SOURCE_BYTES) throw new Error("API 返回内容超过 1 MB 限制。");
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > MAX_SOURCE_BYTES) throw new Error("API 返回内容超过 1 MB 限制。");
  let text = new TextDecoder("utf-8").decode(bytes);
  if (!text.trim()) throw new Error("API 返回内容为空。");
  if (type.includes("application/json")) {
    let parsed;
    try { parsed = JSON.parse(text); } catch { throw new Error("API 声明返回 JSON，但内容不是有效 JSON。"); }
    const lines = extractJsonNodeLines(parsed);
    if (!lines.length) throw new Error("JSON 中没有识别到 IP 字段或 IP 节点字符串。");
    text = lines.join("\n");
  }
  return { url: target.toString(), text };
}
async function importSources(body, env) {
  if (!Array.isArray(body?.urls) || body.urls.length === 0) return json({ error: "urls 必须是非空数组。" }, 400);
  if (body.urls.length > MAX_SOURCE_URLS) return json({ error: `一次最多读取 ${MAX_SOURCE_URLS} 个 API 地址。` }, 400);
  if (body.urls.some((u) => typeof u !== "string" || u.length > 2048)) return json({ error: "API 地址格式不正确或过长。" }, 400);
  try {
    const sources = await Promise.all(body.urls.map((u) => importOneSource(u, env)));
    return json({ ok: true, sources });
  } catch (e) { return json({ error: e?.message || "读取 API 地址失败。" }, 502); }
}


// 仅允许公网单 IP 地址：拒绝私有、回环、链路本地、保留、组播和文档示例地址。
function isGloballyRoutableIP(ip) {
  if (isValidIPv4(ip)) {
    const a = ip.split(".").map(Number);
    const n = (((a[0] << 24) >>> 0) + (a[1] << 16) + (a[2] << 8) + a[3]) >>> 0;
    const inCidr = (base, bits) => ((n >>> (32 - bits)) >>> 0) === ((base >>> (32 - bits)) >>> 0);
    const blocked = [
      [0x00000000, 8], [0x0a000000, 8], [0x64400000, 10], [0x7f000000, 8],
      [0xa9fe0000, 16], [0xac100000, 12], [0xc0000000, 24], [0xc0000200, 24],
      [0xc0586300, 24], [0xc0a80000, 16], [0xc6120000, 15], [0xc6336400, 24],
      [0xcb007100, 24], [0xe0000000, 4], [0xf0000000, 4]
    ];
    return !blocked.some(([base, bits]) => inCidr(base, bits));
  }
  if (isValidIPv6(ip)) {
    // 仅接受 2000::/3 全球单播地址；拒绝 IPv4 映射、唯一本地、链路本地、组播和特殊用途地址。
    const first = parseInt(ip.split(":")[0] || "0", 16);
    if (!(first >= 0x2000 && first <= 0x3fff)) return false;
    const normalized = ip.toLowerCase();
    if (normalized === "2001:db8" || normalized.startsWith("2001:db8:")) return false;
    return true;
  }
  return false;
}

function normalizeTcpEndpoints(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return { error: "endpoints 必须是非空数组。" };
  if (raw.length > MAX_TCP_ENDPOINTS) return { error: `单次最多检测 ${MAX_TCP_ENDPOINTS} 个 IP:端口节点。`, max: MAX_TCP_ENDPOINTS };
  const unique = new Map(), invalid = [];
  for (const item of raw) {
    const ip = typeof item?.ip === "string" ? item.ip.trim() : "";
    const port = Number(item?.port);
    if (!isValidIP(ip) || !isGloballyRoutableIP(ip)) { invalid.push(`${ip || "(空 IP)"}：只允许有效公网 IP，不接受内网、保留或特殊地址。`); continue; }
    if (!Number.isInteger(port) || port < 1 || port > 65535) { invalid.push(`${ip}：端口必须是 1–65535 的整数。`); continue; }
    if (port === 25) { invalid.push(`${ip}:25：Cloudflare Workers 禁止连接 TCP 25 端口。`); continue; }
    const key = ip.toLowerCase() + "|" + port;
    if (!unique.has(key)) unique.set(key, { ip, port });
  }
  if (invalid.length) return { error: "端点列表包含不允许或无效的目标。", invalid: invalid.slice(0, 20) };
  return { endpoints: [...unique.values()] };
}

async function oneTcpProbe(endpoint, timeoutMs) {
  const started = performance.now();
  let socket = null, timer = null;
  try {
    socket = connect({ hostname: endpoint.ip, port: endpoint.port }, { secureTransport: "off" });
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("PROBE_TIMEOUT")), timeoutMs);
    });
    await Promise.race([socket.opened, timeout]);
    const elapsed = Math.round((performance.now() - started) * 10) / 10;
    return { ok: true, latencyMs: elapsed, error: null };
  } catch (error) {
    const message = String(error?.message || error || "连接失败");
    const kind = message.includes("PROBE_TIMEOUT") ? "timeout"
      : /refused|reset|unreachable/i.test(message) ? "rejected_or_unreachable"
      : /disallowed|not allowed|proxy request failed|loop detected/i.test(message) ? "platform_blocked"
      : "connection_error";
    return { ok: false, latencyMs: null, error: kind };
  } finally {
    if (timer) clearTimeout(timer);
    if (socket) { try { await socket.close(); } catch {} }
  }
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
}

async function probeEndpoint(endpoint, rounds, timeoutMs) {
  const runs = [];
  for (let i = 0; i < rounds; i++) runs.push(await oneTcpProbe(endpoint, timeoutMs));
  const good = runs.filter((x) => x.ok).map((x) => x.latencyMs);
  const errors = runs.filter((x) => !x.ok);
  const successes = good.length;
  const status = successes === rounds ? "稳定可达"
    : successes > 0 ? "间歇可达"
    : errors.every((x) => x.error === "timeout") ? "连续超时"
    : "未连通（可能关闭/拦截）";
  return {
    ip: endpoint.ip, port: endpoint.port, status, rounds, successes,
    successRate: Math.round(successes / rounds * 100),
    medianMs: median(good),
    jitterMs: good.length > 1 ? Math.round((Math.max(...good) - Math.min(...good)) * 10) / 10 : good.length === 1 ? 0 : null,
    errors: errors.map((x) => x.error),
    runs
  };
}

async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

async function runTcpChecks(body) {
  const normalized = normalizeTcpEndpoints(body?.endpoints);
  if (normalized.error) return json(normalized, 400);
  const rounds = Number(body?.rounds ?? 3);
  const timeoutMs = Number(body?.timeoutMs ?? 2000);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 5) return json({ error: "重复次数必须是 1–5 次。" }, 400);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 500 || timeoutMs > 3000) return json({ error: "单次超时必须为 500–3000 毫秒。" }, 400);
  const started = Date.now();
  const results = await mapWithConcurrency(normalized.endpoints, TCP_CONCURRENCY,
    (endpoint) => probeEndpoint(endpoint, rounds, timeoutMs));
  return json({ ok: true, meta: {
    checked: results.length, attempts: results.length * rounds,
    rounds, timeoutMs, concurrency: TCP_CONCURRENCY,
    elapsedMs: Date.now() - started,
    note: "TCP 握手从 Cloudflare Worker 出口发起；不是用户本地 Ping，不检查 TLS 或代理应用层协议。"
  }, results });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return new Response(INDEX_HTML, { headers: {
      "content-type": "text/html; charset=utf-8", "cache-control": "no-store, max-age=0", "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none';",
    }});
    if (request.headers.get("Origin")) {
      try { if (new URL(request.headers.get("Origin")).origin !== url.origin) return json({ error: "跨站请求被拒绝。" }, 403); }
      catch { return json({ error: "Origin 请求头无效。" }, 403); }
    }
    if (!env.APP_PASSWORD) return json({ error: "服务器尚未配置 APP_PASSWORD。" }, 503);
    if (!authorized(request, env)) return json({ error: "口令不正确或未填写。" }, 401);
    if (url.pathname === "/api/health" && request.method === "GET") return json({ ok: true, provider: "ipapi.is", tcpCheck: true, apiKeyConfigured: Boolean(env.IPAPI_KEY) });
    if (url.pathname === "/api/import-sources") {
      if (request.method !== "POST") return json({ error: "请使用 POST 请求。" }, 405);
      let body; try { body = await request.json(); } catch { return json({ error: "请求正文不是有效 JSON。" }, 400); }
      return importSources(body, env);
    }
    if (url.pathname === "/api/port-check") {
      if (request.method !== "POST") return json({ error: "请使用 POST 请求。" }, 405);
      let body; try { body = await request.json(); } catch { return json({ error: "请求正文不是有效 JSON。" }, 400); }
      return runTcpChecks(body);
    }
    if (url.pathname !== "/api/lookup") return json({ error: "接口不存在。" }, 404);
    if (request.method !== "POST") return json({ error: "请使用 POST 请求。" }, 405);
    if (!env.IPAPI_KEY) return json({ error: "服务器尚未配置 IPAPI_KEY。" }, 503);
    let body; try { body = await request.json(); } catch { return json({ error: "请求正文不是有效 JSON。" }, 400); }
    const normalized = normalizeInputIps(body?.ips);
    if (normalized.error) return json(normalized, 400);
    const ips = normalized.ips, results = [], started = Date.now(); let batchesSent = 0;
    for (let i = 0; i < ips.length; i += UPSTREAM_BATCH_SIZE) {
      const chunk = ips.slice(i, i + UPSTREAM_BATCH_SIZE); batchesSent += 1;
      let batch;
      try { batch = await lookupChunk(chunk, env.IPAPI_KEY); }
      catch (e) {
        const message = e?.name === "TimeoutError" ? "查询超时，请稍后重试这一组 IP。" : "连接 IP 数据服务失败，请稍后重试。";
        batch = chunk.map((ip) => ({ ip, error: message, errorCode: "UPSTREAM_NETWORK_ERROR" }));
      }
      results.push(...batch);
      const rejected = batch.some((r) => ["HTTP_403", "HTTP_429"].includes(r.errorCode) || String(r.errorCode || "").startsWith("ERR_FORBIDDEN") || String(r.errorCode || "").includes("QUOTA"));
      if (rejected) {
        results.push(...ips.slice(i + chunk.length).map((ip) => ({ ip, error: "前一批已被服务商拒绝，工具为避免继续触发限流而停止后续查询。", errorCode: "NOT_ATTEMPTED_AFTER_UPSTREAM_REJECTION" })));
        break;
      }
    }
    const failed = results.filter((r) => r.error).length;
    const skipped = results.filter((r) => r.errorCode === "NOT_ATTEMPTED_AFTER_UPSTREAM_REJECTION").length;
    return json({ ok: true, provider: "ipapi.is", meta: {
      requested: ips.length, succeeded: ips.length - failed, failed, skipped, upstreamBatches: batchesSent,
      elapsedMs: Date.now() - started,
      note: "每个不同 IP 消耗一次服务商查询额度；同 IP 的不同端口只查询一次。纯净度分为启发式规则分，不是概率。",
    }, results });
  },
};
