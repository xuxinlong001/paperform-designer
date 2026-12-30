<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useDesignerStore } from '../stores/designer'
import type { FieldDef, FieldWidget } from '../model/types'
import { getFieldWidget, isBindableFieldWidget, isPlainControlWidget } from '../utils/fieldWidget'
import {
  CHECK_OPTION_PRESETS,
  CHECK_SYMBOL_PRESETS,
  matchCheckOptionPresetKey,
  matchCheckSymbolPresetKey
} from '../utils/checkPresets'
import PfIcon from './PfIcon.vue'
import PfTip from './PfTip.vue'

const props = defineProps<{
  fieldName: string
}>()

const store = useDesignerStore()

const fieldDef = computed<FieldDef | null>(() => store.fieldsDef[props.fieldName] ?? null)
const widget = computed<FieldWidget>(() => getFieldWidget(fieldDef.value))
const isPlainControl = computed(() => isPlainControlWidget(widget.value))

const showPlaceholder = computed(() =>
  ['text', 'textarea', 'number', 'date', 'select'].includes(widget.value)
)
const showFieldInputSwitches = computed(() =>
  ['text', 'textarea', 'number', 'date', 'select', 'checkGroup', 'check', 'checkbox'].includes(
    widget.value
  )
)
const optionCustom = ref(false)
const symbolCustom = ref(false)
watch(
  () => props.fieldName,
  () => {
    optionCustom.value = false
    symbolCustom.value = false
  }
)
const checkSymbolPresetKey = computed(() => {
  const def = fieldDef.value
  if (!def || symbolCustom.value) return ''
  return matchCheckSymbolPresetKey(def)
})
const checkOptionPresetKey = computed(() => {
  const def = fieldDef.value
  if (!def || optionCustom.value) return ''
  return matchCheckOptionPresetKey(def)
})
/** 常用选项预设已带出标签/编码/数量时，隐藏手工配置项，仅“自定义”可见 */
const showOptionManualFields = computed(() => {
  if (widget.value !== 'select' && widget.value !== 'checkGroup') return true
  return checkOptionPresetKey.value === ''
})
/** 复选框符号预设已带出字符时，隐藏复选框字符手工输入，仅“自定义”可见 */
const showCheckSymbolFields = computed(() => checkSymbolPresetKey.value === '')
/** 选项组使用常用选项预设时已带出复选框符号与字符，整块复选框符号预设隐藏 */
const showCheckSymbolBlock = computed(() => {
  const def = fieldDef.value
  const applies =
    widget.value === 'check' ||
    widget.value === 'checkbox' ||
    def?.controlType === 'checkGroup'
  if (!applies) return false
  if (widget.value === 'checkGroup' && checkOptionPresetKey.value !== '') return false
  return true
})

const barcodeTypeOptions = ['CODE128', 'CODE39', 'EAN13', 'EAN8', 'ITF14', 'UPC']
const qrLevelOptions: { value: 'L' | 'M' | 'Q' | 'H'; label: string }[] = [
  { value: 'L', label: 'L' },
  { value: 'M', label: 'M' },
  { value: 'Q', label: 'Q' },
  { value: 'H', label: 'H' }
]

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function onFieldDefChange(patch: Partial<FieldDef>) {
  if (!fieldDef.value) return
  store.updateFieldDef(props.fieldName, patch)
}

function copyFieldCode() {
  const code = props.fieldName
  if (!code) return
  if (!navigator.clipboard) {
    ElMessage.warning('当前环境不支持剪贴板，请手动选择字段编码')
    return
  }
  navigator.clipboard.writeText(code).then(
    () => ElMessage.success('已复制字段编码'),
    () => ElMessage.warning('复制失败，请手动选择字段编码')
  )
}

