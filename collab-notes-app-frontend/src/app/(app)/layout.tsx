import { RequireSession } from '@/components/layout/route-guards'

/** Rotas que exigem sessão (boas-vindas, workspaces…): sem ela, o login. */
export default function AppLayout({ children }: LayoutProps<'/'>) {
  return <RequireSession>{children}</RequireSession>
}
