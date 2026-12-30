import type {
  FieldControlType,
  FieldDef,
  FieldElement,
  FieldLibrary,
  FieldLibraryNode,
  FieldWidget,
  FormCategory,
  FormTemplate,
  TableCellMeta,
  TemplateElement,
  TemplateRecord,
  TextElement
} from '../model/types'
import { buildTableBindingsFromMatrix, flattenTableCells } from '../utils/fieldWidget'
import type { LocalSeedData } from './types'

const FONT = '宋体'
const A4_PAGE = {
  widthMm: 210,
  heightMm: 297,
  paperSize: 'A4' as const,
  orientation: 'portrait' as const
}

/* ------------------------------------------------------------------ */
/* 字段库节点工具                                                       */
/* ------------------------------------------------------------------ */

function leaf(
  id: number,
  categoryId: number,
  parentId: number,
  code: string,
  name: string
): FieldLibraryNode {
  return { id, categoryId, parentId, code, name }
}

function group(
  id: number,
  categoryId: number,
  parentId: number | null,
  code: string,
  name: string,
  children: FieldLibraryNode[],
  extra: Partial<FieldLibraryNode> = {}
): FieldLibraryNode {
  return { id, categoryId, parentId, code, name, isGroup: true, ...extra, children }
}

/** 基础表头分组：供「基础表头」模块按表头字段生成页眉信息行 */
function headerGroup(
  id: number,
  categoryId: number,
  parentId: number | null,
  startId: number
): FieldLibraryNode {
  return group(id, categoryId, parentId, 'Header', '表头', [
    { id: startId, categoryId, parentId: id, code: 'Filler', name: '填报人', isHeader: true, sysCode: 'SysFiller' },
    { id: startId + 1, categoryId, parentId: id, code: 'Dept', name: '部门', isHeader: true, sysCode: 'SysDept' },
    { id: startId + 2, categoryId, parentId: id, code: 'FillDate', name: '日期', isHeader: true, sysCode: 'SysFillDate' },
    { id: startId + 3, categoryId, parentId: id, code: 'FormNo', name: '编号', isHeader: true, sysCode: 'SysFormNo' }
  ], { isHeader: true })
}

