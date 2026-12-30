<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { PaperFormDesigner } from 'paperform-designer'
import { dataSource } from '../dataSource'

const route = useRoute()
const router = useRouter()

const lastError = ref('')

const templateId = computed<number | null>(() => {
  const raw = Array.isArray(route.params.templateId)
    ? route.params.templateId[0]
    : route.params.templateId
  const id = Number(raw)
  return Number.isInteger(id) && id > 0 ? id : null
})

function onError(message: string) {
  lastError.value = message
  ElMessage.error(message)
}
</script>

<template>
  <div class="designer-host" :data-last-error="lastError || undefined">
    <PaperFormDesigner
      v-if="templateId != null"
      :key="templateId"
      :template-id="templateId"
      :data-source="dataSource"
      height="calc(100vh - 48px)"
      @error="onError"
    />
    <div v-else class="demo-empty">
      <p>无效的模板编号。</p>
      <button type="button" class="demo-btn" @click="router.push('/')">返回模板列表</button>
    </div>
  </div>
</template>
