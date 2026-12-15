/**
 * Quantos caracteres tem um texto (o de `extractPlainText`), contando cada
 * emoji ou letra como um só: pontos de código, não unidades UTF-16. Vai em
 * `page_snapshots.text_length`, para o Histórico mostrar quanto mudou.
 */
export function countCharacters(text: string) {
  return Array.from(text).length
}