function onWidgetChange(event: Event) {
  const def = fieldDef.value
  if (!def) return
  const raw = (event.target as HTMLSelectElement).value
  if (!isBindableFieldWidget(raw)) return
  const nextWidget = raw
  const patch: Partial<FieldDef> = { widget: nextWidget }
  if (nextWidget === 'date' && !def.dateFormat) patch.dateFormat = 'YYYY-MM-DD'
  if (nextWidget === 'textarea' && !def.rows) patch.rows = 3
  if (nextWidget === 'number' && typeof def.numberPrecision !== 'number') patch.numberPrecision = 2
  if ((nextWidget === 'text' || nextWidget === 'textarea' || nextWidget === 'select') && !def.placeholder) {
    patch.placeholder = nextWidget === 'select' ? '请选择' : '请输入'
  }
  onFieldDefChange(patch)
}

function onNumberFieldProp(
  key: 'numberPrecision' | 'numberMin' | 'numberMax' | 'rows' | 'maxLength',
  event: Event
) {
  const raw = (event.target as HTMLInputElement).value.trim()
  const patch: Record<string, unknown> = {}
  if (raw === '') {
    patch[key] = undefined
  } else {
    const num = Number(raw)
    if (!Number.isFinite(num)) return
    patch[key] =
      key === 'numberPrecision'
        ? clamp(Math.round(num), 0, 6)
        : key === 'rows'
          ? clamp(Math.round(num), 1, 12)
          : key === 'maxLength'
            ? clamp(Math.round(num), 0, 500)
            : num
  }
  onFieldDefChange(patch as Partial<FieldDef>)
}

function onBindLabelChange(value: string) {
  onFieldDefChange({ bindLabel: value })
}

function onCodesChange(value: string) {
  const codes = value
    .split('|')
    .map((code) => code.trim())
    .filter((code) => code.length > 0)
  onFieldDefChange({ codes })
}

function onCheckGroupNumberChange(event: Event) {
  const def = fieldDef.value
  if (!def) return
  const raw = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(raw)) return
  const count = clamp(Math.round(raw), 1, 20)
  const labels = (def.bindLabel ?? '').split('|')
  const codes = def.codes?.length ? [...def.codes] : ['1', '0']
  while (labels.length < count) labels.push('')
  while (codes.length < count) codes.push(String(codes.length))
  labels.length = count
  codes.length = count
  onFieldDefChange({
    checkGroupNumber: count,
    bindLabel: labels.join('|'),
    codes
  })
}

function onCheckSymbolPresetChange(event: Event) {
  const key = (event.target as HTMLSelectElement).value
  const preset = CHECK_SYMBOL_PRESETS.find((item) => item.key === key)
  if (!preset) {
    symbolCustom.value = true
    return
  }
  symbolCustom.value = false
  onFieldDefChange({ checkedChar: preset.checkedChar, uncheckedChar: preset.uncheckedChar })
}

function onCheckOptionPresetChange(event: Event) {
  const key = (event.target as HTMLSelectElement).value
  const preset = CHECK_OPTION_PRESETS.find((item) => item.key === key)
  if (!preset) {
    optionCustom.value = true
    return
  }
  optionCustom.value = false
  onFieldDefChange({
    bindLabel: preset.bindLabel,
    codes: [...preset.codes],
    checkGroupNumber: preset.codes.length,
    checkedChar: preset.checkedChar,
    uncheckedChar: preset.uncheckedChar
  })
}

function onImageUpload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/bmp']
  if (!allowedTypes.includes(file.type)) {
    ElMessage.warning('仅支持 PNG/JPEG/GIF/WebP/BMP')
    input.value = ''
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    if (typeof reader.result === 'string') onFieldDefChange({ src: reader.result })
    input.value = ''
  }
  reader.readAsDataURL(file)
}

function clearImageSrc() {
  onFieldDefChange({ src: '' })
}

function onImageSrcInput(event: Event) {
  onFieldDefChange({ src: (event.target as HTMLInputElement).value })
}

