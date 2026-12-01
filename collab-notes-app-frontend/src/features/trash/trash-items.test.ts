import { describe, expect, it } from 'vitest'
import { type ArchivedPage, groupTrash } from './trash-items'

const ARCHIVED_AT = '2026-11-20T10:00:00.000Z'
const EARLIER = '2026-11-18T10:00:00.000Z'

const page = (
  id: string,
  parentId: string | null,
  archivedAt = ARCHIVED_AT,
  position = 0,
): ArchivedPage => ({
  id,
  parentId,
  archivedAt,
  position,
  workspaceId: 'ws',
  title: id,
  icon: null,
  createdBy: null,
  createdAt: `2026-01-01T00:00:0${position}.000Z`,
  updatedAt: ARCHIVED_AT,
})

const ids = (pages: ArchivedPage[]) => pages.map((p) => p.id)

describe('groupTrash', () => {
  it('puts subpages archived with the parent under "archived together"', () => {
    const items = groupTrash([
      page('roadmap', null),
      page('q1', 'roadmap', ARCHIVED_AT, 0),
      page('q1-risks', 'q1', ARCHIVED_AT, 0),
      page('q2', 'roadmap', ARCHIVED_AT, 1),
    ])
    expect(items).toHaveLength(1)
    expect(items[0].page.id).toBe('roadmap')
    // Na ordem da árvore: q1, a subpágina dela, depois q2
    expect(ids(items[0].together)).toEqual(['q1', 'q1-risks', 'q2'])
    expect(items[0].parentInTrash).toBe(false)
  })

  it('keeps a subpage archived earlier as its own item, flagged as parent in trash', () => {
    const items = groupTrash([
      page('roadmap', null),
      page('old-note', 'roadmap', EARLIER),
    ])
    expect(items.map((item) => item.page.id)).toEqual(['roadmap', 'old-note'])
    expect(items[0].together).toEqual([])
    expect(items[1].parentInTrash).toBe(true)
  })

  it('does not flag a page whose parent is still in the tree', () => {
    const [item] = groupTrash([page('note', 'active-parent')])
    expect(item.parentInTrash).toBe(false)
  })

  it('breaks position ties by creation date', () => {
    const first = {
      ...page('b', 'root'),
      createdAt: '2026-01-01T00:00:01.000Z',
    }
    const second = {
      ...page('a', 'root'),
      createdAt: '2026-01-01T00:00:02.000Z',
    }
    const [item] = groupTrash([page('root', null), second, first])
    expect(ids(item.together)).toEqual(['b', 'a'])
  })
})
