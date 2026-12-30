<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import type { FieldDef } from '../model/types'
import { codeContent } from '../utils/fieldWidget'

const props = defineProps<{
  kind: 'barcode' | 'qrcode'
  fieldDef: FieldDef
  fieldName: string
  value?: string
  testId?: string
}>()

const svgRef = ref<SVGSVGElement | null>(null)
const qrDataUrl = ref('')
const failed = ref(false)

const content = computed(() => codeContent(props.fieldDef, props.fieldName, props.value))

function renderBarcode(text: string) {
  const svg = svgRef.value
  if (!svg) return
  try {
    JsBarcode(svg, text || '1234567890', {
      format: props.fieldDef.format || 'CODE128',
      width: 2,
      height: 56,
      displayValue: props.fieldDef.showText !== false,
      fontSize: 14,
      margin: 4,
      background: '#ffffff',
      lineColor: '#000000'
    })
    svg.style.width = '100%'
    svg.style.height = '100%'
    failed.value = false
  } catch {
    svg.innerHTML = ''
    failed.value = true
  }
}

async function renderQr(text: string) {
  try {
    qrDataUrl.value = await QRCode.toDataURL(text || props.fieldName || 'PF', {
      errorCorrectionLevel: (props.fieldDef.errorCorrection || 'M') as 'L' | 'M' | 'Q' | 'H',
      margin: 1,
      width: 320,
      color: { dark: '#000000', light: '#ffffff' }
    })
    failed.value = false
  } catch {
    qrDataUrl.value = ''
    failed.value = true
  }
}

async function render() {
  const text = content.value
  if (props.kind === 'barcode') {
    await nextTick()
    renderBarcode(text)
  } else {
    await renderQr(text)
  }
}

onMounted(render)
watch(() => [content.value, props.kind, props.fieldDef.format, props.fieldDef.showText, props.fieldDef.errorCorrection], render)
</script>

<template>
  <div class="code-field" :class="`code-${kind}`" :data-testid="testId">
    <template v-if="kind === 'barcode'">
      <svg v-if="!failed" ref="svgRef" class="code-svg" preserveAspectRatio="xMidYMid meet" aria-hidden="true" />
      <span v-else class="code-fallback">{{ content }}</span>
    </template>
    <template v-else>
      <img v-if="qrDataUrl && !failed" class="code-qr" :src="qrDataUrl" :alt="content" draggable="false" />
      <span v-else class="code-fallback">{{ content }}</span>
    </template>
  </div>
</template>

<style scoped>
.code-field {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.code-svg,
.code-qr {
  display: block;
  max-width: 100%;
  max-height: 100%;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.code-fallback {
  font-size: 9px;
  color: #888;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0 2px;
}
</style>
