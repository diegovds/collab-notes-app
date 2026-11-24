import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

describe('CRDT convergence', () => {
  it('merges concurrent offline edits into the same result', () => {
    const base = new Y.Doc()
    base.getText('t').insert(0, 'viagem para o Rio')

    const ana = new Y.Doc()
    const bruno = new Y.Doc()
    Y.applyUpdate(ana, Y.encodeStateAsUpdate(base))
    Y.applyUpdate(bruno, Y.encodeStateAsUpdate(base))

    // Os dois editam sem conexão
    const anaText = ana.getText('t')
    anaText.insert(anaText.length, ' em março')
    bruno.getText('t').insert(0, 'Nossa ')

    // Reconectam: cada um manda só o que o outro não tem
    const fromAna = Y.encodeStateAsUpdate(ana, Y.encodeStateVector(bruno))
    const fromBruno = Y.encodeStateAsUpdate(bruno, Y.encodeStateVector(ana))
    Y.applyUpdate(bruno, fromAna)
    Y.applyUpdate(ana, fromBruno)

    expect(ana.getText('t').toString()).toBe(bruno.getText('t').toString())
    expect(ana.getText('t').toString()).toBe('Nossa viagem para o Rio em março')
  })
})
