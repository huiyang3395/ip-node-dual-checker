# IP 节点双检测器 v3.1（Cloudflare Worker）

批量检测 IP 节点的两项指标，并列展示、分别排序，不合成单一总分：

1. **IP 安全性**：调用 [ipapi.is](https://ipapi.is/) 情报，显示纯净度规则分（0–100）与滥用/网络特征。纯净度分是规则分，不是恶意概率，也不是自动封禁依据。
2. **节点可用性**：Cloudflare Worker 对输入的 `IP:端口` 发起 TCP 连接，重复测试 3 或 5 次，显示成功率、建连中位延迟和延迟波动范围。

> 重要边界：TCP 测量从 Cloudflare 数据中心发起，不是你自己的电脑到节点的延迟。TCP 连接成功不等于 TLS、代理协议或实际访问网站成功；连接失败也不一定是端口关闭，可能被防火墙过滤。本工具没有做 ICMP Ping、TLS 证书验证、HTTP 请求、代理协议握手或吞吐量测速。仅测试你拥有或获准测试的目标。评分与测量口径详见 [docs/评分和测量口径说明.txt](docs/评分和测量口径说明.txt)。

## 文件说明

| 文件 | 说明 |
|---|---|
| `worker.js` | Cloudflare Worker 完整代码（内嵌网页界面），部署时粘贴到 Workers 在线编辑器 |
| `preview.html` | 网页界面预览（与 Worker 内嵌界面对应，仅供本地查看界面） |
| `docs/使用教程_纯网页部署.txt` | 纯网页部署与使用教程 |
| `docs/本次修复说明.txt` | v3.1 变量修复说明（`MAX_IPS_PER_JOB` 未声明赋值错误） |
| `docs/本地测试报告.txt` | v3.1 本地测试报告 |
| `docs/评分和测量口径说明.txt` | 评分与测量口径说明 |

## 部署方法（Cloudflare Workers 纯网页部署，免安装）

1. 打开 Cloudflare 控制台：https://dash.cloudflare.com/
2. 左侧点击 **Workers & Pages**，新建一个 Worker（或打开已有的 Worker）。
3. 点击 **Edit Code**，将本仓库 `worker.js` 的全部内容复制粘贴进去（全选替换旧代码）。
4. 点击 **Deploy** 部署。
5. 在该 Worker 的设置中添加两个 Secret（不要把真实值写进代码或提交到仓库）：
   - `APP_PASSWORD`：网页访问口令，自己设定。
   - `IPAPI_KEY`：ipapi.is 的 API Key，在 ipapi.is 申请。若只检测 TCP、不查 IP 安全性，可取消网页里的“检测 IP 安全性”，但建议保留该 Secret。
6. 打开 Worker 的 `workers.dev` 网址，输入 `APP_PASSWORD` 连接后即可使用。

可选普通变量：`SOURCE_HOSTS`（逗号分隔的 HTTPS API 域名精确允许名单）。代码默认允许的 API 来源域名为 `youxuan.sjzt.de5.net`（教程中的示例来源）；如需改用自己的节点来源接口，请通过 `SOURCE_HOSTS` 替换为你自己的域名，不要直接改代码里的默认值后把个人配置公开。

## 使用方法

粘贴节点或导入 TXT，支持例如：

```text
8.8.8.8
1.1.1.1:443#美国
[2001:4860:4860::8888]:443#IPv6
```

- 未写端口时使用“默认端口”下拉框，默认 443。
- 选择“检测 IP 安全性”和/或“检测 TCP 端口可用性”，建议 TCP 重复测试 3 次、单次超时 2 秒。
- 推荐用法：先跑 TCP 检测筛出端口稳定可达的节点，再看 IP 安全情报排除滥用证据强的 IP。

## 限制

- IP 安全情报：最多 1,000 个不同 IP；每个不同 IP 消耗一次服务商额度，同 IP 不同端口不重复查询。
- TCP 可用性：一次最多 100 个 `IP:端口` 节点，每节点最多重复 5 次，5 路并发（低于 Cloudflare 每请求 6 个同时出站连接的官方限制）。
- 只接受具体公网 IPv4/IPv6，不支持 CIDR 网段、域名、内网 IP、回环地址、链路本地地址、组播地址和 TCP 25 端口。
- Cloudflare 出口网络与本地运营商环境不同，某些服务器会屏蔽 Cloudflare 出口，可能出现本地能连、Worker 测试失败的差异。
- “稳定可达”只表示本轮多次 TCP 建连全部成功，不代表永远在线。

## 版本

- **v3.1（变量修复版）**：修复 `_IPS_PER_JOB = 1000;` 未声明赋值导致的 `ReferenceError`，统一为 `const MAX_IPS_PER_JOB = 1000;`。本地检查：Worker 模块语法检查通过、TCP 辅助函数模拟测试 10 项通过、输入解析测试通过（详见 `docs/本地测试报告.txt`）。尚未在真实 Cloudflare 账户上实际部署验证，也未用真实公网目标验证网络连通性。
