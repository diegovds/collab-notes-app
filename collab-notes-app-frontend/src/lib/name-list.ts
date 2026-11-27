const conjunction = new Intl.ListFormat('pt-BR', {
  style: 'long',
  type: 'conjunction',
})

/**
 * Nomes numa frase, como no handoff: "Riscos e Métricas do trimestre";
 * com mais de `max`, os primeiros e o resto contado ("Semana 44, Semana 45,
 * Semana 46 e mais 3").
 */
export function nameList(names: string[], max = 3) {
  if (names.length <= max) return conjunction.format(names)
  return `${names.slice(0, max).join(', ')} e mais ${names.length - max}`
}
