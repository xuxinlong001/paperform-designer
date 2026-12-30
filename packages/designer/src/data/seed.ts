import type {
  DividerElement,
  FieldDef,
  FieldElement,
  FieldLibrary,
  FieldLibraryNode,
  FormCategory,
  FormTemplate,
  TableCellMeta,
  TemplateElement,
  TemplateRecord,
  TextElement
} from '../model/types'
import { buildCommonHeaderFieldDef } from '../utils/commonHeader'
import {
  buildTableBindingsFromMatrix,
  flattenTableCells,
  tableCellMatrix
} from '../utils/fieldWidget'
import type { LocalSeedData } from './types'

const A4_PAGE = {
  widthMm: 210,
  heightMm: 297,
  paperSize: 'A4' as const,
  orientation: 'portrait' as const
}

function headerLeaves(parentId: number, categoryId: number, startId: number): FieldLibraryNode[] {
  return [
    { id: startId, categoryId, parentId, code: 'Filler', name: '填报人', isHeader: true, sysCode: 'SysFiller' },
    { id: startId + 1, categoryId, parentId, code: 'Dept', name: '部门', isHeader: true, sysCode: 'SysDept' },
    { id: startId + 2, categoryId, parentId, code: 'FillDate', name: '日期', isHeader: true, sysCode: 'SysFillDate' },
    { id: startId + 3, categoryId, parentId, code: 'FormNo', name: '编号', isHeader: true, sysCode: 'SysFormNo' }
  ]
}

function leaf(
  id: number,
  categoryId: number,
  parentId: number,
  code: string,
  name: string
): FieldLibraryNode {
  return { id, categoryId, parentId, code, name }
}

function buildFieldLibraries(): Record<number, FieldLibrary> {
  const hrTree: FieldLibraryNode[] = [
    {
      id: 100,
      categoryId: 1,
      parentId: null,
      code: 'HR',
      name: '人事行政',
      isGroup: true,
      children: [
        {
          id: 101,
          categoryId: 1,
          parentId: 100,
          code: 'Header',
          name: '表头',
          isGroup: true,
          isHeader: true,
          children: headerLeaves(101, 1, 102)
        },
        {
          id: 106,
          categoryId: 1,
          parentId: 100,
          code: 'Employee',
          name: '员工信息',
          isGroup: true,
          children: [
            leaf(107, 1, 106, 'employeeName', '员工姓名'),
            leaf(108, 1, 106, 'idNumber', '证件号码'),
            leaf(109, 1, 106, 'hireDate', '入职日期'),
            leaf(110, 1, 106, 'department', '所属部门'),
            leaf(111, 1, 106, 'position', '岗位'),
            leaf(112, 1, 106, 'education', '学历'),
            leaf(113, 1, 106, 'hasInsurance', '是否缴纳社保'),
            leaf(114, 1, 106, 'remark', '备注')
          ]
        }
      ]
    }
  ]

  const equipTree: FieldLibraryNode[] = [
    {
      id: 200,
      categoryId: 2,
      parentId: null,
      code: 'EQUIP',
      name: '设备管理',
      isGroup: true,
      children: [
        {
          id: 201,
          categoryId: 2,
          parentId: 200,
          code: 'Header',
          name: '表头',
          isGroup: true,
          isHeader: true,
          children: headerLeaves(201, 2, 202)
        },
        {
          id: 206,
          categoryId: 2,
          parentId: 200,
          code: 'Inspection',
          name: '巡检信息',
          isGroup: true,
          children: [
            leaf(207, 2, 206, 'deviceName', '设备名称'),
            leaf(208, 2, 206, 'deviceNo', '设备编号'),
            leaf(209, 2, 206, 'inspectDate', '巡检日期'),
            leaf(210, 2, 206, 'inspector', '巡检人'),
            leaf(211, 2, 206, 'isAbnormal', '是否异常'),
            leaf(212, 2, 206, 'inspectResult', '巡检结论'),
            leaf(213, 2, 206, 'abnormalNote', '异常说明'),
            leaf(214, 2, 206, 'inspectBarcode', '设备条码'),
            leaf(215, 2, 206, 'inspectQr', '设备二维码'),
            leaf(216, 2, 206, 'devicePhoto', '设备照片')
          ]
        }
      ]
    }
  ]

  const csTree: FieldLibraryNode[] = [
    {
      id: 300,
      categoryId: 3,
      parentId: null,
      code: 'CS',
      name: '客户服务',
      isGroup: true,
      children: [
        {
          id: 301,
          categoryId: 3,
          parentId: 300,
          code: 'Header',
          name: '表头',
          isGroup: true,
          isHeader: true,
          children: headerLeaves(301, 3, 302)
        },
        {
          id: 306,
          categoryId: 3,
          parentId: 300,
          code: 'FollowUp',
          name: '回访信息',
          isGroup: true,
          children: [
            leaf(307, 3, 306, 'customerName', '客户姓名'),
            leaf(308, 3, 306, 'contactDate', '回访日期'),
            leaf(309, 3, 306, 'followUpMethod', '回访方式'),
            leaf(310, 3, 306, 'satisfaction', '满意度'),
            leaf(311, 3, 306, 'isResolved', '是否解决'),
            leaf(312, 3, 306, 'feedback', '回访记录'),
            leaf(313, 3, 306, 'remark', '备注')
          ]
        }
      ]
    }
  ]

  return {
    1: { categoryId: 1, categoryCode: 'HR', categoryName: '人事行政', tree: hrTree },
    2: { categoryId: 2, categoryCode: 'EQUIP', categoryName: '设备管理', tree: equipTree },
    3: { categoryId: 3, categoryCode: 'CS', categoryName: '客户服务', tree: csTree }
  }
}