function buildFieldLibraries(): Record<number, FieldLibrary> {
  const hrTree: FieldLibraryNode[] = [
    group(100, 1, null, 'HR', '人事行政', [
      headerGroup(101, 1, 100, 102),
      group(106, 1, 100, 'EmployeeBasic', '基本信息', [
        leaf(110, 1, 106, 'employeeName', '姓名'),
        leaf(111, 1, 106, 'gender', '性别'),
        leaf(112, 1, 106, 'ethnicity', '民族'),
        leaf(113, 1, 106, 'contact', '联系方式'),
        leaf(114, 1, 106, 'birthDate', '出生年月'),
        leaf(115, 1, 106, 'height', '身高'),
        leaf(116, 1, 106, 'nativePlace', '籍贯'),
        leaf(117, 1, 106, 'politicalStatus', '政治面貌'),
        leaf(118, 1, 106, 'maritalStatus', '婚否'),
        leaf(119, 1, 106, 'homeAddress', '家庭住址'),
        leaf(120, 1, 106, 'idNumber', '身份证号码'),
        leaf(121, 1, 106, 'graduateSchool', '毕业院校'),
        leaf(122, 1, 106, 'major', '所学专业'),
        leaf(123, 1, 106, 'education', '学历'),
        leaf(124, 1, 106, 'technicalTitle', '技术职称'),
        leaf(125, 1, 106, 'languages', '语言能力'),
        leaf(126, 1, 106, 'phone', '联系电话'),
        leaf(127, 1, 106, 'emergencyContact', '紧急联系人'),
        leaf(128, 1, 106, 'emergencyPhone', '紧急联系电话')
      ]),
      group(129, 1, 100, 'Onboarding', '入职信息', [
        leaf(130, 1, 129, 'relativeInCompany', '是否有亲属在本公司工作'),
        leaf(131, 1, 129, 'relativeName', '亲属姓名'),
        leaf(132, 1, 129, 'relativePosition', '亲属岗位'),
        leaf(133, 1, 129, 'channel', '进入本公司渠道'),
        leaf(134, 1, 129, 'referrer', '介绍人'),
        leaf(135, 1, 129, 'hireDate', '入职日期'),
        leaf(136, 1, 129, 'position', '入职岗位'),
        leaf(137, 1, 129, 'salary', '岗位薪酬')
      ])
    ])
  ]

  const equipTree: FieldLibraryNode[] = [
    group(200, 2, null, 'EQUIP', '设备管理', [
      headerGroup(201, 2, 200, 202),
      group(206, 2, 200, 'Inspection', '巡检信息', [
        leaf(210, 2, 206, 'unit', '单位'),
        leaf(211, 2, 206, 'inspectDate', '巡检日期'),
        leaf(212, 2, 206, 'inspector', '巡检人'),
        leaf(213, 2, 206, 'deviceName', '设备名称'),
        leaf(214, 2, 206, 'deviceNo', '设备编号'),
        leaf(215, 2, 206, 'inspectResult', '巡检结论'),
        leaf(216, 2, 206, 'abnormalNote', '异常说明'),
        leaf(217, 2, 206, 'inspectBarcode', '设备条码'),
        leaf(218, 2, 206, 'inspectQr', '设备二维码'),
        leaf(219, 2, 206, 'devicePhoto', '设备照片')
      ])
    ])
  ]

  const csTree: FieldLibraryNode[] = [
    group(300, 3, null, 'CS', '客户服务', [
      headerGroup(301, 3, 300, 302),
      group(306, 3, 300, 'Customer', '客户信息', [
        leaf(310, 3, 306, 'customerName', '姓名'),
        leaf(311, 3, 306, 'contact', '联系方式'),
        leaf(312, 3, 306, 'age', '年龄'),
        leaf(313, 3, 306, 'nativePlace', '籍贯'),
        leaf(314, 3, 306, 'residence', '目前居住地'),
        leaf(315, 3, 306, 'source', '信息来源'),
        leaf(316, 3, 306, 'driveSelf', '是否自己开车'),
        leaf(317, 3, 306, 'vehicleCount', '拥有车辆数'),
        leaf(318, 3, 306, 'business', '目前主要运输业务'),
        leaf(319, 3, 306, 'industryYears', '从事行业年限'),
        leaf(320, 3, 306, 'intendedTime', '意向需车时间'),
        leaf(321, 3, 306, 'intendedModel', '拟购车型'),
        leaf(322, 3, 306, 'initialQuote', '初次报价'),
        leaf(323, 3, 306, 'idealPrice', '理想价位')
      ]),
      group(324, 3, 300, 'FollowUp', '跟进记录', [
        leaf(325, 3, 324, 'contactDate1', '初次接触时间'),
        leaf(326, 3, 324, 'contactWay1', '接触方式'),
        leaf(327, 3, 324, 'talker1', '洽谈人'),
        leaf(328, 3, 324, 'followRecord1', '洽谈内容'),
        leaf(329, 3, 324, 'contactDate2', '二次跟进时间'),
        leaf(330, 3, 324, 'contactWay2', '跟进方式'),
        leaf(331, 3, 324, 'talker2', '洽谈人'),
        leaf(332, 3, 324, 'followRecord2', '洽谈内容'),
        leaf(333, 3, 324, 'contactDate3', '三次跟进时间'),
        leaf(334, 3, 324, 'contactWay3', '跟进方式'),
        leaf(335, 3, 324, 'talker3', '洽谈人'),
        leaf(336, 3, 324, 'followRecord3', '洽谈内容'),
        leaf(337, 3, 324, 'followResult', '跟进情况结果'),
        leaf(338, 3, 324, 'consultantOpinion', '销售顾问评估意见'),
        leaf(339, 3, 324, 'managerOpinion', '销售经理评估意见')
      ])
    ])
  ]

  return {
    1: { categoryId: 1, categoryCode: 'HR', categoryName: '人事行政', tree: hrTree },
    2: { categoryId: 2, categoryCode: 'EQUIP', categoryName: '设备管理', tree: equipTree },
    3: { categoryId: 3, categoryCode: 'CS', categoryName: '客户服务', tree: csTree }
  }
}

/* ------------------------------------------------------------------ */
/* 字段定义工具                                                         */
/* ------------------------------------------------------------------ */

function fieldDef(
  name: string,
  fieldId: number,
  describe: string,
  controlType: FieldControlType,
  widget: FieldWidget,
  extra: Partial<FieldDef> = {}
): FieldDef {
  return { name, fieldId, describe, controlType, widget, editable: true, ...extra }
}

function textField(name: string, fieldId: number, describe: string, extra: Partial<FieldDef> = {}): FieldDef {
  return fieldDef(name, fieldId, describe, 'text', 'text', extra)
}

function dateField(name: string, fieldId: number, describe: string, extra: Partial<FieldDef> = {}): FieldDef {
  return fieldDef(name, fieldId, describe, 'date', 'date', { dateFormat: 'YYYY-MM-DD', ...extra })
}

function numberField(name: string, fieldId: number, describe: string, extra: Partial<FieldDef> = {}): FieldDef {
  return fieldDef(name, fieldId, describe, 'number', 'number', { numberPrecision: 0, ...extra })
}

function textareaField(name: string, fieldId: number, describe: string, extra: Partial<FieldDef> = {}): FieldDef {
  return fieldDef(name, fieldId, describe, 'textarea', 'textarea', { rows: 3, ...extra })
}

