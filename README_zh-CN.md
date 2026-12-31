# Komari Dash

[English](README.md)

一个现代化的服务器监控面板主题，适用于 [Komari](https://github.com/komari-monitor/komari)，移植自 [NezhaDash](https://github.com/hamster1963/nezha-dash)。

![预览](preview.png)

## 功能特性

- 基于 Komari RPC2 的实时服务器监控
- 交互式世界地图，显示服务器位置
- 详细的服务器页面，包含 CPU、内存、磁盘、网络、连接数、进程图表
- 上下行网速自动切换 B/s、KB/s、MB/s、GB/s，支持鼠标悬停和触屏滑动查看历史采样
- 网络延迟监控，支持 Ping 图表和 Peak Cut（EWMA 平滑）
- 深色 / 浅色主题切换
- 多语言支持（English、Bahasa Indonesia、简体中文、繁體中文、日本語）
- 搜索命令面板
- 响应式设计，适配移动端和桌面端
- OS Logo 图标（font-logos）
- 动画圆形进度条
- 列表视图和卡片视图切换

## 兼容性

从 [Komari 1.7.0](https://github.com/komari-monitor/komari/releases/tag/1.7.0) 开始，主题发布版本号与适配的 Komari 官方版本号保持一致。本次构建适配并已使用官方 [1.7.1](https://github.com/komari-monitor/komari/releases/tag/1.7.1) 服务端实测。

从 3.x 主题升级时，版本号变小是编号规则调整。如果主题管理没有提示更新，请手动上传新版 `KomariDash.zip`。

主题统一通过 `/api/rpc2` 读取数据，不再调用旧的 `/api/recent/*` 和 `/api/records/*` 路由。后台与终端继续由 Komari 内置界面接管。

首页仅汇总在线节点。节点累计流量使用服务端计算的值，包含周期重置和手动校准；详情页按配置显示周期和配额。Ping 图表用 `--` 表示无有效延迟，保留真实零值和丢包断点，估算的丢包率标记为 `≈`。

## 安装

1. 在 Komari 管理后台打开主题管理页面
2. 上传 [Releases](../../releases) 页面中的 `KomariDash.zip` 文件
3. 完成

## 本地开发

```bash
npm ci
npm run dev
```

## 正式生产构建

```bash
npm ci
npm run zip
```

生成的 `KomariDash.zip` 即可上传使用。

发布前可运行 `npm test` 进行检查；测试不会把正式构建变成测试版。

### 子路径部署

默认 ZIP 用于域名根目录 `/`。部署到 `/monitor/` 时，在 `.env.production.local` 中设置 `VITE_BASE_URL=/monitor/`，再执行 `npm run zip`。主题资源、页面路由、站点图标、RPC 和后台链接使用同一前缀。反向代理需正确处理该前缀下的接口、详情页直达请求及重定向。主题无法修改 Komari 内置后台或终端的基础路径。

## 配置项

主题设置可在 Komari 面板中配置：

| 选项 | 说明 | 默认值 |
|------|------|--------|
| 显示国旗 | 在服务器卡片上显示国旗图标 | `true` |
| 显示分组标签 | 显示服务器分组标签筛选 | `true` |
| 显示流量统计 | 在服务器卡片上显示总上传/下载流量 | `false` |
| 禁用卡通图标 | 隐藏网络卡片上的卡通图标 | `false` |
| 固定顶部服务器名 | 将服务器名称固定在卡片顶部 | `false` |
| 显示分组数量 | 在分组标签旁显示服务器数量 | `false` |

网速与累计流量按 1024 换算。网络图表保留原始字节速率，按真实采样时间绘制，取最近 15 分钟上下行峰值并预留 12% 的顶部空间。悬停或滑动时显示采样时间和双向速率，缺失的读数显示为 `--`，与实测零值区分。

## 致谢

- 原始设计和代码来自 [hamster1963/nezha-dash](https://github.com/hamster1963/nezha-dash)
- 网速单位和动态刻度参考 [qwer-xyz/komari-theme-zen](https://github.com/qwer-xyz/komari-theme-zen)
- 使用 React、Vite、TailwindCSS、Recharts、d3-geo 构建

## 许可证

MIT
