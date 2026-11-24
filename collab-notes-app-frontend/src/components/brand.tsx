/** Marca do produto: monograma "CN" em Space Mono + nome. */
export function Brand() {
  return (
    <span className="flex items-center gap-2.5 text-[15px] font-bold tracking-[-0.01em]">
      <span
        aria-hidden="true"
        className="bg-fg text-bg grid size-6 place-items-center rounded-md font-mono text-[9.5px] font-bold"
      >
        CN
      </span>
      Collab Notes
    </span>
  )
}
