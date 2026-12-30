<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    name: string
    size?: number | string
    strokeWidth?: number
  }>(),
  { size: 16, strokeWidth: 1.4 }
)

const ICONS: Record<string, string> = {
  text: '<path d="M3 4h10M8 4v8"/><path d="M6 12h4"/>',
  textarea:
    '<rect x="2.5" y="3" width="11" height="10" rx="1.2"/><path d="M5 6h6M5 8.2h6M5 10.4h3.5"/>',
  number: '<path d="M5.5 3L4 13M11 3l-1.5 10M2.5 6.2h11M2 9.8h11"/>',
  date:
    '<rect x="2.5" y="3.5" width="11" height="10" rx="1.2"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3"/>',
  select:
    '<rect x="2.5" y="4" width="11" height="8" rx="1.2"/><path d="M9.7 7.3l1.3 1.4 1.3-1.4"/>',
  checkGroupSingle:
    '<circle cx="8" cy="8" r="5.4"/><circle cx="8" cy="8" r="2" fill="currentColor" stroke="none"/>',
  checkGroupMultiple:
    '<rect x="2.5" y="2.5" width="4.4" height="4.4" rx="0.8"/><rect x="9.1" y="9.1" width="4.4" height="4.4" rx="0.8"/><path d="M9.4 4.7h3.8M4.7 9.4v3.8"/><path d="M4.7 9.4h3"/>',
  checkbox:
    '<rect x="3" y="3" width="10" height="10" rx="1.5"/><path d="M5.2 8.2l1.9 1.9 3.8-4"/>',
  table:
    '<rect x="2.5" y="3" width="11" height="10" rx="1.2"/><path d="M2.5 6.4h11M2.5 9.8h11M6.2 3v10M9.8 3v10"/>',
  image:
    '<rect x="2.5" y="3.5" width="11" height="9" rx="1.2"/><circle cx="5.7" cy="6.3" r="1"/><path d="M3.2 11.4l3-3 2.4 2.4 2-2 2.2 2.2"/>',
  barcode:
    '<path d="M2.5 3.5v9M4.6 3.5v9M6.1 3.5v9M8 3.5v9M9.4 3.5v9M11.4 3.5v9M13.5 3.5v9" stroke-width="1.1"/>',
  qrcode:
    '<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="0.6"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="0.6"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="0.6"/><path d="M9 9.2h1.7v1.7H9zM11.8 9.2h1.7M13.5 11v2.5M9 12.4v1.2M11.2 13.5h2.3"/>',
  staticText:
    '<path d="M3 4.4V3h10v1.4M8 3v10M6 13h4"/><path d="M4.5 10.5h4" stroke-width="1.1"/>',
  title: '<path d="M3 3.5v9M13 3.5v9M3 8h10"/>',
  sectionTitle:
    '<path d="M2.5 3.5h11M2.5 7h7.5M2.5 10.5h9.5M2.5 13.5h5"/>',
  divider: '<path d="M2 8h12" stroke-width="1.8"/>',
  module:
    '<rect x="2" y="3" width="12" height="10" rx="1.3"/><path d="M2 6.2h12M5.5 8.4v2.6M7.8 8.4h3.4M7.8 10.8h2.2"/>',
  layers:
    '<path d="M8 2.2l5.4 2.8L8 7.8 2.6 5z"/><path d="M2.6 8L8 10.8 13.4 8M2.6 10.8L8 13.6l5.4-2.8"/>',
  controls:
    '<rect x="2.5" y="2.5" width="4.6" height="4.6" rx="1"/><rect x="8.9" y="2.5" width="4.6" height="4.6" rx="1"/><rect x="2.5" y="8.9" width="4.6" height="4.6" rx="1"/><path d="M10.3 9.4v3.6M8.5 11.2h3.6"/>',
  fields:
    '<path d="M3 4.5h10M3 8h10M3 11.5h6"/><circle cx="12" cy="11.5" r="1.5"/>',
  props:
    '<path d="M3 4h10M3 8h10M3 12h10"/><circle cx="6" cy="4" r="1.6" fill="var(--pd-surface,#fff)"/><circle cx="10" cy="8" r="1.6" fill="var(--pd-surface,#fff)"/><circle cx="5" cy="12" r="1.6" fill="var(--pd-surface,#fff)"/>',
  style:
    '<path d="M8 2.5a5.5 5.5 0 100 11c1 0 1.5-.6 1.5-1.3 0-.7-.5-1.1-.5-1.7 0-.7.5-1.2 1.3-1.2h1.2c1 0 1.5-.6 1.5-1.6C13.2 5 10.9 2.5 8 2.5z"/><circle cx="5" cy="7" r=".8" fill="currentColor" stroke="none"/><circle cx="8" cy="5" r=".8" fill="currentColor" stroke="none"/><circle cx="10.8" cy="6.5" r=".8" fill="currentColor" stroke="none"/>',
  rules:
    '<path d="M9.2 1.8L3.6 8.8h3.7l-.8 5.4 5.9-7.4H8.5l.7-5z" fill="none" stroke="currentColor" stroke-linejoin="round"/>',
  more:
    '<circle cx="3.3" cy="8" r="1.2" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none"/><circle cx="12.7" cy="8" r="1.2" fill="currentColor" stroke="none"/>',
  save:
    '<path d="M3 2.5h8l2 2v9H3v-11z"/><path d="M5 2.5V6h5V2.5M5 13.5V9.5h6v4"/>',
  reload:
    '<path d="M13 8a5 5 0 1 1-1.5-3.5M13 2.5v3h-3"/>',
  regenerate:
    '<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M5 6h6M5 8.5h6M5 11h3.5"/>',
  preview:
    '<path d="M1.8 8s2.2-4 6.2-4 6.2 4 6.2 4-2.2 4-6.2 4S1.8 8 1.8 8z"/><circle cx="8" cy="8" r="1.7"/>',
  code: '<path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5M9.2 3.2L6.8 12.8"/>',
  print:
    '<path d="M4.5 6V2.5h7V6M4.5 11.5H2.8V6h10.4v5.5h-1.7M4.5 9.5h7v4h-5.3"/>',
  write:
    '<path d="M3 13l1-3.2L11.8 2l2.2 2.2L6.2 12 3 13z"/>',
  edit:
    '<path d="M3.2 12.8l.9-2.8 7.2-7.2 1.9 1.9-7.2 7.2-2.8.9zM9.6 3.6l1.9 1.9"/>',
  trash:
    '<path d="M3 4.5h10M6 4.5V3h4v1.5M5 4.5l.6 8h4.8l.6-8M6.8 7v3.5M9.2 7v3.5"/>',
  lock:
    '<rect x="3.5" y="7" width="9" height="6.2" rx="1.1"/><path d="M5.4 7V5.2a2.6 2.6 0 015.2 0V7"/>',
  unlock:
    '<rect x="3.5" y="7" width="9" height="6.2" rx="1.1"/><path d="M5.4 7V5.2a2.6 2.6 0 014.9-1.2"/>',
  link:
    '<path d="M6.6 9.4l2.8-2.8M5.3 10.7a2.4 2.4 0 01-3.4-3.4l1.6-1.6a2.4 2.4 0 013.4 0M10.7 5.3a2.4 2.4 0 013.4 3.4l-1.6 1.6a2.4 2.4 0 01-3.4 0"/>',
  unlink:
    '<path d="M6.6 9.4l1-1M5.3 10.7a2.4 2.4 0 01-3.4-3.4l1.2-1.2M10.7 5.3a2.4 2.4 0 013.4 3.4l-1.2 1.2M3 3l10 10"/>',
  check: '<path d="M3.2 8.3l3 3 6.6-7"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  minus: '<path d="M3 8h10"/>',
  rowAdd:
    '<rect x="2" y="3" width="12" height="10" rx="1.2"/><path d="M2 5.4h12M2 10.6h12"/><path d="M8 6.7v3M6.5 8.2h3"/>',
  rowDel:
    '<rect x="2" y="3" width="12" height="10" rx="1.2"/><path d="M2 5.4h12M2 10.6h12"/><path d="M6.9 7.1l2.2 2.2M9.1 7.1l-2.2 2.2"/>',
  colAdd:
    '<rect x="2" y="3" width="12" height="10" rx="1.2"/><path d="M5.4 3v10M10.6 3v10"/><path d="M8 6.7v3M6.5 8.2h3"/>',
  colDel:
    '<rect x="2" y="3" width="12" height="10" rx="1.2"/><path d="M5.4 3v10M10.6 3v10"/><path d="M6.9 7.1l2.2 2.2M9.1 7.1l-2.2 2.2"/>',
  close: '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>',
  chevronRight: '<path d="M6 3l5 5-5 5"/>',
  chevronsLeft: '<path d="M7.5 3L2.5 8l5 5M13.5 3L8.5 8l5 5"/>',
  chevronsRight: '<path d="M8.5 3l5 5-5 5M2.5 3l5 5-5 5"/>',
  chevronDown: '<path d="M3 6l5 5 5-5"/>',
  mergeRight:
    '<rect x="2" y="3.5" width="12" height="9" rx="1.2"/><path d="M8 3.5v9M5.3 8h5.4M8.8 6l1.9 2-1.9 2" transform="translate(-1 0)"/>',
  mergeDown:
    '<rect x="3.5" y="2" width="9" height="12" rx="1.2"/><path d="M3.5 8h9M8 5.3v5.4M6 8.8l2 1.9 2-1.9" transform="translate(0 -1)"/>',
  split:
    '<rect x="2" y="3.5" width="12" height="9" rx="1.2"/><path d="M8 3.5v9M6.3 8H2.8M11.7 8h1.5"/>',
  copy:
    '<rect x="5" y="5" width="8" height="8" rx="1.2"/><path d="M3 10.5V2.5h8"/>',
  cut:
    '<circle cx="4.2" cy="11.5" r="1.7"/><circle cx="11.8" cy="11.5" r="1.7"/><path d="M5.4 10.2L11 2.5M10.6 10.2L5 2.5"/>',
  paste:
    '<rect x="3" y="3.5" width="10" height="10" rx="1.2"/><path d="M5.5 3.5V2.2h5v1.3M5.5 7h5M5.5 9.5h4"/>',
  eye:
    '<path d="M1.8 8s2.2-4 6.2-4 6.2 4 6.2 4-2.2 4-6.2 4S1.8 8 1.8 8z"/><circle cx="8" cy="8" r="1.5"/>',
  fit: '<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>',
  grid: '<path d="M2 6h12M2 10h12M6 2v12M10 2v12"/>',
  snap: '<path d="M3 3h4v4H3zM9 9h4v4H9zM7 7l2 2"/>',
  bold: '<path d="M4.5 3h4a2.3 2.3 0 010 4.6h-4zM4.5 7.6h4.6a2.5 2.5 0 010 5H4.5z"/>',
  italic: '<path d="M6.5 3h5M4.5 13h5M9.5 3l-3 10"/>',
  underline: '<path d="M4.5 2.5v5a3.5 3.5 0 007 0v-5M3.5 13.5h9"/>',
  alignLeft: '<path d="M2 3h12M2 6.5h8M2 10h12M2 13.5h8"/>',
  alignCenter: '<path d="M2 3h12M4 6.5h8M2 10h12M4 13.5h8"/>',
  alignRight: '<path d="M2 3h12M6 6.5h8M2 10h12M6 13.5h8"/>',
  color:
    '<path d="M8 2.2s3.7 4 3.7 6.7A3.7 3.7 0 018 12.6a3.7 3.7 0 01-3.7-3.7C4.3 6.2 8 2.2 8 2.2z"/><path d="M3 14h10"/>',
  borderNone:
    '<rect x="2.5" y="2.5" width="11" height="11" stroke-dasharray="2 1.8"/><path d="M3.5 12.5l9-9"/>',
  borderAll:
    '<rect x="2.5" y="2.5" width="11" height="11"/><path d="M7.2 2.5v11M2.5 7.2h11" stroke-width="1.2"/>',
  borderOuter: '<rect x="2.5" y="2.5" width="11" height="11"/>',
  borderInner:
    '<rect x="2.5" y="2.5" width="11" height="11" stroke-dasharray="2 1.6"/><path d="M8 5.8v4.4M5.8 8h4.4"/>',
  borderTop:
    '<rect x="2.5" y="2.5" width="11" height="11" stroke-dasharray="2 1.8"/><path d="M2 3h12" stroke-width="1.8"/>',
  borderBottom:
    '<rect x="2.5" y="2.5" width="11" height="11" stroke-dasharray="2 1.8"/><path d="M2 13h12" stroke-width="1.8"/>',
  borderLeft:
    '<rect x="2.5" y="2.5" width="11" height="11" stroke-dasharray="2 1.8"/><path d="M3 2v12" stroke-width="1.8"/>',
  borderRight:
    '<rect x="2.5" y="2.5" width="11" height="11" stroke-dasharray="2 1.8"/><path d="M13 2v12" stroke-width="1.8"/>',
  paintBucket:
    '<path d="M5.4 2.8l6.8 6.8-3.7 3.7a1.5 1.5 0 01-2.1 0L2.6 9.5a1.5 1.5 0 010-2.1z"/><path d="M4.4 4.8l1.7-1.7 1.5 1.5M12.4 10.4c0 .9.7 1.7 1.4 1.7s1.4-.8 1.4-1.7c0-1-1.4-2.4-1.4-2.4s-1.4 1.4-1.4 2.4z"/>',
  search:
    '<circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2l3.3 3.3"/>',
  zoomIn: '<circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2l3.3 3.3M5 7h4M7 5v4"/>',
  zoomOut: '<circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2l3.3 3.3M5 7h4"/>',
  reset: '<path d="M3 8a5 5 0 105-5H5.2M5 1.2L2.6 3.2 5 5.2"/>',
  undo: '<path d="M5.5 4L2.5 7l3 3M2.5 7h7a3.5 3.5 0 010 7H6"/>',
  redo: '<path d="M10.5 4l3 3-3 3M13.5 7h-7a3.5 3.5 0 000 7H10"/>',
  info: '<circle cx="8" cy="8" r="5.8"/><path d="M8 7.2v3.6M8 5.1v.2"/>',
  alert: '<path d="M8 2.2l5.8 10.3H2.2L8 2.2z"/><path d="M8 6.2v3M8 11v.2"/>',
  checkCircle: '<circle cx="8" cy="8" r="5.8"/><path d="M5.4 8.1l1.9 1.9 3.4-3.7"/>',
  xCircle: '<circle cx="8" cy="8" r="5.8"/><path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4"/>',
  clock: '<circle cx="8" cy="8" r="5.8"/><path d="M8 4.4V8l2.4 1.6"/>',
  filter: '<path d="M2.5 3.5h11l-4.2 5v4.2l-2.6-.9V8.5L2.5 3.5z"/>',
  sort: '<path d="M5 3v10M5 3L2.8 5.2M5 3l2.2 2.2M11 13V3M11 13l2.2-2.2M11 13l-2.2-2.2"/>',
  arrowUp: '<path d="M8 12.5v-9M4.5 7L8 3.5 11.5 7"/>',
  arrowDown: '<path d="M8 3.5v9M4.5 9L8 12.5 11.5 9"/>',
  arrowLeft: '<path d="M12.5 8h-9M7 4.5L3.5 8 7 11.5"/>',
  arrowRight: '<path d="M3.5 8h9M9 4.5L12.5 8 9 11.5"/>',
  folder:
    '<path d="M2.2 4.2a1 1 0 011-1h3l1.4 1.6h5.2a1 1 0 011 1v6a1 1 0 01-1 1h-9.6a1 1 0 01-1-1V4.2z"/>',
  folderOpen:
    '<path d="M2.2 4.2a1 1 0 011-1h3l1.4 1.6h4.2a1 1 0 011 1v1H4.4L2.2 12V4.2z"/><path d="M4.4 7.8h9.4l-1.3 4.8a1 1 0 01-1 .7H3.2l1.2-5.5z"/>',
  tree: '<path d="M3 3v10M3 6.5h4M3 11h4M9.5 4.5h3.5v3H9.5zM9.5 9.5h3.5v3H9.5z"/><path d="M7 6.5V11"/>',
  move: '<path d="M8 2v12M2 8h12M8 2L6 4M8 2l2 2M8 14l-2-2M8 14l2-2M2 8l2-2M2 8l2 2M14 8l-2-2M14 8l-2 2"/>',
  moreVertical:
    '<circle cx="8" cy="3.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="8" cy="12.5" r="1.1" fill="currentColor" stroke="none"/>',
  chevronUp: '<path d="M3 10l5-5 5 5"/>',
  expand: '<path d="M6 2.5H2.5V6M10 2.5h3.5V6M6 13.5H2.5V10M10 13.5h3.5V10"/>',
  collapse: '<path d="M2.5 6H6V2.5M13.5 6H10V2.5M2.5 10H6v3.5M13.5 10H10v3.5"/>',
  power: '<path d="M8 2.2v5.6M4.6 4.4a5 5 0 106.8 0"/>',
  sign: '<path d="M2.5 12.5h11M4 9.8c1.4-.2 2.2-5.8 3.4-5.8 1 0 .4 4.6 1.7 4.6 1.1 0 1.4-2.4 2.5-2.4.9 0 .9 1.6 2 1.6"/>',
  undoSign: '<path d="M2.5 12.5h11M4 9.8c1.4-.2 2.2-5.8 3.4-5.8 1 0 .4 4.6 1.7 4.6 1.1 0 1.4-2.4 2.5-2.4.9 0 .9 1.6 2 1.6M2.5 3l11 0" stroke-dasharray="1 2"/>',
  hospital: '<path d="M3 13.5V4.2L8 2l5 2.2v9.3M2 13.5h12M6.5 6h3M8 4.5v3M5.5 13.5v-2.6h5v2.6"/>',
  stethoscope: '<path d="M4 2.5v4a3 3 0 006 0v-4M4 2.5h1.3M9.7 2.5H11M7 9.5v1.3a3 3 0 006 0V8.6"/><circle cx="13" cy="7.4" r="1.2"/>',
  scan: '<path d="M2.5 5.5V3h2.5M10.5 3H13v2.5M13 10.5V13h-2.5M6 13H2.5v-2.5"/><circle cx="8" cy="8" r="2.2"/>',
  fileText:
    '<path d="M4 2.2h5l3 3v8.6H4V2.2z"/><path d="M9 2.2V5.2h3M6 8h4M6 10.4h4"/>',
  activity: '<path d="M2 8.2h2.6L6.2 3l3.2 10 1.6-4.8H14"/>',
  stack: '<path d="M8 2.2l5.5 2.8L8 7.8 2.5 5 8 2.2z"/><path d="M2.5 8L8 10.8 13.5 8M2.5 11L8 13.8l5.5-2.8"/>',
  database: '<ellipse cx="8" cy="4" rx="5" ry="2.1"/><path d="M3 4v4c0 1.2 2.2 2.1 5 2.1s5-.9 5-2.1V4M3 8v4c0 1.2 2.2 2.1 5 2.1s5-.9 5-2.1V8"/>',
  dashboard: '<rect x="2.5" y="2.5" width="4.6" height="4.6" rx="1"/><rect x="8.9" y="2.5" width="4.6" height="4.6" rx="1"/><rect x="2.5" y="8.9" width="4.6" height="4.6" rx="1"/><rect x="8.9" y="8.9" width="4.6" height="4.6" rx="1"/>',
  paragraph: '<path d="M6.4 10.5V2.8H9a2.6 2.6 0 010 5.2H6.4M9 8v5.6M11 2.8v10.8"/>',
  external: '<path d="M9 2.5h4.5V7M13.5 2.5L7.5 8.5M12 9.5v3a1 1 0 01-1 1H3.5a1 1 0 01-1-1V5a1 1 0 011-1h3"/>',
  open: '<path d="M2.5 4.5h11v8h-11zM2.5 7h11"/>',
  dots: '<circle cx="4" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/>',
  branch: '<circle cx="4" cy="3.5" r="1.4"/><circle cx="4" cy="12.5" r="1.4"/><circle cx="12" cy="6" r="1.4"/><path d="M4 5v6M4 9c0-2 2-3 4-3h2.6"/>',
  eyeOff: '<path d="M2.5 2.5l11 11M6.2 4.3A5.7 5.7 0 018 4c4 0 6.2 4 6.2 4a10 10 0 01-2 2.4M9.8 11.7A5.7 5.7 0 018 12c-4 0-6.2-4-6.2-4a10 10 0 012-2.4"/><path d="M6.6 6.6a2 2 0 002.8 2.8"/>',
  list: '<path d="M5.2 4h8.3M5.2 8h8.3M5.2 12h8.3"/><circle cx="2.8" cy="4" r=".8" fill="currentColor" stroke="none"/><circle cx="2.8" cy="8" r=".8" fill="currentColor" stroke="none"/><circle cx="2.8" cy="12" r=".8" fill="currentColor" stroke="none"/>',
  tag: '<path d="M2.5 2.5h5l6 6-5 5-6-6v-5z"/><circle cx="5" cy="5" r="1"/>',
  building: '<path d="M3 13.5V4h6.5v9.5M9.5 7H13v6.5M2 13.5h12M5.2 6.3h1.8M5.2 8.7h1.8M5.2 11h1.8"/>',
  clipboard: '<rect x="3.5" y="3" width="9" height="11" rx="1.2"/><path d="M6 3V1.8h4V3M6 6.5h4M6 9h4M6 11.2h2.5"/>',
  inbox: '<path d="M2.5 8.8l1.6-5.2h7.8l1.6 5.2v3.2h-11V8.8z"/><path d="M2.5 8.8h3.2l.9 1.6h2.8l.9-1.6h3.2"/>',
  layout: '<rect x="2.5" y="2.5" width="11" height="11" rx="1.2"/><path d="M2.5 6h11M6.2 6v7.5"/>',
  history:
    '<path d="M2.6 8a5.4 5.4 0 101.6-3.8H2.4M2.4 2.2v2.4h2.4"/><path d="M8 5v3.2l2.2 1.4"/>',
  ban: '<circle cx="8" cy="8" r="5.6"/><path d="M4.2 4.2l7.6 7.6"/>',
  play: '<path d="M5 3.2l7.2 4.8L5 12.8V3.2z"/>',
  stop: '<rect x="3.6" y="3.6" width="8.8" height="8.8" rx="1.2"/>',
  download: '<path d="M8 2.5v7.4M5 7.2l3 3 3-3M2.8 12.8h10.4"/>',
  send: '<path d="M14 2.4L2.4 6.8l4.6 2.2 2.2 4.6L14 2.4z"/><path d="M7 9l3.4-3.4"/>',
  user: '<circle cx="8" cy="5.2" r="2.4"/><path d="M3.2 13.2a4.8 4.8 0 019.6 0"/>',
  shield: '<path d="M8 1.8l4.8 1.9v4.1c0 3.1-1.9 5.2-4.8 6.4-2.9-1.2-4.8-3.3-4.8-6.4V3.7L8 1.8z"/><path d="M5.8 7.8l1.5 1.5 2.9-3.1"/>',
  logout: '<path d="M6.5 2.5H3.2v11h3.3M6.8 8h6.4M10.4 5.4L13.2 8l-2.8 2.6"/>',
  sparkles: '<path d="M7 2l1.2 3.3L11.5 6.5 8.2 7.7 7 11 5.8 7.7 2.5 6.5l3.3-1.2L7 2z"/><path d="M12.4 9.6l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6z"/>',
}

const markup = computed(() => ICONS[props.name] ?? ICONS.info)
const px = computed(() => (typeof props.size === 'number' ? `${props.size}px` : props.size))
</script>

<template>
  <svg
    class="pf-icon"
    viewBox="0 0 16 16"
    :width="px"
    :height="px"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    v-html="markup"
  />
</template>

<style scoped>
.pf-icon {
  display: inline-block;
  flex: 0 0 auto;
  vertical-align: middle;
}
</style>

