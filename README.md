# 家庭小药箱

家庭共用的用药管理 PWA：药物库存、成员用药提醒、过期预警与服用记录。数据保存在浏览器本地，并通过 **私有 GitHub 仓库** 在多设备间同步。无自建服务器。

## 功能

- 药物 CRUD（名称、规格、用法、库存、有效期、分类）
- 家庭成员管理；提醒与服用记录归属成员
- 每日固定时刻用药提醒（浏览器本地通知）
- 过期 / 临期（30 / 7 / 1 天）预警
- 服用记录（提醒确认 / 手动补记），可选扣减库存
- GitHub Contents API 整包同步（默认 `kit.json`），冲突按 `updatedAt` 最后写入获胜

## 技术栈

Vue 3 · Vite · TypeScript · Pinia · Vue Router · Dexie · vite-plugin-pwa

## 本地开发

```bash
npm install
npm run dev
```

构建：

```bash
npm run build
npm run preview
```

部署到任意静态托管（需 HTTPS，PWA / 通知才可用）。应用代码仓与数据仓可以分开。

### 部署到 GitHub Pages

本仓库已配置 Actions：推送到 `main` 会自动构建并发布。

1. 打开仓库 **Settings → Pages**
2. **Source** 选 **GitHub Actions**
3. 推送代码到 `main`（或手动跑 Actions 里的 `Deploy GitHub Pages`）
4. 访问：https://salenju.github.io/home-edicine-kit/

本地预览 Pages 构建结果：

```bash
GITHUB_PAGES=true npm run build && npm run preview
```

## 配置 GitHub 同步

1. 使用私有 GitHub 账号新建一个 **private** 仓库（可为空仓库）。
2. 创建 Personal Access Token：
   - 推荐 **Fine-grained token**：仅授权该仓库的 **Contents: Read and write**
   - 或 Classic token，勾选 `repo`
3. 在应用「设置」中分别填写：
   - 用户名 / 组织：默认 `salenju`
   - 私有仓库名：默认 `stock-advisor-data`
   - 数据路径：默认 `kit.json`
   - 分支：默认 `main`
   - 访问令牌（Fine-grained PAT，只存本机 IndexedDB，**不会**写入同步文件）
4. 点击「测试连接并同步」。若远程尚无文件，推送时会自动创建。

### 安全提示

- Token 等同密码，不要截图外传，可随时在 GitHub 撤销。
- 同步数据为明文 JSON，请务必使用私有仓库。
- 家庭成员共用同一 Token/仓库即可共享同一份药箱数据。

## 通知说明

提醒仅使用浏览器 / PWA 本地通知，不支持短信或邮件。应用关闭后能否准时提醒取决于系统与浏览器（尤其 iOS Safari 限制较多）。打开应用或回到前台时会检查到期提醒与过期预警。

## 数据模型

同步文件示例结构见应用内写入的 `KitData`（`members` / `medicines` / `reminders` / `usageRecords`）。本机设置（Token、仓库名等）不同步。
