/**
 * Tema da interface: a pessoa escolhe Sistema (padrão), Claro ou Escuro. A
 * escolha fica neste navegador (localStorage, vale para todas as abas) e o
 * tema resolvido vai para `<html data-theme="light|dark">`, que o
 * globals.css usa para trocar os tokens.
 *
 * O servidor não sabe a escolha (está no localStorage), então o
 * THEME_SCRIPT roda no <head> antes da primeira pintura e aplica o tema
 * (sem piscar o tema errado). Ele também acompanha, sem React:
 * - o tema do sistema mudando, quando a escolha é Sistema;
 * - a escolha feita em outra aba (evento `storage`).
 */

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'collab-notes:theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

/** Avisa os hooks desta aba (o `storage` só chega às outras) */
const CHANGE_EVENT = 'collab-notes:theme-change'

/*
 * O mesmo que applyTheme, como texto: roda antes do React e de qualquer
 * módulo. Mudou um, mude o outro.
 */
export const THEME_SCRIPT = `(function(){function a(){var p=null;try{p=localStorage.getItem(${JSON.stringify(KEY)})}catch(e){}var d=p==="dark"||(p!=="light"&&matchMedia(${JSON.stringify(DARK_QUERY)}).matches);var r=document.documentElement;r.setAttribute("data-theme",d?"dark":"light");r.style.colorScheme=d?"dark":"light"}a();try{matchMedia(${JSON.stringify(DARK_QUERY)}).addEventListener("change",a)}catch(e){}addEventListener("storage",a)})()`

export function getThemePreference(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system' // storage bloqueado: segue o sistema
  }
}

export function getResolvedTheme(): ResolvedTheme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function applyTheme() {
  const preference = getThemePreference()
  const dark =
    preference === 'dark' ||
    (preference === 'system' && matchMedia(DARK_QUERY).matches)
  const root = document.documentElement
  root.dataset.theme = dark ? 'dark' : 'light'
  root.style.colorScheme = dark ? 'dark' : 'light'
}

export function setThemePreference(preference: ThemePreference) {
  try {
    // Sistema é o padrão: sem nada gravado
    if (preference === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, preference)
  } catch {}
  applyTheme()
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/**
 * Para useSyncExternalStore: avisa quando a escolha ou o tema resolvido
 * mudam (nesta aba, em outra aba ou no sistema).
 */
export function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    observer.disconnect()
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}