function onImageFitChange(event: Event) {
  onFieldDefChange({ fit: (event.target as HTMLSelectElement).value })
}

function onBarcodeContentInput(event: Event) {
  onFieldDefChange({ content: (event.target as HTMLInputElement).value })
}

function onBarcodeTypeChange(event: Event) {
  onFieldDefChange({ format: (event.target as HTMLSelectElement).value })
}

function onQrLevelChange(event: Event) {
  onFieldDefChange({ errorCorrection: (event.target as HTMLSelectElement).value })
}
</script>

<template>
  <template v-if="fieldDef">
    <section v-if="!isPlainControl" class="prop-section">
      <div class="prop-section-title"><span class="prop-section-icon" aria-hidden="true"><PfIcon name="fields" :size="13" /></span><span>字段</span></div>
      <div class="pd-field">
        <span class="pd-label">字段编码</span>
        <div class="field-code-row">
          <span class="mono field-code-value" data-testid="selected-field-code">{{ fieldName }}</span>
          <PfTip content="复制字段编码">
            <button type="button" class="icon-btn small" aria-label="复制字段编码" data-testid="copy-field-code" @click="copyFieldCode">
              <PfIcon name="copy" :size="13" />
            </button>
          </PfTip>
        </div>
      </div>
      <div class="pd-field">
        <label class="pd-label" :for="`prop-field-describe-${fieldName}`">名称</label>
        <input :id="`prop-field-describe-${fieldName}`" class="pd-input" type="text" data-testid="prop-field-describe" :value="fieldDef.describe || ''" @input="onFieldDefChange({ describe: ($event.target as HTMLInputElement).value })" />
      </div>
      <div v-if="showFieldInputSwitches" class="prop-switch-grid">
        <label class="prop-switch-row">
          <span>可编辑</span>
          <PfTip :content="fieldDef.editable !== false ? '已开启' : '已关闭'"><input type="checkbox" class="pd-switch" aria-label="可编辑" data-testid="prop-field-editable" :checked="fieldDef.editable !== false" @change="onFieldDefChange({ editable: ($event.target as HTMLInputElement).checked })" /></PfTip>
        </label>
        <label class="prop-switch-row">
          <span>必填</span>
          <PfTip :content="fieldDef.required === true ? '已开启' : '已关闭'"><input type="checkbox" class="pd-switch" aria-label="必填" data-testid="prop-field-required" :checked="fieldDef.required === true" @change="onFieldDefChange({ required: ($event.target as HTMLInputElement).checked })" /></PfTip>
        </label>
      </div>
      <div v-if="showPlaceholder" class="pd-field">
        <label class="pd-label" :for="`prop-field-placeholder-${fieldName}`">占位提示</label>
        <input :id="`prop-field-placeholder-${fieldName}`" class="pd-input" type="text" data-testid="prop-field-placeholder" :value="fieldDef.placeholder || ''" @input="onFieldDefChange({ placeholder: ($event.target as HTMLInputElement).value })" />
      </div>
    </section>

    <section v-if="!isPlainControl || widget !== 'table'" class="prop-section">
      <div class="prop-section-title"><span class="prop-section-icon" aria-hidden="true"><PfIcon name="controls" :size="13" /></span><span>控件</span></div>
      <div class="pd-field">
        <label class="pd-label" :for="`prop-control-type-${fieldName}`">控件类型</label>
        <select :id="`prop-control-type-${fieldName}`" class="pd-select" aria-label="控件类型" data-testid="prop-control-type" :value="widget" @change="onWidgetChange">
          <option value="text">单行文本</option>
          <option value="textarea">多行文本</option>
          <option value="number">数值</option>
          <option value="date">日期</option>
          <option value="select">下拉选择</option>
          <option value="checkGroup">选项组</option>
          <option value="checkbox">复选框</option>
          <option v-if="widget === 'check'" value="check">复选框（check 布尔）</option>
        </select>
      </div>
      <div v-if="isPlainControl" class="pd-field">
        <label class="pd-label" :for="`prop-control-name-${fieldName}`">名称</label>
        <input :id="`prop-control-name-${fieldName}`" class="pd-input" type="text" data-testid="prop-control-name" :value="fieldDef.describe || ''" @input="onFieldDefChange({ describe: ($event.target as HTMLInputElement).value })" />
      </div>
      <div v-if="widget === 'textarea'" class="pd-field">
        <span class="pd-label">行数</span>
        <input class="pd-input" type="number" min="1" max="12" step="1" data-testid="prop-field-rows" :value="fieldDef.rows ?? 3" @change="onNumberFieldProp('rows', $event)" />
      </div>
      <div v-if="widget === 'text' || widget === 'textarea'" class="pd-field">
        <span class="pd-label">最大长度</span>
        <input class="pd-input" type="number" min="0" max="500" step="1" placeholder="不限" data-testid="prop-field-max-length" :value="fieldDef.maxLength ?? ''" @change="onNumberFieldProp('maxLength', $event)" />
      </div>
      <template v-if="widget === 'number'">
        <div class="check-group-2col">
          <div class="pd-field">
            <span class="pd-label">小数位</span>
            <input class="pd-input" type="number" min="0" max="6" step="1" data-testid="prop-field-number-precision" :value="fieldDef.numberPrecision ?? 2" @change="onNumberFieldProp('numberPrecision', $event)" />
          </div>
          <div class="pd-field">
            <span class="pd-label">最小值</span>
            <input class="pd-input" type="number" step="any" placeholder="不限" data-testid="prop-field-number-min" :value="fieldDef.numberMin ?? ''" @change="onNumberFieldProp('numberMin', $event)" />
          </div>
        </div>
        <div class="pd-field">
          <span class="pd-label">最大值</span>
          <input class="pd-input" type="number" step="any" placeholder="不限" data-testid="prop-field-number-max" :value="fieldDef.numberMax ?? ''" @change="onNumberFieldProp('numberMax', $event)" />
        </div>
      </template>
      <div v-if="widget === 'date'" class="pd-field">
        <span class="pd-label">日期格式</span>
        <select class="pd-select" aria-label="日期格式" data-testid="prop-field-date-format" :value="fieldDef.dateFormat || 'YYYY-MM-DD'" @change="onFieldDefChange({ dateFormat: ($event.target as HTMLSelectElement).value })">
          <option value="YYYY-MM-DD">YYYY-MM-DD</option>
          <option value="YYYY/MM/DD">YYYY/MM/DD</option>
          <option value="YYYY年MM月DD日">YYYY年MM月DD日</option>
          <option value="MM/DD/YYYY">MM/DD/YYYY</option>
          <option value="DD/MM/YYYY">DD/MM/YYYY</option>
        </select>
      </div>
      <template v-if="widget === 'select' || widget === 'checkGroup'">
        <div class="pd-field">
          <span class="pd-label">常用选项预设</span>
          <select class="pd-select" aria-label="常用选项预设" data-testid="prop-check-option-preset" :value="checkOptionPresetKey" @change="onCheckOptionPresetChange">
            <option value="">自定义</option>
            <option v-for="preset in CHECK_OPTION_PRESETS" :key="preset.key" :value="preset.key">{{ preset.label }}</option>
          </select>
        </div>
        <div v-if="showOptionManualFields" class="pd-field">
          <span class="pd-label">选项标签</span>
          <input class="pd-input" type="text" placeholder="是|否" data-testid="prop-field-bind-label" :value="fieldDef.bindLabel || ''" @input="onBindLabelChange(($event.target as HTMLInputElement).value)" />
        </div>
        <div v-if="showOptionManualFields" class="pd-field">
          <span class="pd-label">选项编码</span>
          <input class="pd-input" type="text" placeholder="1|0" data-testid="prop-field-codes" :value="(fieldDef.codes || []).join('|')" @input="onCodesChange(($event.target as HTMLInputElement).value)" />
        </div>
        <div v-if="showOptionManualFields" class="pd-field">
          <span class="pd-label">选项数</span>
          <input class="pd-input" type="number" min="1" max="20" step="1" data-testid="prop-field-group-number" :value="fieldDef.checkGroupNumber ?? (fieldDef.codes || []).length ?? 2" @change="onCheckGroupNumberChange" />
        </div>
        <label v-if="widget === 'checkGroup'" class="prop-switch-row">
          <span>多选</span>
          <input type="checkbox" class="pd-switch" aria-label="多选" data-testid="prop-field-check-multiple" :checked="fieldDef.checkMultiple === true" @change="onFieldDefChange({ checkMultiple: ($event.target as HTMLInputElement).checked })" />
        </label>
      </template>
      <template v-if="showCheckSymbolBlock">
        <div class="pd-field">
          <span class="pd-label">复选框符号预设</span>
          <select class="pd-select" aria-label="复选框符号预设" data-testid="prop-check-symbol-preset" :value="checkSymbolPresetKey" @change="onCheckSymbolPresetChange">
            <option value="">自定义</option>
            <option v-for="preset in CHECK_SYMBOL_PRESETS" :key="preset.key" :value="preset.key">{{ preset.label }}</option>
          </select>
        </div>
        <div v-if="showCheckSymbolFields" class="pd-field">
          <span class="pd-label">复选框字符</span>
          <div class="char-inputs">
            <input class="pd-input" type="text" aria-label="复选框选中字符" data-testid="prop-checked-char" :value="fieldDef.checkedChar || '☑'" @input="onFieldDefChange({ checkedChar: ($event.target as HTMLInputElement).value })" />
            <input class="pd-input" type="text" aria-label="复选框未选中字符" data-testid="prop-unchecked-char" :value="fieldDef.uncheckedChar || '☐'" @input="onFieldDefChange({ uncheckedChar: ($event.target as HTMLInputElement).value })" />
          </div>
        </div>
      </template>
      <template v-if="widget === 'image'">
        <div class="pd-field">
          <span class="pd-label">图片</span>
          <div class="image-prop-row">
            <img v-if="fieldDef.src" class="image-thumb" :src="fieldDef.src" alt="" />
            <PfTip content="上传图片">
              <label class="pd-button upload-btn">
                <input type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/bmp" hidden data-testid="prop-image-upload" @change="onImageUpload" />
                {{ fieldDef.src ? '替换' : '上传' }}
              </label>
            </PfTip>
            <PfTip v-if="fieldDef.src" content="清除图片"><button type="button" class="icon-btn small" aria-label="清除图片" @click="clearImageSrc"><PfIcon name="close" :size="13" /></button></PfTip>
          </div>
        </div>
        <div class="pd-field">
          <span class="pd-label">路径 / Base64</span>
          <input class="pd-input" type="text" placeholder="图片路径或 data:image/..." data-testid="prop-image-src" :value="fieldDef.src || ''" @input="onImageSrcInput" />
        </div>
        <div class="pd-field">
          <span class="pd-label">填充方式</span>
          <select class="pd-select" aria-label="填充方式" data-testid="prop-image-fit" :value="fieldDef.fit || 'contain'" @change="onImageFitChange">
            <option value="contain">适应</option>
            <option value="cover">填充</option>
            <option value="fill">拉伸</option>
          </select>
        </div>
      </template>
      <template v-if="widget === 'barcode'">
        <div class="pd-field">
          <label class="pd-label" :for="`prop-barcode-content-${fieldName}`">内容</label>
          <input :id="`prop-barcode-content-${fieldName}`" class="pd-input" type="text" data-testid="prop-barcode-content" :value="fieldDef.content ?? ''" @input="onBarcodeContentInput" />
        </div>
        <div class="pd-field">
          <span class="pd-label">码制</span>
          <select class="pd-select" aria-label="条码类型" data-testid="prop-barcode-type" :value="fieldDef.format || 'CODE128'" @change="onBarcodeTypeChange">
            <option v-for="type in barcodeTypeOptions" :key="type" :value="type">{{ type }}</option>
          </select>
        </div>
        <label class="prop-switch-row">
          <span>显示内容</span>
          <input type="checkbox" class="pd-switch" aria-label="显示内容" data-testid="prop-barcode-text" :checked="fieldDef.showText !== false" @change="onFieldDefChange({ showText: ($event.target as HTMLInputElement).checked })" />
        </label>
      </template>
      <template v-if="widget === 'qrcode'">
        <div class="pd-field">
          <label class="pd-label" :for="`prop-qrcode-content-${fieldName}`">内容</label>
          <input :id="`prop-qrcode-content-${fieldName}`" class="pd-input" type="text" data-testid="prop-qrcode-content" :value="fieldDef.content ?? ''" @input="onBarcodeContentInput" />
        </div>
        <div class="pd-field">
          <span class="pd-label">容错等级</span>
          <select class="pd-select" aria-label="二维码容错" data-testid="prop-qrcode-level" :value="fieldDef.errorCorrection || 'M'" @change="onQrLevelChange">
            <option v-for="opt in qrLevelOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>
        </div>
      </template>
    </section>
  </template>
