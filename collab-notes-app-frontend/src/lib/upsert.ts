/**
 * Troca um item de uma lista em cache pelo id, ou o inclui no fim. Usado por
 * quem acrescenta à lista (criar página, adicionar membro) e pelos eventos
 * do workspace: o evento da própria ação pode chegar antes da resposta da
 * API, e o item não pode aparecer duas vezes.
 */
export function upsert<T>(
  list: T[] | undefined,
  item: T,
  id: (value: T) => string,
): T[] | undefined {
  if (!list) return list
  const index = list.findIndex((value) => id(value) === id(item))
  if (index === -1) return [...list, item]
  return list.map((value, i) => (i === index ? item : value))
}
