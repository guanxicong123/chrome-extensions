# SaaS 环境切换 Chrome 扩展

## 📖 简介

这是一个用于快速切换 SaaS 项目接口环境的 Chrome 浏览器扩展。通过简单的点击操作，即可在不同环境（dev、sit、uat、petest、demo、prod）之间快速切换，无需手动修改 localStorage。

## 🚀 安装步骤

### 方法一：加载未打包的扩展（推荐用于开发）

1. 打开 Chrome 浏览器，访问 `chrome://extensions/`
2. 开启右上角的 **"开发者模式"** 开关
3. 点击左上角的 **"加载已解压的扩展程序"** 按钮
4. 选择本文件夹（`chrome-extension`）
5. 扩展安装完成！🎉

### 方法二：打包扩展（用于分发）

1. 在 `chrome://extensions/` 页面点击 **"打包扩展程序"**
2. 选择本文件夹（`chrome-extension`）
3. 生成 `.crx` 文件后可以分发给团队成员

## 📱 使用方法

1. **打开扩展**：点击浏览器工具栏中的扩展图标
2. **选择环境**：在弹出的界面中点击要切换的环境（如 SIT、UAT 等）
3. **应用更改**：
   - **登录页面**：切换环境后会自动跳转到新环境的登录页
   - **普通页面**：点击 **"🔄 刷新页面"** 按钮应用更改
4. **查看详情**：点击 **"ℹ️ 查看详情"** 查看当前环境的详细信息

### 🔍 登录页面特殊处理

扩展会自动检测当前是否为登录页面（通过 URL 路径判断）：

- **登录页面**：环境信息从 URL 路径中读取（如 `/dev/#/login`、`/sit/#/login`）
- **切换时**：修改 URL 路径前缀，删除 localStorage 中的 `_baseURL`，自动跳转
- **普通页面**：环境信息从 localStorage 读取，切换时设置 localStorage

## 🌍 支持的环境

| 环境标识 | 环境名称     | 路径前缀  | 后端地址                           |
| -------- | ------------ | --------- | ---------------------------------- |
| dev      | 开发环境     | `/dev`    | https://saas-dev.quickegret.com    |
| sit      | SIT 测试环境 | `/sit`    | https://saas-sit.quickegret.com    |
| uat      | UAT 测试环境 | `/uat`    | https://saas-uat.quickegret.com    |
| petest   | PE 测试环境  | `/petest` | https://saas-petest.quickegret.com |
| demo     | 演示环境     | `/demo`   | https://saas-demo.quickegret.com   |
| prod     | 生产环境     | `/prod`   | https://saas.kuailutech.cn         |

⚠️ **注意**：生产环境请谨慎使用！

## 🎨 功能特性

- ✅ 快速切换环境（一键切换）
- ✅ 显示当前环境状态（高亮显示）
- ✅ 查看环境详细信息（路径、后端地址等）
- ✅ 一键刷新页面应用更改
- ✅ 美观的用户界面
- ✅ 实时同步 localStorage 设置
- ✅ **智能登录页检测**：自动识别登录页面，通过 URL 切换环境
- ✅ **双模式支持**：
  - 登录页面：通过修改 URL 路径切换环境，自动删除 localStorage
  - 普通页面：通过 localStorage 切换环境

## 🔧 技术实现

- **Manifest V3**：使用最新的 Chrome 扩展 API
- **localStorage 操作**：通过 `chrome.scripting.executeScript` 操作页面的 localStorage
- **响应式设计**：适配不同屏幕尺寸

## 📝 文件说明

- `manifest.json` - 扩展配置文件
- `popup.html` - 弹窗界面 HTML
- `popup.css` - 弹窗样式
- `popup.js` - 弹窗逻辑和交互
- `content.js` - 内容脚本（可选）
- `icons/` - 扩展图标文件夹

## 🖼️ 图标说明

需要在 `icons/` 文件夹中放置三个尺寸的图标：

- `icon16.png` - 16x16 像素
- `icon48.png` - 48x48 像素
- `icon128.png` - 128x128 像素

可以使用在线工具生成图标，或者使用简单的图标设计工具。

## ⚠️ 注意事项

1. 扩展需要访问所有网站的权限（用于操作 localStorage 和修改 URL）
2. **登录页面**：切换环境后会自动跳转，无需手动刷新
3. **普通页面**：切换环境后需要点击"刷新页面"按钮才能生效
4. 生产环境切换请谨慎操作
5. 如果遇到权限问题，请检查扩展权限设置
6. 登录页面的环境切换基于 URL 路径，确保 URL 格式正确（如 `/dev/#/login`）

## 🐛 故障排除

### 扩展无法加载

- 确保开启了"开发者模式"
- 检查 `manifest.json` 文件格式是否正确

### 无法切换环境

- 检查当前标签页是否允许脚本执行
- 查看浏览器控制台是否有错误信息
- 确认扩展权限已正确授予

### 图标不显示

- 确保 `icons/` 文件夹中有对应尺寸的图标文件
- 检查图标文件路径是否正确

## 📄 许可证

本项目仅供内部使用。

## 👥 贡献

如有问题或建议，请联系开发团队。
