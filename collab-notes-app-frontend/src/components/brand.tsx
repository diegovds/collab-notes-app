/**
 * Marca do produto: o cursor de outra pessoa (a barra com a etiqueta do
 * nome, como no editor) e o nome. Uma cor só, a do texto.
 */
export function Brand() {
  return (
    <span className="flex items-center gap-2 text-[15px] font-semibold">
      <svg
        aria-hidden="true"
        viewBox="0 0 20 24"
        className="h-6 w-5 shrink-0 fill-current"
      >
        <rect x="3" y="2" width="11" height="7" rx="2" />
        <rect x="3" y="2" width="2.5" height="20" rx="1" />
      </svg>
      Collab Notes
    </span>
  )
}
