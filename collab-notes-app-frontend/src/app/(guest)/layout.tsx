import { GuestOnly } from '@/components/layout/route-guards'

/** Rotas só para quem não entrou (login, cadastro): com sessão, o app. */
export default function GuestLayout({ children }: LayoutProps<'/'>) {
  return <GuestOnly>{children}</GuestOnly>
}