</template>

<style scoped>
.prop-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 9px 10px 11px;
  margin-bottom: 8px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: var(--pd-surface, #ffffff);
  box-sizing: border-box;
}

.prop-section:last-of-type {
  margin-bottom: 0;
}

.prop-section-title {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 22px;
  margin-bottom: 0;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--pf-text-secondary);
}

.prop-section-icon {
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: var(--pd-accent-soft, rgba(22, 93, 255, 0.09));
  color: var(--pd-accent, #165dff);
  box-shadow: inset 0 0 0 1px rgba(22, 93, 255, 0.12);
}

.pd-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pd-label {
  font-size: 11px;
  line-height: 1.4;
  color: var(--pf-text-muted);
}

.pd-input,
.pd-select {
  height: 30px;
  min-height: 30px;
  padding: 4px 8px;
  border-radius: 7px;
  font-size: 12px;
  box-sizing: border-box;
}

.mono {
  font-family: Consolas, monospace;
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.field-code-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.field-code-value {
  flex: 1;
  min-width: 0;
  height: 30px;
  display: flex;
  align-items: center;
  padding: 0 8px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: #f7f9fc;
}

.prop-switch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
}

.prop-switch-row {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  width: fit-content;
  max-width: 100%;
  min-height: 24px;
  font-size: 12px;
  color: var(--pf-text-secondary);
  cursor: pointer;
  padding: 2px 0;
  user-select: none;
}

.prop-switch-row input.pd-switch {
  flex: 0 0 auto;
  margin-left: 0;
}

.check-group-2col .pd-input,
.char-inputs .pd-input {
  height: 30px;
  min-height: 30px;
  padding: 4px 8px;
  font-size: 12px;
}

.char-inputs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.image-prop-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.image-thumb {
  width: 44px;
  height: 44px;
  object-fit: contain;
  border: 1px solid var(--pd-border-soft, #ebeef5);
  border-radius: 4px;
  background: #fafafa;
}

.upload-btn {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 0 10px;
  border-radius: 7px;
  cursor: pointer;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: var(--pd-surface, #fff);
  color: var(--pf-text-secondary);
  cursor: pointer;
}

.icon-btn.small {
  width: 30px;
  height: 30px;
  min-width: 30px;
  padding: 0;
}

.icon-btn:hover:not(:disabled) {
  border-color: rgba(22, 93, 255, 0.45);
  background: var(--pd-hover-tint, #ecf5ff);
  color: var(--pd-accent, #165dff);
}

</style>
