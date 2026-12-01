import { describe, expect, it } from 'vitest'
import { besidePosition, endPosition, invalidTargets } from './use-move-page'
import { buildTree, type TreePage } from './use-page-tree'

const page = (
  id: string,
  parentId: string | null,
  position: number,
): TreePage => ({
  id,
  parentId,
  position,
  workspaceId: 'ws',
  title: id,
  icon: null,
  createdBy: null,
  archivedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
})

// roadmap (0)
//   q1 (0)
//     risks (0)
//   q2 (1)
// notes (1)
// onboarding (2.5)
const tree = buildTree([
  page('roadmap', null, 0),
  page('notes', null, 1),
  page('onboarding', null, 2.5),
  page('q1', 'roadmap', 0),
  page('q2', 'roadmap', 1),
  page('risks', 'q1', 0),
])

describe('endPosition', () => {
  it('goes after the last sibling', () => {
    expect(endPosition(tree, null, 'risks')).toBe(3.5)
    expect(endPosition(tree, 'roadmap', 'notes')).toBe(2)
  })

  it('starts at 0 inside a page with no subpages', () => {
    expect(endPosition(tree, 'notes', 'q2')).toBe(0)
  })

  it('ignores the page being moved', () => {
    // q2 é a última de roadmap: mover para o fim do mesmo pai não sobe a conta
    expect(endPosition(tree, 'roadmap', 'q2')).toBe(1)
  })
})

describe('besidePosition', () => {
  const notes = tree.get('notes') as TreePage

  it('lands halfway between two siblings', () => {
    expect(besidePosition(tree, notes, 'before', 'q2')).toBe(0.5)
    expect(besidePosition(tree, notes, 'after', 'q2')).toBe(1.75)
  })

  it('steps one past the edge when there is no neighbor', () => {
    const roadmap = tree.get('roadmap') as TreePage
    const onboarding = tree.get('onboarding') as TreePage
    expect(besidePosition(tree, roadmap, 'before', 'q2')).toBe(-1)
    expect(besidePosition(tree, onboarding, 'after', 'q2')).toBe(3.5)
  })

  it('skips the page being moved when it is the neighbor', () => {
    // Mover "notes" para depois de "roadmap": sem notes, a vizinha seguinte
    // de roadmap é onboarding (0 e 2,5)
    const roadmap = tree.get('roadmap') as TreePage
    expect(besidePosition(tree, roadmap, 'after', 'notes')).toBe(1.25)
  })
})

describe('invalidTargets', () => {
  it('is the page and all its subpages', () => {
    expect([...invalidTargets(tree, 'roadmap')].sort()).toEqual(
      ['q1', 'q2', 'risks', 'roadmap'].sort(),
    )
  })

  it('is just the page when it has no subpages', () => {
    expect([...invalidTargets(tree, 'notes')]).toEqual(['notes'])
  })
})

describe('buildTree', () => {
  it('sorts siblings by position and lists ancestors from the root', () => {
    expect(tree.roots.map((p) => p.id)).toEqual([
      'roadmap',
      'notes',
      'onboarding',
    ])
    expect(tree.ancestorsOf('risks').map((p) => p.id)).toEqual([
      'roadmap',
      'q1',
    ])
  })

  it('shows a page whose parent is missing at the root instead of dropping it', () => {
    const orphanTree = buildTree([page('orphan', 'gone', 0)])
    expect(orphanTree.roots.map((p) => p.id)).toEqual(['orphan'])
  })
})
