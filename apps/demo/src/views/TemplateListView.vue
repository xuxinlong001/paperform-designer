<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  LOCAL_DATA_STORAGE_KEY,
  type FormCategory,
  type FormTemplate,
  type TemplateListItem,
  type TemplatePage
} from 'paperform-designer'
import { dataSource } from '../dataSource'

const router = useRouter()

const categories = ref<FormCategory[]>([])
const templates = ref<TemplateListItem[]>([])
const loading = ref(false)
const loadError = ref('')

const newOpen = ref(false)
const newName = ref('')
const newCategoryId = ref<number | null>(null)
const newError = ref('')
const creating = ref(false)

const importInputRef = ref<HTMLInputElement | null>(null)

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : '操作失败'
}

function categoryName(categoryId: number | null): string {
  if (categoryId == null) return '未分类'
  return categories.value.find((item) => item.categoryId === categoryId)?.name ?? '未分类'
}

function formatUpdated(updatedAt: string | null): string {
  if (!updatedAt) return '—'
  return updatedAt.replace('T', ' ').slice(0, 19)
}

async function loadAll() {
  loading.value = true
  loadError.value = ''
  try {
    const [cats, list] = await Promise.all([dataSource.listCategories(), dataSource.listTemplates()])
    categories.value = cats
    templates.value = list
  } catch (err) {
    loadError.value = errorText(err)
  } finally {
    loading.value = false
  }
}

function openCreate() {
  newName.value = ''
  newCategoryId.value = categories.value[0]?.categoryId ?? null
  newError.value = ''
  newOpen.value = true
}

function closeCreate() {
  if (creating.value) return
  newOpen.value = false
}

async function submitCreate() {
  const name = newName.value.trim()
  if (!name) {
    newError.value = '请输入模板名称'
    return
  }
  if (newCategoryId.value == null) {
    newError.value = '请选择表单分类'
    return
  }
  creating.value = true
  newError.value = ''
  try {
    const created = await dataSource.createTemplate({
      name,
      categoryId: newCategoryId.value
    })
    newOpen.value = false
    ElMessage.success('已创建模板')
    router.push(`/designer/${created.templateId}`)
  } catch (err) {
    const message = errorText(err)
    newError.value = message
    ElMessage.error(message)
  } finally {
    creating.value = false
  }
}

function goDesigner(item: TemplateListItem) {
  router.push(`/designer/${item.templateId}`)
}

