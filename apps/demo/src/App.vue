<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <div class="demo-app">
    <header class="demo-header">
      <RouterLink to="/" class="demo-brand">
        <span class="demo-brand-mark" aria-hidden="true">PF</span>
        <span>PaperForm Designer</span>
      </RouterLink>
      <nav class="demo-nav">
        <RouterLink to="/" class="demo-nav-link">模板列表</RouterLink>
        <a
          class="demo-nav-link"
          href="https://github.com/xuxinlong001/paperform-designer"
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </a>
      </nav>
    </header>
    <main class="demo-main">
      <RouterView />
    </main>
  </div>
</template>