function headerFieldDefs(ids: { filler: number; dept: number; fillDate: number; formNo: number }): Record<string, FieldDef> {
  return {
    Filler: {
      name: 'Filler',
      fieldId: ids.filler,
      describe: '填报人',
      controlType: 'text',
      widget: 'text',
      sysCode: 'SysFiller',
      editable: true
    },
    Dept: {
      name: 'Dept',
      fieldId: ids.dept,
      describe: '部门',
      controlType: 'text',
      widget: 'text',
      sysCode: 'SysDept',
      editable: true
    },
    FillDate: {
      name: 'FillDate',
      fieldId: ids.fillDate,
      describe: '日期',
      controlType: 'text',
      widget: 'text',
      sysCode: 'SysFillDate',
      editable: true
    },
    FormNo: {
      name: 'FormNo',
      fieldId: ids.formNo,
      describe: '编号',
      controlType: 'text',
      widget: 'text',
      sysCode: 'SysFormNo',
      editable: true
    }
  }
}

function textElement(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  style?: TextElement['style']
): TextElement {
  return { id, type: 'text', x, y, w, h, text, ...(style ? { style } : {}) }
}

function dividerElement(id: string, x: number, y: number, w: number): DividerElement {
  return {
    id,
    type: 'divider',
    x,
    y,
    w,
    h: 3,
    style: { lineColor: '#333333', lineWidthMm: 0.4, lineStyle: 'solid' }
  }
}

function fieldElement(
  id: string,
  field: string,
  def: FieldDef,
  x: number,
  y: number,
  w: number,
  h: number
): FieldElement {
  return { id, type: 'field', field, fieldType: def.controlType, x, y, w, h }
}

function labelText(id: string, y: number, text: string): TextElement {
  return textElement(id, 15, y, 45, 7.2, text, {
    fontFamily: '宋体',
    fontSizePt: 10,
    textAlign: 'center',
    bordered: true,
    borderColor: '#333333'
  })
}

function tableField(
  name: string,
  describe: string,
  rows: number,
  cols: number,
  headerTexts: string[]
): FieldDef {
  const cells: TableCellMeta[] = headerTexts.slice(0, cols).map((text, col) => ({
    row: 0,
    col,
    text,
    readonly: true,
    textAlign: 'center' as const
  }))
  const matrix = tableCellMatrix({
    name,
    describe,
    controlType: 'table',
    widget: 'table',
    rows,
    cols,
    cells
  })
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
    bindings: buildTableBindingsFromMatrix(matrix)
  }
}

