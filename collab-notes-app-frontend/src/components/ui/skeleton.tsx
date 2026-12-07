type SkeletonProps = {
  /** Largura e altura do conteúdo que vai aparecer (CSS: '7ch', '1em', 120…) */
  width: string | number
  height?: string | number
  className?: string
}

/**
 * Lugar reservado para um dado que ainda carrega, com as mesmas dimensões
 * dele, para nada pular quando o dado chega (ver CLAUDE.md, Skeletons).
 */
export function Skeleton({
  width,
  height = '1em',
  className = '',
}: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      style={{ width, height }}
      className={`bg-hover inline-block rounded align-middle motion-safe:animate-pulse ${className}`}
    />
  )
}
