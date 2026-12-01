export class AppError extends Error {
  /**
   * `reason` (opcional): código estável para o front decidir o que fazer
   * quando a mensagem sozinha não basta (ex.: 'password_changed' no refresh)
   */
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly reason?: string,
  ) {
    super(message)
    this.name = 'AppError'
  }
}