async function exportTemplate(item: TemplateListItem) {
  try {
    const record = await dataSource.loadTemplate(item.templateId)
    const blob = new Blob([JSON.stringify(record.templateJson, null, 2)], {
      type: 'application/json'
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${item.name || 'template'}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    ElMessage.success('已导出 JSON')
  } catch (err) {
    ElMessage.error(errorText(err))
  }
}

async function removeTemplate(item: TemplateListItem) {
  if (!window.confirm(`确定删除模板“${item.name}”吗？`)) return
  try {
    await dataSource.deleteTemplate?.(item.templateId)
    await loadAll()
    ElMessage.success('已删除模板')
  } catch (err) {
    ElMessage.error(errorText(err))
  }
}

function resetDemo() {
  if (!window.confirm('确定重置演示数据吗？将清除本地修改并恢复示例模板。')) return
  window.localStorage.removeItem(LOCAL_DATA_STORAGE_KEY)
  window.location.reload()
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidTemplateJson(value: unknown): value is FormTemplate {
  if (!isRecord(value)) return false
  if (!Array.isArray(value.elements) || !value.elements.every((item) => isRecord(item))) {
    return false
  }
  if (!isRecord(value.fields) || !Object.values(value.fields).every((item) => isRecord(item))) {
    return false
  }
  if (value.page !== undefined && !isRecord(value.page)) return false
  return true
}

function extractTemplateJson(parsed: unknown): FormTemplate | null {
  if (!isRecord(parsed)) return null
  if (isRecord(parsed.templateJson)) {
    return isValidTemplateJson(parsed.templateJson) ? parsed.templateJson : null
  }
  return isValidTemplateJson(parsed) ? parsed : null
}

function defaultPage(): TemplatePage {
  return {
    widthMm: 210,
    heightMm: 297,
    paperSize: 'A4',
    orientation: 'portrait',
    margins: { top: 15, right: 15, bottom: 15, left: 15 },
    background: '#ffffff'
  }
}

function triggerImport() {
  importInputRef.value?.click()
}

async function onImportChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    ElMessage.error('JSON 格式无效')
    return
  }
  const templateJson = extractTemplateJson(parsed)
  if (!templateJson) {
    ElMessage.error('JSON 格式无效')
    return
  }
  if (!isRecord(templateJson.page)) templateJson.page = defaultPage()
  const parsedName = isRecord(parsed) && typeof parsed.name === 'string' ? parsed.name : ''
  const name = templateJson.name || parsedName || '导入模板'
  const wanted = Number(templateJson.categoryId)
  const categoryId = categories.value.some((item) => item.categoryId === wanted)
    ? wanted
    : categories.value[0]?.categoryId
  if (categoryId == null) {
    ElMessage.error('暂无可用分类')
    return
  }
  try {
    const created = await dataSource.createTemplate({ name, categoryId })
    await dataSource.saveTemplate({
      templateId: created.templateId,
      categoryId,
      name,
      expectedVersion: created.templateVersion,
      templateJson
    })
    await loadAll()
    ElMessage.success('已导入模板')
    router.push(`/designer/${created.templateId}`)
  } catch (err) {
    ElMessage.error(errorText(err))
  }
}

onMounted(loadAll)
</script>

<template>
  <section class="demo-list-page">
    <div class="demo-list-head">
      <div>
        <h1 class="demo-list-title">模板列表</h1>
        <p class="demo-list-desc">数据保存在浏览器 localStorage 中，可新建、导入、导出或重置演示数据。</p>
      </div>
      <div class="demo-list-actions">
        <button type="button" class="demo-btn primary" data-testid="new-template" @click="openCreate">
          新建模板
        </button>
        <button type="button" class="demo-btn" data-testid="template-import" @click="triggerImport">
          导入 JSON
        </button>
        <input
          ref="importInputRef"
          type="file"
          accept=".json,application/json"
          class="demo-file-input"
          data-testid="template-import-input"
          @change="onImportChange"
        />
        <button type="button" class="demo-btn danger" data-testid="reset-demo" @click="resetDemo">
          重置演示数据
        </button>
      </div>
    </div>

    <div v-if="loadError" class="demo-error">{{ loadError }}</div>
    <div v-else-if="loading && templates.length === 0" class="demo-loading">加载中…</div>
    <div v-else-if="templates.length === 0" class="demo-empty">
      <p>暂无模板，点击“新建模板”开始设计。</p>
    </div>

    <div v-else class="demo-card-grid">
      <article
        v-for="item in templates"
        :key="item.templateId"
        class="demo-card"
        data-testid="template-card"
      >
        <div class="demo-card-head">
          <h2 class="demo-card-title">{{ item.name }}</h2>
          <span class="demo-badge">v{{ item.templateVersion }}</span>
        </div>
        <dl class="demo-card-meta">
          <div>
            <dt>分类</dt>
            <dd>{{ item.categoryName || categoryName(item.categoryId) }}</dd>
          </div>
          <div>
            <dt>更新时间</dt>
            <dd>{{ formatUpdated(item.updatedAt) }}</dd>
          </div>
        </dl>
        <div class="demo-card-actions">
          <button
            type="button"
            class="demo-btn primary sm"
            :data-testid="`template-open-${item.templateId}`"
            @click="goDesigner(item)"
          >
            打开设计器
          </button>
          <button
            type="button"
            class="demo-btn sm"
            :data-testid="`template-export-${item.templateId}`"
            @click="exportTemplate(item)"
          >
            导出 JSON
          </button>
          <button
            type="button"
            class="demo-btn danger sm"
            :data-testid="`template-delete-${item.templateId}`"
            @click="removeTemplate(item)"
          >
            删除
          </button>
        </div>
      </article>
    </div>

    <div v-if="newOpen" class="demo-modal-mask" @click.self="closeCreate">
      <div class="demo-modal" role="dialog" aria-modal="true" aria-label="新建模板">
        <h2 class="demo-modal-title">新建模板</h2>
        <label class="demo-field">
          <span>模板名称</span>
          <input
            v-model="newName"
            type="text"
            class="demo-input"
            placeholder="例如：请假申请单"
            data-testid="new-template-name"
            @keydown.enter="submitCreate"
          />
        </label>
        <label class="demo-field">
          <span>表单分类</span>
          <select v-model.number="newCategoryId" class="demo-input" data-testid="new-template-category">
            <option v-for="cat in categories" :key="cat.categoryId" :value="cat.categoryId">
              {{ cat.name }}
            </option>
          </select>
        </label>
        <p v-if="newError" class="demo-form-error">{{ newError }}</p>
        <div class="demo-modal-actions">
          <button type="button" class="demo-btn" :disabled="creating" @click="closeCreate">取消</button>
          <button
            type="button"
            class="demo-btn primary"
            :disabled="creating"
            data-testid="new-template-submit"
            @click="submitCreate"
          >
            创建并打开
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
