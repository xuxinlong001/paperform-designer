# paperform-designer

纸质表单可视化设计器组件（Vue 3 + Pinia + Element Plus）。

## 安装

当前未发布到 npm，通过 GitHub Release 附带的 tgz 安装：

```bash
pnpm add https://github.com/xuxinlong001/paperform-designer/releases/download/v0.1.0/paperform-designer-0.1.0.tgz vue pinia element-plus
```

## 使用

```vue
<script setup lang="ts">
import PaperFormDesigner, { createLocalDataSource } from 'paperform-designer'
import 'paperform-designer/style.css'

const dataSource = createLocalDataSource()
</script>

<template>
  <div style="height: 100vh">
    <PaperFormDesigner :template-id="1" :data-source="dataSource" />
  </div>
</template>
```

完整文档、Props、数据适配器和在线 Demo 见主仓库：https://github.com/xuxinlong001/paperform-designer
