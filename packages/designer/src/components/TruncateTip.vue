<script lang="ts">
import {
  cloneVNode,
  computed,
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type PropType,
  type VNode
} from 'vue'
import { ElTooltip } from 'element-plus'

type TooltipPlacement = 'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end'

/**
 * 仅当触发元素文字被截断（横向省略或纵向裁切）时才显示气泡，气泡内容为触发文字本身。
 * 不改变原有 DOM 结构（直接渲染插槽中的触发元素）。
 */
export default defineComponent({
  name: 'TruncateTip',
  props: {
    content: {
      type: [String, Number] as PropType<string | number | null | undefined>,
      default: ''
    },
    placement: {
      type: String as PropType<TooltipPlacement>,
      default: 'top'
    },
    disabled: {
      type: Boolean,
      default: false
    }
  },
  setup(props, { slots }) {
    const triggerEl = ref<HTMLElement | null>(null)
    const truncated = ref(false)
    let observer: ResizeObserver | null = null

    const text = computed(() => (props.content === null || props.content === undefined ? '' : String(props.content)))
    const tooltipDisabled = computed(() => props.disabled || !text.value || !truncated.value)

    function measure() {
      const el = triggerEl.value
      if (!el) return
      truncated.value = el.scrollWidth - el.clientWidth > 1 || el.scrollHeight - el.clientHeight > 1
    }

    function handleMouseEnter() {
      measure()
    }

    function bindEl(instance: unknown) {
      const target =
        instance && typeof instance === 'object' && '$el' in instance
          ? (instance as { $el?: unknown }).$el
          : instance
      const node = target instanceof HTMLElement ? target : null
      if (node === triggerEl.value) return
      if (observer) {
        observer.disconnect()
        observer = null
      }
      triggerEl.value?.removeEventListener('mouseenter', handleMouseEnter)
      triggerEl.value?.removeEventListener('focus', handleMouseEnter)
      triggerEl.value = node
      if (!node) return
      node.addEventListener('mouseenter', handleMouseEnter)
      node.addEventListener('focus', handleMouseEnter)
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => measure())
        observer.observe(node)
      }
      measure()
    }

    onMounted(() => nextTick(measure))
    watch(text, () => nextTick(measure))
    onBeforeUnmount(() => {
      if (observer) observer.disconnect()
      triggerEl.value?.removeEventListener('mouseenter', handleMouseEnter)
      triggerEl.value?.removeEventListener('focus', handleMouseEnter)
    })

    return () => {
      const nodes = slots.default?.() ?? []
      let trigger: VNode | null = null
      for (const node of nodes) {
        if (!node || typeof node.type === 'symbol') continue
        trigger = node
        break
      }
      if (!trigger) return null
      const merged = cloneVNode(trigger, { ref: bindEl }, true)
      return h(
        ElTooltip,
        {
          content: text.value,
          disabled: tooltipDisabled.value,
          placement: props.placement,
          showAfter: 300,
          hideAfter: 0,
          enterable: false,
          effect: 'dark',
          popperClass: 'pf-tooltip'
        },
        { default: () => merged }
      )
    }
  }
})
</script>