function selectField(
  name: string,
  fieldId: number,
  describe: string,
  labels: string[],
  codes: string[],
  extra: Partial<FieldDef> = {}
): FieldDef {
  return fieldDef(name, fieldId, describe, 'select', 'select', {
    bindLabel: labels.join('|'),
    codes,
    checkGroupNumber: codes.length,
    ...extra
  })
}

function checkGroupField(
  name: string,
  fieldId: number,
  describe: string,
  labels: string[],
  codes: string[],
  multiple = false,
  extra: Partial<FieldDef> = {}
): FieldDef {
  return fieldDef(name, fieldId, describe, 'checkGroup', 'checkGroup', {
    bindLabel: labels.join('|'),
    codes,
    checkGroupNumber: codes.length,
    checkMultiple: multiple,
    checkedChar: '☑',
    uncheckedChar: '☐',
    ...extra
  })
}

/* ------------------------------------------------------------------ */
/* 表格布局工具                                                         */
/* ------------------------------------------------------------------ */

type CellMatrix = TableCellMeta[][]

function emptyMatrix(rows: number, cols: number): CellMatrix {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({}) as TableCellMeta)
  )
}

/** 在矩阵锚点放置单元格（被合并覆盖的位置保持空对象，由 TableField 按覆盖关系跳过） */
function place(
  matrix: CellMatrix,
  row: number,
  col: number,
  rowSpan: number,
  colSpan: number,
  cell: TableCellMeta
): void {
  const next: TableCellMeta = { ...cell, row, col }
  if (rowSpan > 1) next.rowSpan = rowSpan
  if (colSpan > 1) next.colSpan = colSpan
  matrix[row]![col] = next
}

/** 静态文字单元格（必须 readonly，否则书写模式会被渲染为可输入单元格） */
function labelCell(text: string, extra: TableCellMeta = {}): TableCellMeta {
  return {
    text,
    readonly: true,
    textAlign: 'center',
    verticalAlign: 'middle',
    ...extra
  }
}

/** 绑定字段的单元格：单元格内渲染字段控件 */
function boundCell(field: string, widget: FieldWidget, extra: TableCellMeta = {}): TableCellMeta {
  return {
    verticalAlign: 'middle',
    textAlign: 'left',
    paddingLeftMm: 1.2,
    paddingRightMm: 0.6,
    ...extra,
    controls: [{ field, widget, controlType: widget }]
  }
}

/** 由单元格矩阵生成整表字段定义（含列宽/行高/绑定索引） */
function buildLayoutTable(
  name: string,
  describe: string,
  matrix: CellMatrix,
  colWidths: number[],
  rowHeights: number[]
): FieldDef {
  const rows = matrix.length
  const cols = matrix[0]?.length ?? 0
  return {
    name,
    describe,
    controlType: 'table',
    widget: 'table',
    editable: true,
    required: false,
    rows,
    cols,
    cells: flattenTableCells(matrix),
    bindings: buildTableBindingsFromMatrix(matrix),
    colWidths,
    rowHeights
  }
}

function totalDims(values: number[]): number {
  return Math.round(values.reduce((sum, value) => sum + value, 0) * 100) / 100
}

function tableElement(
  id: string,
  def: FieldDef,
  x: number,
  y: number,
  colWidths: number[],
  rowHeights: number[],
  fontSizePt: number
): FieldElement {
  return {
    id,
    type: 'field',
    field: def.name,
    fieldType: 'table',
    x,
    y,
    w: totalDims(colWidths),
    h: totalDims(rowHeights),
    style: { fontFamily: FONT, fontSizePt }
  }
}

function titleElement(id: string, y: number, text: string, fontSizePt = 18): TextElement {
  return {
    id,
    type: 'text',
    x: 15,
    y,
    w: 180,
    h: 11,
    text,
    style: {
      fontFamily: FONT,
      fontSizePt,
      fontWeight: 'bold',
      textAlign: 'center'
    }
  }
}

/* ------------------------------------------------------------------ */
/* 模板一：员工入职登记表                                                */
/* ------------------------------------------------------------------ */

