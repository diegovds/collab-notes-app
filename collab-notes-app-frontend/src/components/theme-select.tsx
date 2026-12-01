'use client'

import { Segmented, type SegmentOption } from '@/components/ui/segmented'
import { useTheme } from '@/hooks/use-theme'
import type { ThemePreference } from '@/lib/theme'

const OPTIONS: SegmentOption<ThemePreference>[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
]

/**
 * Escolha do tema (fora do handoff, que só define os dois temas), no
 * cartão "Aparência" do Perfil. Troca na hora, sem salvar.
 */
export function ThemeSelect() {
  const { preference, setPreference } = useTheme()
  return (
    <Segmented
      label="Tema"
      options={OPTIONS}
      value={preference}
      onChange={setPreference}
    />
  )
}
