# 图标文件说明

请在此文件夹中放置以下三个尺寸的图标文件：

- `icon16.png` - 16x16 像素（工具栏图标）
- `icon48.png` - 48x48 像素（扩展管理页面）
- `icon128.png` - 128x128 像素（Chrome Web Store）

## 图标生成方法

### 方法一：使用在线工具
1. 访问 https://www.favicon-generator.org/ 或类似工具
2. 上传你的图标图片
3. 下载生成的图标文件
4. 重命名并放置到本文件夹

### 方法二：使用设计工具
使用 Figma、Photoshop、GIMP 等工具创建：
- 背景色：`#667eea`（紫色渐变）
- 图标：可以使用地球图标 🌐 或其他相关图标
- 尺寸：确保是正方形

### 方法三：临时使用占位图
如果暂时没有图标，可以使用纯色图片：
- 创建一个 128x128 的紫色图片（#667eea）
- 复制为三个不同尺寸的文件

## 快速创建占位图标

可以使用以下命令（需要 ImageMagick）：

```bash
# 创建 16x16 图标
convert -size 16x16 xc:#667eea icon16.png

# 创建 48x48 图标
convert -size 48x48 xc:#667eea icon48.png

# 创建 128x128 图标
convert -size 128x128 xc:#667eea icon128.png
```

或者使用在线工具快速生成：
- https://www.favicon-generator.org/
- https://realfavicongenerator.net/

