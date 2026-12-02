/** The app's main script name in a fetched index.html, e.g. "index-AbC123.js". */
const buildOf = (s: string) => s.match(/index-[A-Za-z0-9_-]+\.js/)?.[0] ?? ''
/** True when the served index.html points to a different main script than the one running (a new version is out). */
export const newerBuild = (html: string, currentSrc: string) => { const b = buildOf(html); return !!b && b !== buildOf(currentSrc) }
/** Name of the newer build in the fetched html ('' when none), so a reload can be tried once per build. */
export const targetBuild = (html: string, currentSrc: string) => newerBuild(html, currentSrc) ? buildOf(html) : ''
/**
 * What to do about a new build: reload silently only when nothing is open and this build was not already tried
 * (a cache serving old html would otherwise reload forever); otherwise offer a "Tải lại" button.
 */
export const updateAction = (target: string, busy: boolean, triedFor: string | null): 'none' | 'reload' | 'offer' =>
  !target ? 'none' : busy || triedFor === target ? 'offer' : 'reload'
/** Firebase is finishing a Google sign-in by redirect: a reload now could drop the result. */
export const signingIn = (keys: string[]) => keys.some(k => k.startsWith('firebase:pendingRedirect'))
/** Text typed somewhere (a quick-add box, a Gmail to add) that a reload would lose; search boxes do not count. */
const TEXT = new Set(['text', 'email', 'tel', 'url', 'number', 'textarea'])
export const hasDraft = (fields: { type: string; value: string }[]) => fields.some(f => TEXT.has(f.type) && f.value.trim() !== '')
