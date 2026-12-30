export class DesignerDataError extends Error {
  code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'DesignerDataError'
    this.code = code
  }
}