function buildOnboardingTemplate(): TemplateRecord {
  const fields: Record<string, FieldDef> = {
    employeeName: textField('employeeName', 110, '姓名', { required: true }),
    gender: checkGroupField('gender', 111, '性别', ['男', '女'], ['1', '0']),
    ethnicity: textField('ethnicity', 112, '民族'),
    contact: textField('contact', 113, '联系方式'),
    birthDate: textField('birthDate', 114, '出生年月'),
    height: numberField('height', 115, '身高'),
    nativePlace: textField('nativePlace', 116, '籍贯'),
    politicalStatus: selectField(
      'politicalStatus',
      117,
      '政治面貌',
      ['中共党员', '共青团员', '群众', '其他'],
      ['party', 'league', 'masses', 'other']
    ),
    maritalStatus: selectField('maritalStatus', 118, '婚否', ['未婚', '已婚'], ['0', '1']),
    homeAddress: textField('homeAddress', 119, '家庭住址'),
    idNumber: textField('idNumber', 120, '身份证号码'),
    graduateSchool: textField('graduateSchool', 121, '毕业院校'),
    major: textField('major', 122, '所学专业'),
    education: selectField(
      'education',
      123,
      '学历',
      ['大专', '本科', '硕士', '博士'],
      ['college', 'bachelor', 'master', 'doctor']
    ),
    technicalTitle: selectField(
      'technicalTitle',
      124,
      '技术职称',
      ['无', '初级', '中级', '副高级', '正高级'],
      ['none', 'junior', 'middle', 'associateSenior', 'senior']
    ),
    languages: checkGroupField(
      'languages',
      125,
      '语言能力',
      ['国语', '英语', '日语', '粤语', '其它'],
      ['mandarin', 'english', 'japanese', 'cantonese', 'other'],
      true
    ),
    phone: textField('phone', 126, '联系电话'),
    emergencyContact: textField('emergencyContact', 127, '紧急联系人'),
    emergencyPhone: textField('emergencyPhone', 128, '紧急联系电话'),
    relativeInCompany: checkGroupField(
      'relativeInCompany',
      130,
      '是否有朋友或亲属在本公司工作',
      ['否', '是'],
      ['0', '1']
    ),
    relativeName: textField('relativeName', 131, '亲属姓名'),
    relativePosition: textField('relativePosition', 132, '亲属岗位'),
    channel: checkGroupField(
      'channel',
      133,
      '进入本公司渠道',
      ['网上招聘', '自荐', '经人介绍'],
      ['online', 'self', 'referral'],
      true
    ),
    referrer: textField('referrer', 134, '介绍人'),
    hireDate: dateField('hireDate', 135, '入职日期'),
    position: textField('position', 136, '入职岗位'),
    salary: numberField('salary', 137, '岗位薪酬')
  }

  const cols = 12
  const colWidths = Array.from({ length: cols }, () => 15)
  const rowHeights = [
    12, 12, 12, 12, 12, 12, 12, // 0-6 基本信息
    12, 12.5, 12.5, 12.5, 12.5, // 7-11 工作经历
    12, 12.5, 12.5, 12.5, // 12-15 家庭成员
    13, 13, 13, // 16-18 亲属 / 渠道 / 入职信息
    21.5 // 19 签字确认
  ]
  const matrix = emptyMatrix(rowHeights.length, cols)

  // 0-3：基本信息 + 贴照片（跨 4 行）
  place(matrix, 0, 0, 1, 1, labelCell('姓名'))
  place(matrix, 0, 1, 1, 3, boundCell('employeeName', 'text'))
  place(matrix, 0, 4, 1, 1, labelCell('性别'))
  place(matrix, 0, 5, 1, 2, boundCell('gender', 'checkGroup', { paddingLeftMm: 1.5 }))
  place(matrix, 0, 7, 1, 1, labelCell('民族'))
  place(matrix, 0, 8, 1, 2, boundCell('ethnicity', 'text'))
  place(matrix, 0, 10, 4, 2, labelCell('贴照片'))

  place(matrix, 1, 0, 1, 2, labelCell('联系方式'))
  place(matrix, 1, 2, 1, 2, boundCell('contact', 'text'))
  place(matrix, 1, 4, 1, 2, labelCell('出生年月'))
  place(matrix, 1, 6, 1, 2, boundCell('birthDate', 'text'))
  place(matrix, 1, 8, 1, 1, labelCell('身高'))
  place(matrix, 1, 9, 1, 1, boundCell('height', 'number', { paddingLeftMm: 0.8, paddingRightMm: 0.3 }))

  place(matrix, 2, 0, 1, 1, labelCell('籍贯'))
  place(matrix, 2, 1, 1, 4, boundCell('nativePlace', 'text'))
  place(matrix, 2, 5, 1, 2, labelCell('政治面貌'))
  place(matrix, 2, 7, 1, 3, boundCell('politicalStatus', 'select'))

  place(matrix, 3, 0, 1, 2, labelCell('家庭住址'))
  place(matrix, 3, 2, 1, 3, boundCell('homeAddress', 'text'))
  place(matrix, 3, 5, 1, 2, labelCell('身份证号码'))
  place(matrix, 3, 7, 1, 3, boundCell('idNumber', 'text'))

  // 4-6：学历 / 语言 / 联系方式
  place(matrix, 4, 0, 1, 2, labelCell('毕业院校'))
  place(matrix, 4, 2, 1, 3, boundCell('graduateSchool', 'text'))
  place(matrix, 4, 5, 1, 2, labelCell('所学专业'))
  place(matrix, 4, 7, 1, 2, boundCell('major', 'text'))
  place(matrix, 4, 9, 1, 1, labelCell('学历'))
  place(matrix, 4, 10, 1, 2, boundCell('education', 'select'))

  place(matrix, 5, 0, 1, 2, labelCell('技术职称'))
  place(matrix, 5, 2, 1, 3, boundCell('technicalTitle', 'select'))
  place(matrix, 5, 5, 1, 2, labelCell('语言能力'))
  place(matrix, 5, 7, 1, 5, boundCell('languages', 'checkGroup', { paddingLeftMm: 1.5, paddingRightMm: 1 }))

  place(matrix, 6, 0, 1, 2, labelCell('联系电话'))
  place(matrix, 6, 2, 1, 2, boundCell('phone', 'text'))
  place(matrix, 6, 4, 1, 2, labelCell('紧急联系人'))
  place(matrix, 6, 6, 1, 2, boundCell('emergencyContact', 'text'))
  place(matrix, 6, 8, 1, 2, labelCell('紧急联系电话'))
  place(matrix, 6, 10, 1, 2, boundCell('emergencyPhone', 'text'))

  // 7-11：工作经历（左侧竖栏跨 5 行，4 行待填写）
  const sectionStyle: TableCellMeta = { fontSizePt: 11, fontWeight: 'bold' }
  const headerCell: TableCellMeta = { fontWeight: 'bold' }
  place(matrix, 7, 0, 5, 2, labelCell('工作经历', sectionStyle))
  place(matrix, 7, 2, 1, 3, labelCell('工作时间', headerCell))
  place(matrix, 7, 5, 1, 3, labelCell('工作单位', headerCell))
  place(matrix, 7, 8, 1, 2, labelCell('岗位职务', headerCell))
  place(matrix, 7, 10, 1, 2, labelCell('证明人及联系方式', headerCell))
  // 工作经历 4 行待填写（可输入空白单元格）
  for (let row = 8; row <= 11; row += 1) {
    place(matrix, row, 2, 1, 3, {})
    place(matrix, row, 5, 1, 3, {})
    place(matrix, row, 8, 1, 2, {})
    place(matrix, row, 10, 1, 2, {})
  }

  // 12-15：家庭成员（左侧竖栏跨 4 行，3 行待填写）
  place(matrix, 12, 0, 4, 2, labelCell('家庭成员', sectionStyle))
  place(matrix, 12, 2, 1, 2, labelCell('姓名', headerCell))
  place(matrix, 12, 4, 1, 2, labelCell('关系', headerCell))
  place(matrix, 12, 6, 1, 3, labelCell('工作单位', headerCell))
  place(matrix, 12, 9, 1, 3, labelCell('现住址', headerCell))
  for (let row = 13; row <= 15; row += 1) {
    place(matrix, row, 2, 1, 2, {})
    place(matrix, row, 4, 1, 2, {})
    place(matrix, row, 6, 1, 3, {})
    place(matrix, row, 9, 1, 3, {})
  }

  // 16：是否有朋友或亲属在本公司工作
  place(matrix, 16, 0, 1, 4, labelCell('是否有朋友或亲属在本公司工作'))
  place(matrix, 16, 4, 1, 2, boundCell('relativeInCompany', 'checkGroup', { paddingLeftMm: 1.5 }))
  place(matrix, 16, 6, 1, 1, labelCell('姓名：', { textAlign: 'left', paddingLeftMm: 1 }))
  place(matrix, 16, 7, 1, 2, boundCell('relativeName', 'text'))
  place(matrix, 16, 9, 1, 1, labelCell('岗位：', { textAlign: 'left', paddingLeftMm: 1 }))
  place(matrix, 16, 10, 1, 2, boundCell('relativePosition', 'text'))

  // 17：进入本公司渠道
  place(matrix, 17, 0, 1, 2, labelCell('进入本公司渠道'))
  place(matrix, 17, 2, 1, 4, boundCell('channel', 'checkGroup', { paddingLeftMm: 1.5, paddingRightMm: 1 }))
  place(matrix, 17, 6, 1, 2, labelCell('介绍人：', { textAlign: 'left', paddingLeftMm: 1 }))
  place(matrix, 17, 8, 1, 4, boundCell('referrer', 'text'))

  // 18：入职信息
  place(matrix, 18, 0, 1, 2, labelCell('入职日期'))
  place(matrix, 18, 2, 1, 2, boundCell('hireDate', 'date'))
  place(matrix, 18, 4, 1, 2, labelCell('入职岗位'))
  place(matrix, 18, 6, 1, 2, boundCell('position', 'text'))
  place(matrix, 18, 8, 1, 2, labelCell('岗位薪酬'))
  place(matrix, 18, 10, 1, 2, boundCell('salary', 'number'))

  // 19：签字确认
  const signCell: TableCellMeta = {
    textAlign: 'left',
    verticalAlign: 'top',
    paddingLeftMm: 2,
    paddingTopMm: 2
  }
  place(matrix, 19, 0, 1, 4, labelCell('人力资源部：', signCell))
  place(matrix, 19, 4, 1, 4, labelCell('部门主管：', signCell))
  place(matrix, 19, 8, 1, 4, labelCell('总经理：', signCell))

  const layoutDef = buildLayoutTable('onboardingForm', '员工入职登记表', matrix, colWidths, rowHeights)
  fields.onboardingForm = layoutDef
  const elements: TemplateElement[] = [
    titleElement('text_title', 13, '员工入职登记表'),
    tableElement('table_form', layoutDef, 15, 26, colWidths, rowHeights, 10.5)
  ]

  const templateJson: FormTemplate = {
    schemaVersion: 1,
    templateId: 1,
    categoryId: 1,
    name: '员工入职登记表',
    page: { ...A4_PAGE },
    elements,
    fields,
    logic: {
      rules: [
        {
          id: 'referralRule',
          name: '经人介绍渠道提示',
          enabled: true,
          when: { field: 'channel', op: 'eq', value: 'referral' },
          then: [{ action: 'setValue', field: 'referrer', value: '请填写介绍人' }]
        }
      ]
    }
  }

  return {
    templateId: 1,
    categoryId: 1,
    name: '员工入职登记表',
    templateVersion: 1,
    templateJson,
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
}

/* ------------------------------------------------------------------ */
/* 模板二：设备日常巡检记录表                                            */
/* ------------------------------------------------------------------ */

function buildInspectionTemplate(): TemplateRecord {
  const fields: Record<string, FieldDef> = {
    unit: textField('unit', 210, '单位'),
    inspectDate: dateField('inspectDate', 211, '巡检日期'),
    inspector: textField('inspector', 212, '巡检人')
  }

  const cols = 12
  const colWidths = Array.from({ length: cols }, () => 15)
  const rowHeights = [
    12.5, 11, // 0-1 表头信息 / 列标题
    13.5, 13.5, 13.5, 15, // 2-5 储油罐
    15, 13.5, 13.5, 13.5, 13.5, 16, 13.5, // 6-12 运转设备
    13.5, 13.5, 13.5, 13.5, 13.5, // 13-17 压力管道
    11 // 18 说明
  ]
  const matrix = emptyMatrix(rowHeights.length, cols)

  place(matrix, 0, 0, 1, 1, labelCell('单位'))
  place(matrix, 0, 1, 1, 3, boundCell('unit', 'text'))
  place(matrix, 0, 4, 1, 2, labelCell('巡检日期'))
  place(matrix, 0, 6, 1, 2, boundCell('inspectDate', 'date'))
  place(matrix, 0, 8, 1, 1, labelCell('巡检人'))
  place(matrix, 0, 9, 1, 3, boundCell('inspector', 'text'))

  const headerCell: TableCellMeta = { fontWeight: 'bold' }
  place(matrix, 1, 0, 1, 6, labelCell('巡检内容', headerCell))
  place(matrix, 1, 6, 1, 2, labelCell('巡检结果', headerCell))
  place(matrix, 1, 8, 1, 2, labelCell('检查问题', headerCell))
  place(matrix, 1, 10, 1, 2, labelCell('处理措施', headerCell))

  const contentCell: TableCellMeta = {
    textAlign: 'left',
    verticalAlign: 'middle',
    paddingLeftMm: 1.5,
    paddingRightMm: 1,
    fontSizePt: 10
  }
  const sections: Array<{ name: string; start: number; items: string[] }> = [
    {
      name: '储油罐',
      start: 2,
      items: [
        '是否有泄漏情况',
        '液位、温度是否在正常范围',
        '罐体保温是否完好',
        '温度液位远传、可燃气体报警系统是否正常'
      ]
    },
    {
      name: '运转设备',
      start: 6,
      items: [
        '设备压力、振动、噪音、温度是否正常',
        '密封有无泄漏情况',
        '设备表面清洁、无油垢、无锈蚀',
        '电机温度正常，无振动',
        '防护罩固定牢固',
        '润滑情况良好，机油加注合理，油质正常，润滑工具清洁',
        '备用设备是否进行盘车'
      ]
    },
    {
      name: '压力管道',
      start: 13,
      items: [
        '管道防腐完整，无锈蚀',
        '管道接头处焊缝无裂纹有效',
        '管道支架固定稳当，无倾斜',
        '管道进出口阀门安全有效',
        '压力表无过期、无破损，完好运行'
      ]
    }
  ]

  for (const section of sections) {
    place(matrix, section.start, 0, section.items.length, 2, labelCell(section.name))
    section.items.forEach((text, index) => {
      const row = section.start + index
      place(matrix, row, 2, 1, 4, labelCell(text, contentCell))
      // 巡检结果 / 检查问题 / 处理措施：书写模式可填写的空白单元格
      place(matrix, row, 6, 1, 2, {})
      place(matrix, row, 8, 1, 2, {})
      place(matrix, row, 10, 1, 2, {})
    })
  }

  place(
    matrix,
    18,
    0,
    1,
    12,
    labelCell('注：巡检结果正常划“√”，异常划“×”并说明问题及处理措施', {
      textAlign: 'left',
      paddingLeftMm: 2,
      fontSizePt: 9.5,
      color: '#555555'
    })
  )

  const layoutDef = buildLayoutTable('inspectionForm', '设备日常巡检记录表', matrix, colWidths, rowHeights)
  fields.inspectionForm = layoutDef
  const elements: TemplateElement[] = [
    titleElement('text_title', 13, '设备日常巡检记录表'),
    tableElement('table_form', layoutDef, 15, 26, colWidths, rowHeights, 10.5)
  ]

  const templateJson: FormTemplate = {
    schemaVersion: 1,
    templateId: 2,
    categoryId: 2,
    name: '设备日常巡检记录表',
    page: { ...A4_PAGE },
    elements,
    fields,
    logic: { rules: [] }
  }

  return {
    templateId: 2,
    categoryId: 2,
    name: '设备日常巡检记录表',
    templateVersion: 1,
    templateJson,
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
}

/* ------------------------------------------------------------------ */
/* 模板三：客户跟进回访登记表                                            */
/* ------------------------------------------------------------------ */

function buildFollowUpTemplate(): TemplateRecord {
  const fields: Record<string, FieldDef> = {
    customerName: textField('customerName', 310, '姓名', { required: true }),
    contact: textField('contact', 311, '联系方式'),
    age: numberField('age', 312, '年龄'),
    nativePlace: textField('nativePlace', 313, '籍贯'),
    residence: textField('residence', 314, '目前居住地'),
    source: textField('source', 315, '信息来源'),
    driveSelf: textField('driveSelf', 316, '是否自己开车'),
    vehicleCount: numberField('vehicleCount', 317, '拥有车辆数'),
    business: textField('business', 318, '目前主要运输业务'),
    industryYears: textField('industryYears', 319, '从事行业年限'),
    intendedTime: textField('intendedTime', 320, '意向需车时间'),
    intendedModel: textField('intendedModel', 321, '拟购车型'),
    initialQuote: numberField('initialQuote', 322, '初次报价'),
    idealPrice: textField('idealPrice', 323, '理想价位'),
    contactDate1: dateField('contactDate1', 325, '初次接触时间'),
    contactWay1: selectField('contactWay1', 326, '接触方式', ['来访', '电话', '网络'], ['visit', 'phone', 'online']),
    talker1: textField('talker1', 327, '洽谈人'),
    followRecord1: textareaField('followRecord1', 328, '洽谈内容'),
    contactDate2: dateField('contactDate2', 329, '二次跟进时间'),
    contactWay2: selectField('contactWay2', 330, '跟进方式', ['来访', '电话', '网络'], ['visit', 'phone', 'online']),
    talker2: textField('talker2', 331, '洽谈人'),
    followRecord2: textareaField('followRecord2', 332, '洽谈内容'),
    contactDate3: dateField('contactDate3', 333, '三次跟进时间'),
    contactWay3: selectField('contactWay3', 334, '跟进方式', ['来访', '电话', '网络'], ['visit', 'phone', 'online']),
    talker3: textField('talker3', 335, '洽谈人'),
    followRecord3: textareaField('followRecord3', 336, '洽谈内容'),
    followResult: textareaField('followResult', 337, '跟进情况结果'),
    consultantOpinion: textareaField('consultantOpinion', 338, '销售顾问评估意见'),
    managerOpinion: textareaField('managerOpinion', 339, '销售经理评估意见')
  }

  const cols = 12
  const colWidths = Array.from({ length: cols }, () => 15)
  const rowHeights = [
    11.5, 11.5, 11.5, 11.5, 11.5, 11.5, 11.5, // 0-6 客户信息
    13, 13, 13, // 7-9 初次接触
    13, 13, 13, // 10-12 二次跟进
    13, 13, 13, // 13-15 三次跟进
    26, // 16 跟进情况结果
    26 // 17 评估意见
  ]
  const matrix = emptyMatrix(rowHeights.length, cols)
  const labelExtra: TableCellMeta = { fontSizePt: 9.5, paddingLeftMm: 0.5, paddingRightMm: 0.5 }
  const rowLabel = (text: string): TableCellMeta => labelCell(text, labelExtra)

  const topRows: Array<[string, string, string, string]> = [
    ['姓名', 'customerName', '联系方式', 'contact'],
    ['年龄', 'age', '籍贯', 'nativePlace'],
    ['目前居住地', 'residence', '信息来源', 'source'],
    ['是否自己开车', 'driveSelf', '拥有车辆数', 'vehicleCount'],
    ['目前主要运输业务', 'business', '从事行业年限', 'industryYears'],
    ['意向需车时间', 'intendedTime', '拟购车型', 'intendedModel'],
    ['初次报价', 'initialQuote', '理想价位', 'idealPrice']
  ]
  topRows.forEach(([label1, field1, label2, field2], row) => {
    place(matrix, row, 0, 1, 2, rowLabel(label1))
    place(matrix, row, 2, 1, 4, boundCell(field1, fields[field1]!.widget!))
    place(matrix, row, 6, 1, 2, rowLabel(label2))
    place(matrix, row, 8, 1, 4, boundCell(field2, fields[field2]!.widget!))
  })

  const followBlocks: Array<{
    start: number
    labels: [string, string, string]
    dateField: string
    wayField: string
    talkerField: string
    recordField: string
  }> = [
    {
      start: 7,
      labels: ['初次接触时间', '接触方式', '洽谈人'],
      dateField: 'contactDate1',
      wayField: 'contactWay1',
      talkerField: 'talker1',
      recordField: 'followRecord1'
    },
    {
      start: 10,
      labels: ['二次跟进时间', '跟进方式', '洽谈人'],
      dateField: 'contactDate2',
      wayField: 'contactWay2',
      talkerField: 'talker2',
      recordField: 'followRecord2'
    },
    {
      start: 13,
      labels: ['三次跟进时间', '跟进方式', '洽谈人'],
      dateField: 'contactDate3',
      wayField: 'contactWay3',
      talkerField: 'talker3',
      recordField: 'followRecord3'
    }
  ]
  for (const block of followBlocks) {
    place(matrix, block.start, 4, 3, 2, rowLabel('洽谈内容'))
    place(
      matrix,
      block.start,
      6,
      3,
      6,
      boundCell(block.recordField, 'textarea', { verticalAlign: 'top', paddingLeftMm: 1.2, paddingRightMm: 1.2 })
    )
    place(matrix, block.start, 0, 1, 2, rowLabel(block.labels[0]))
    place(matrix, block.start, 2, 1, 2, boundCell(block.dateField, 'date'))
    place(matrix, block.start + 1, 0, 1, 2, rowLabel(block.labels[1]))
    place(matrix, block.start + 1, 2, 1, 2, boundCell(block.wayField, 'select'))
    place(matrix, block.start + 2, 0, 1, 2, rowLabel(block.labels[2]))
    place(matrix, block.start + 2, 2, 1, 2, boundCell(block.talkerField, 'text'))
  }

  place(matrix, 16, 0, 1, 2, rowLabel('跟进情况结果'))
  place(
    matrix,
    16,
    2,
    1,
    10,
    boundCell('followResult', 'textarea', { verticalAlign: 'top', paddingLeftMm: 1.2, paddingRightMm: 1.2 })
  )

  place(matrix, 17, 0, 1, 2, rowLabel('销售顾问评估意见'))
  place(
    matrix,
    17,
    2,
    1,
    3,
    boundCell('consultantOpinion', 'textarea', { verticalAlign: 'top', paddingLeftMm: 1.2, paddingRightMm: 1.2 })
  )
  place(matrix, 17, 5, 1, 2, rowLabel('销售经理评估意见'))
  place(
    matrix,
    17,
    7,
    1,
    5,
    boundCell('managerOpinion', 'textarea', { verticalAlign: 'top', paddingLeftMm: 1.2, paddingRightMm: 1.2 })
  )

  const layoutDef = buildLayoutTable('followUpForm', '客户跟进回访登记表', matrix, colWidths, rowHeights)
  fields.followUpForm = layoutDef
  const elements: TemplateElement[] = [
    titleElement('text_title', 13, '客户跟进回访登记表'),
    tableElement('table_form', layoutDef, 15, 28, colWidths, rowHeights, 10)
  ]

  const templateJson: FormTemplate = {
    schemaVersion: 1,
    templateId: 3,
    categoryId: 3,
    name: '客户跟进回访登记表',
    page: { ...A4_PAGE },
    elements,
    fields,
    logic: { rules: [] }
  }

  return {
    templateId: 3,
    categoryId: 3,
    name: '客户跟进回访登记表',
    templateVersion: 1,
    templateJson,
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
}

/* ------------------------------------------------------------------ */

export function createLocalSeedData(): LocalSeedData {
  const categories: FormCategory[] = [
    { categoryId: 1, code: 'HR', name: '人事行政' },
    { categoryId: 2, code: 'EQUIP', name: '设备管理' },
    { categoryId: 3, code: 'CS', name: '客户服务' }
  ]
  return {
    categories,
    fieldLibrary: buildFieldLibraries(),
    templates: [buildOnboardingTemplate(), buildInspectionTemplate(), buildFollowUpTemplate()],
    commonHeaderModule: null
  }
}
