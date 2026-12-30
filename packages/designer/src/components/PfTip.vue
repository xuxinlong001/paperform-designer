<script lang="ts">
import { cloneVNode, computed, defineComponent, h, type PropType, type VNode } from 'vue'
import { ElTooltip } from 'element-plus'

type TooltipPlacement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end'
  | 'right'
  | 'right-start'
  | 'right-end'

export default defineComponent({
  name: 'PfTip',
  inheritAttrs: false,
  props: {
    content: {
      type: [String, Number] as PropType<string | number | null | undefined>,
      default: ''
    },
    placement: {
      type: String as PropType<TooltipPlacement>,
      default: 'top'
    },
    /** 触发器本身处于 disabled 时，用包裹层承接 hover，避免禁用按钮不触发 mouseenter */
    triggerDisabled: {
      type: Boolean,
      default: false
    },
    /** 触发器为块级/占满整行时，包裹层同步撑满 */
    block: {
      type: Boolean,
      default: false
    },
    disabled: {
      type: Boolean,
      default: false
    },
    showAfter: {
      type: Number,
      default: 300
    },
    hideAfter: {
      type: Number,
      default: 0
    },
    rawContent: {
      type: Boolean,
      default: false
    }
  },
  setup(props, { attrs, slots }) {
    const text = computed(() => {
      const value = props.content
      if (value === null || value === undefined) return ''
      return String(value)
    })

    const isDisabled = computed(() => props.disabled || text.value.length === 0)

    return () => {
      const slotNodes = slots.default?.() ?? []
      let trigger: VNode | null = null
      for (const node of slotNodes) {
        if (!node || typeof node.type === 'symbol') continue
        trigger = node
        break
      }
      if (!trigger) return null

      // 透传父组件落在 PfTip 上的 class/style/data-* 等属性到真正的触发器元素
      const merged = cloneVNode(trigger, attrs as Record<string, unknown>, true)
      const child = props.triggerDisabled
        ? h('span', { class: ['pf-tip-anchor', { 'is-block': props.block }] }, [merged])
        : merged

      return h(
        ElTooltip,
        {
          content: text.value,
          disabled: isDisabled.value,
          placement: props.placement,
          showAfter: props.showAfter,
          hideAfter: props.hideAfter,
          rawContent: props.rawContent,
          enterable: false,
          effect: 'dark',
          popperClass: 'pf-tooltip'
        },
        { default: () => child }
      )
    }
  }
})
</script>