function buildOnboardingTemplate(): TemplateRecord {
  const headerDef = buildCommonHeaderFieldDef('CommonHeader', {
    filler: 'Filler',
    dept: 'Dept',
    fillDate: 'FillDate',
    formNo: 'FormNo'
  })
  const fields: Record<string, FieldDef> = {
    CommonHeader: headerDef,
    ...headerFieldDefs({ filler: 102, dept: 103, fillDate: 104, formNo: 105 }),
    employeeName: {
      name: 'employeeName',
      fieldId: 107,
      describe: '员工姓名',
      controlType: 'text',
      widget: 'text',
      editable: true,
      required: true
    },
    idNumber: {
      name: 'idNumber',
      fieldId: 108,
      describe: '证件号码',
      controlType: 'text',
      widget: 'text',
      editable: true
    },
    hireDate: {
      name: 'hireDate',
      fieldId: 109,
      describe: '入职日期',
      controlType: 'date',
      widget: 'date',
      dateFormat: 'YYYY-MM-DD',
      editable: true
    },
    department: {
      name: 'department',
      fieldId: 110,
      describe: '所属部门',
      controlType: 'select',
      widget: 'select',
      bindLabel: '行政部|技术部|市场部',
      codes: ['行政部', '技术部', '市场部'],
      checkGroupNumber: 3,
      editable: true
    },
    position: {
      name: 'position',
      fieldId: 111,
      describe: '岗位',
      controlType: 'text',
      widget: 'text',
      editable: true
    },
    education: {
      name: 'education',
      fieldId: 112,
      describe: '学历',
      controlType: 'select',
      widget: 'select',
      bindLabel: '大专|本科|硕士',
      codes: ['大专', '本科', '硕士'],
      checkGroupNumber: 3,
      editable: true
    },
    hasInsurance: {
      name: 'hasInsurance',
      fieldId: 113,
      describe: '是否缴纳社保',
      controlType: 'checkbox',
      widget: 'checkbox',
      checkedChar: '☑',
      uncheckedChar: '☐',
      editable: true
    },
    remark: {
      name: 'remark',
      fieldId: 114,
      describe: '备注',
      controlType: 'textarea',
      widget: 'textarea',
      rows: 3,
      editable: true
    },
    workHistory: tableField('workHistory', '工作经历', 3, 3, ['起止时间', '单位名称', '岗位'])
  }

  const elements: TemplateElement[] = [
    fieldElement('table_1', 'CommonHeader', headerDef, 15, 8, 180, 23),
    textElement('text_1', 15, 36, 180, 9, '员工入职登记表', {
      fontFamily: '宋体',
      fontSizePt: 16,
      fontWeight: 'bold',
      textAlign: 'center'
    }),
    dividerElement('divider_1', 15, 47, 180),
    labelText('text_2', 54, '员工姓名'),
    fieldElement('field_1', 'employeeName', fields.employeeName, 60, 54, 120, 7.2),
    labelText('text_3', 63.6, '证件号码'),
    fieldElement('field_2', 'idNumber', fields.idNumber, 60, 63.6, 120, 7.2),
    labelText('text_4', 73.2, '入职日期'),
    fieldElement('field_3', 'hireDate', fields.hireDate, 60, 73.2, 120, 7.2),
    labelText('text_5', 82.8, '所属部门'),
    fieldElement('field_4', 'department', fields.department, 60, 82.8, 120, 7.2),
    labelText('text_6', 92.4, '岗位'),
    fieldElement('field_5', 'position', fields.position, 60, 92.4, 120, 7.2),
    labelText('text_7', 102, '学历'),
    fieldElement('field_6', 'education', fields.education, 60, 102, 120, 7.2),
    labelText('text_8', 111.6, '是否缴纳社保'),
    fieldElement('field_7', 'hasInsurance', fields.hasInsurance, 60, 111.6, 120, 7.2),
    labelText('text_9', 121.2, '备注'),
    fieldElement('field_8', 'remark', fields.remark, 60, 121.2, 120, 12),
    textElement('text_10', 15, 137, 180, 6, '工作经历', {
      fontFamily: '宋体',
      fontSizePt: 11,
      fontWeight: 'bold'
    }),
    fieldElement('table_2', 'workHistory', fields.workHistory, 15, 144, 180, 30)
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
          id: 'educationRule',
          name: '学历提示',
          enabled: true,
          when: { field: 'education', op: 'eq', value: '本科' },
          then: [{ action: 'setValue', field: 'remark', value: '需提供学位证' }]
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

function buildInspectionTemplate(): TemplateRecord {
  const headerDef = buildCommonHeaderFieldDef('CommonHeader', {
    filler: 'Filler',
    dept: 'Dept',
    fillDate: 'FillDate',
    formNo: 'FormNo'
  })
  const fields: Record<string, FieldDef> = {
    CommonHeader: headerDef,
    ...headerFieldDefs({ filler: 202, dept: 203, fillDate: 204, formNo: 205 }),
    deviceName: {
      name: 'deviceName',
      fieldId: 207,
      describe: '设备名称',
      controlType: 'text',
      widget: 'text',
      editable: true,
      required: true
    },
    deviceNo: {
      name: 'deviceNo',
      fieldId: 208,
      describe: '设备编号',
      controlType: 'text',
      widget: 'text',
      editable: true
    },
    inspectDate: {
      name: 'inspectDate',
      fieldId: 209,
      describe: '巡检日期',
      controlType: 'date',
      widget: 'date',
      dateFormat: 'YYYY-MM-DD',
      editable: true
    },
    inspector: {
      name: 'inspector',
      fieldId: 210,
      describe: '巡检人',
      controlType: 'text',
      widget: 'text',
      editable: true
    },
    isAbnormal: {
      name: 'isAbnormal',
      fieldId: 211,
      describe: '是否异常',
      controlType: 'checkGroup',
      widget: 'checkGroup',
      bindLabel: '是|否',
      codes: ['1', '0'],
      checkGroupNumber: 2,
      checkMultiple: false,
      checkedChar: '☑',
      uncheckedChar: '☐',
      editable: true
    },
    inspectResult: {
      name: 'inspectResult',
      fieldId: 212,
      describe: '巡检结论',
      controlType: 'text',
      widget: 'text',
      editable: true
    },
    abnormalNote: {
      name: 'abnormalNote',
      fieldId: 213,
      describe: '异常说明',
      controlType: 'textarea',
      widget: 'textarea',
      rows: 3,
      editable: true
    },
    inspectBarcode: {
      name: 'inspectBarcode',
      fieldId: 214,
      describe: '设备条码',
      controlType: 'barcode',
      widget: 'barcode',
      content: '1234567890',
      format: 'CODE128',
      showText: true,
      editable: true
    },
    inspectQr: {
      name: 'inspectQr',
      fieldId: 215,
      describe: '设备二维码',
      controlType: 'qrcode',
      widget: 'qrcode',
      content: 'EQUIP-DEMO-001',
      format: 'QR',
      errorCorrection: 'M',
      editable: true
    },
    devicePhoto: {
      name: 'devicePhoto',
      fieldId: 216,
      describe: '设备照片',
      controlType: 'image',
      widget: 'image',
      src: '',
      fit: 'contain',
      alt: '设备照片',
      editable: true
    },
    inspectTable: tableField('inspectTable', '巡检明细', 3, 3, ['巡检项目', '检查结果', '备注'])
  }

  const elements: TemplateElement[] = [
    fieldElement('table_1', 'CommonHeader', headerDef, 15, 8, 180, 23),
    textElement('text_1', 15, 36, 180, 9, '设备巡检记录表', {
      fontFamily: '宋体',
      fontSizePt: 16,
      fontWeight: 'bold',
      textAlign: 'center'
    }),
    labelText('text_2', 50, '设备名称'),
    fieldElement('field_1', 'deviceName', fields.deviceName, 60, 50, 120, 7.2),
    labelText('text_3', 59.6, '设备编号'),
    fieldElement('field_2', 'deviceNo', fields.deviceNo, 60, 59.6, 120, 7.2),
    labelText('text_4', 69.2, '巡检日期'),
    fieldElement('field_3', 'inspectDate', fields.inspectDate, 60, 69.2, 120, 7.2),
    labelText('text_5', 78.8, '巡检人'),
    fieldElement('field_4', 'inspector', fields.inspector, 60, 78.8, 120, 7.2),
    labelText('text_6', 88.4, '是否异常'),
    fieldElement('field_5', 'isAbnormal', fields.isAbnormal, 60, 88.4, 120, 7.2),
    labelText('text_7', 98, '巡检结论'),
    fieldElement('field_6', 'inspectResult', fields.inspectResult, 60, 98, 120, 7.2),
    labelText('text_8', 107.6, '异常说明'),
    fieldElement('field_7', 'abnormalNote', fields.abnormalNote, 60, 107.6, 120, 12),
    fieldElement('field_8', 'inspectBarcode', fields.inspectBarcode, 15, 126, 80, 20),
    fieldElement('field_9', 'inspectQr', fields.inspectQr, 105, 124, 28, 28),
    fieldElement('field_10', 'devicePhoto', fields.devicePhoto, 145, 122, 50, 32),
    fieldElement('table_2', 'inspectTable', fields.inspectTable, 15, 162, 180, 30)
  ]

  const templateJson: FormTemplate = {
    schemaVersion: 1,
    templateId: 2,
    categoryId: 2,
    name: '设备巡检记录表',
    page: { ...A4_PAGE },
    elements,
    fields,
    logic: {
      rules: [
        {
          id: 'abnormalRule',
          name: '异常判定',
          enabled: true,
          when: { field: 'isAbnormal', op: 'eq', value: '1' },
          then: [{ action: 'setValue', field: 'inspectResult', value: '异常' }],
          else: [{ action: 'setValue', field: 'inspectResult', value: '正常' }]
        }
      ]
    }
  }

  return {
    templateId: 2,
    categoryId: 2,
    name: '设备巡检记录表',
    templateVersion: 1,
    templateJson,
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
}

function buildFollowUpTemplate(): TemplateRecord {
  const headerDef = buildCommonHeaderFieldDef('CommonHeader', {
    filler: 'Filler',
    dept: 'Dept',
    fillDate: 'FillDate',
    formNo: 'FormNo'
  })
  const fields: Record<string, FieldDef> = {
    CommonHeader: headerDef,
    ...headerFieldDefs({ filler: 302, dept: 303, fillDate: 304, formNo: 305 }),
    customerName: {
      name: 'customerName',
      fieldId: 307,
      describe: '客户姓名',
      controlType: 'text',
      widget: 'text',
      editable: true,
      required: true
    },
    contactDate: {
      name: 'contactDate',
      fieldId: 308,
      describe: '回访日期',
      controlType: 'date',
      widget: 'date',
      dateFormat: 'YYYY-MM-DD',
      editable: true
    },
    followUpMethod: {
      name: 'followUpMethod',
      fieldId: 309,
      describe: '回访方式',
      controlType: 'select',
      widget: 'select',
      bindLabel: '电话|上门|线上',
      codes: ['电话', '上门', '线上'],
      checkGroupNumber: 3,
      editable: true
    },
    satisfaction: {
      name: 'satisfaction',
      fieldId: 310,
      describe: '满意度',
      controlType: 'checkGroup',
      widget: 'checkGroup',
      bindLabel: '满意|一般|不满意',
      codes: ['满意', '一般', '不满意'],
      checkGroupNumber: 3,
      checkMultiple: false,
      checkedChar: '☑',
      uncheckedChar: '☐',
      editable: true
    },
    isResolved: {
      name: 'isResolved',
      fieldId: 311,
      describe: '是否解决',
      controlType: 'check',
      widget: 'check',
      checkedChar: '☑',
      uncheckedChar: '☐',
      editable: true
    },
    feedback: {
      name: 'feedback',
      fieldId: 312,
      describe: '回访记录',
      controlType: 'textarea',
      widget: 'textarea',
      rows: 4,
      editable: true
    },
    remark: {
      name: 'remark',
      fieldId: 313,
      describe: '备注',
      controlType: 'textarea',
      widget: 'textarea',
      rows: 2,
      editable: true
    }
  }

  const elements: TemplateElement[] = [
    fieldElement('table_1', 'CommonHeader', headerDef, 15, 8, 180, 23),
    textElement('text_1', 15, 36, 180, 9, '客户回访记录单', {
      fontFamily: '宋体',
      fontSizePt: 16,
      fontWeight: 'bold',
      textAlign: 'center'
    }),
    labelText('text_2', 50, '客户姓名'),
    fieldElement('field_1', 'customerName', fields.customerName, 60, 50, 120, 7.2),
    labelText('text_3', 59.6, '回访日期'),
    fieldElement('field_2', 'contactDate', fields.contactDate, 60, 59.6, 120, 7.2),
    labelText('text_4', 69.2, '回访方式'),
    fieldElement('field_3', 'followUpMethod', fields.followUpMethod, 60, 69.2, 120, 7.2),
    labelText('text_5', 78.8, '满意度'),
    fieldElement('field_4', 'satisfaction', fields.satisfaction, 60, 78.8, 120, 7.2),
    labelText('text_6', 88.4, '是否解决'),
    fieldElement('field_5', 'isResolved', fields.isResolved, 60, 88.4, 120, 7.2),
    labelText('text_7', 98, '回访记录'),
    fieldElement('field_6', 'feedback', fields.feedback, 60, 98, 120, 14),
    labelText('text_8', 116, '备注'),
    fieldElement('field_7', 'remark', fields.remark, 60, 116, 120, 10)
  ]

  const templateJson: FormTemplate = {
    schemaVersion: 1,
    templateId: 3,
    categoryId: 3,
    name: '客户回访记录单',
    page: { ...A4_PAGE },
    elements,
    fields,
    logic: {
      rules: [
        {
          id: 'satisfiedRule',
          name: '满意度判定',
          enabled: true,
          when: { field: 'satisfaction', op: 'eq', value: '满意' },
          then: [{ action: 'setValue', field: 'isResolved', value: '1' }],
          else: [{ action: 'setValue', field: 'isResolved', value: '0' }]
        }
      ]
    }
  }

  return {
    templateId: 3,
    categoryId: 3,
    name: '客户回访记录单',
    templateVersion: 1,
    templateJson,
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
}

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
