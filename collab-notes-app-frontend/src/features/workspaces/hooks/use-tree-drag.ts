import {
  type DragEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  besidePosition,
  endPosition,
  invalidTargets,
  useMovePage,
} from '@/hooks/use-move-page'
import type { PageTree, TreePage } from '@/hooks/use-page-tree'

/** Onde a página cai: antes ou depois da linha (irmã) ou dentro dela. */
export type DropSide = 'before' | 'inside' | 'after'

const NONE: ReadonlySet<string> = new Set()
// Segurar em cima de uma página fechada por esse tempo a abre
const EXPAND_AFTER_MS = 700

// Arrastar só com mouse: no toque, o caminho é "Mover para…" (brief, T4)
const FINE_POINTER = '(hover: hover) and (pointer: fine)'
const subscribePointer = (onChange: () => void) => {
  const query = window.matchMedia(FINE_POINTER)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** O "fantasma" que segue o mouse (2d): ícone e título num cartão. */
function setGhost(event: DragEvent, page: TreePage) {
  const ghost = document.createElement('div')
  ghost.textContent = `${page.icon ? `${page.icon} ` : ''}${page.title}`
  Object.assign(ghost.style, {
    position: 'fixed',
    top: '-1000px',
    left: '0',
    padding: '6px 10px',
    borderRadius: '7px',
    background: 'var(--surface)',
    border: '1px solid var(--line)',
    boxShadow: '0 10px 24px rgba(0,0,0,.2)',
    color: 'var(--fg)',
    fontSize: '13.5px',
    whiteSpace: 'nowrap',
  })
  document.body.append(ghost)
  event.dataTransfer.setDragImage(ghost, 12, 14)
  // O navegador tira a "foto" na hora; depois o elemento pode sair
  setTimeout(() => ghost.remove(), 0)
}

function sideAt(event: DragEvent<HTMLElement>): DropSide {
  const rect = event.currentTarget.getBoundingClientRect()
  const y = (event.clientY - rect.top) / rect.height
  return y < 0.25 ? 'before' : y > 0.75 ? 'after' : 'inside'
}

/**
 * Arrastar páginas na árvore (T4, handoff 2d; só no desktop): soltar no
 * meio de uma linha põe a página dentro dela (no fim das subpáginas); na
 * borda de cima ou de baixo, antes ou depois dela, como irmã. A própria
 * página e as subpáginas dela são inválidas durante todo o arrasto.
 */
export function useTreeDrag(
  workspaceId: string,
  tree: PageTree | undefined,
  { expand }: { expand: (pageId: string) => void },
) {
  const move = useMovePage(workspaceId)
  const enabled = useSyncExternalStore(
    subscribePointer,
    () => window.matchMedia(FINE_POINTER).matches,
    () => false,
  )
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [over, setOver] = useState<{ id: string; side: DropSide } | null>(null)
  const expandTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const invalid = useMemo(
    () => (draggingId && tree ? invalidTargets(tree, draggingId) : NONE),
    [draggingId, tree],
  )

  const reset = () => {
    clearTimeout(expandTimer.current)
    setDraggingId(null)
    setOver(null)
  }

  const drop = (target: TreePage, side: DropSide) => {
    const page = draggingId && tree?.get(draggingId)
    if (!page || !tree || invalid.has(target.id)) return
    if (side === 'inside') {
      expand(target.id)
      move.mutate({
        page,
        parentId: target.id,
        position: endPosition(tree, target.id, page.id),
      })
      return
    }
    // Soltar ao lado de onde ela já está não muda nada
    const siblings = target.parentId
      ? tree.childrenOf(target.parentId)
      : tree.roots
    const index = siblings.findIndex((sibling) => sibling.id === target.id)
    const neighbor = siblings[side === 'before' ? index - 1 : index + 1]
    if (neighbor?.id === page.id) return
    move.mutate({
      page,
      parentId: target.parentId,
      position: besidePosition(tree, target, side, page.id),
    })
  }

  return {
    draggingId,
    over,
    isInvalid: (pageId: string) => invalid.has(pageId),
    /** As props de arrasto de uma linha (vazias no toque ou sem permissão) */
    rowProps: (page: TreePage) =>
      enabled
        ? {
            draggable: true,
            onDragStart: (event: DragEvent<HTMLElement>) => {
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('text/plain', page.title)
              setGhost(event, page)
              setDraggingId(page.id)
            },
            onDragEnd: reset,
            onDragOver: (event: DragEvent<HTMLElement>) => {
              if (!draggingId || invalid.has(page.id)) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              const side = sideAt(event)
              if (over?.id === page.id && over.side === side) return
              setOver({ id: page.id, side })
              clearTimeout(expandTimer.current)
              if (side === 'inside') {
                expandTimer.current = setTimeout(
                  () => expand(page.id),
                  EXPAND_AFTER_MS,
                )
              }
            },
            onDragLeave: (event: DragEvent<HTMLElement>) => {
              // Passar por cima dos filhos da linha também dispara o leave
              if (event.currentTarget.contains(event.relatedTarget as Node))
                return
              clearTimeout(expandTimer.current)
              setOver((current) => (current?.id === page.id ? null : current))
            },
            onDrop: (event: DragEvent<HTMLElement>) => {
              event.preventDefault()
              const side = sideAt(event)
              reset()
              drop(page, side)
            },
          }
        : {},
  }
}

export type TreeDrag = ReturnType<typeof useTreeDrag>
