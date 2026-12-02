/** The app's main script name in a fetched index.html, e.g. "index-AbC123.js". */
const buildOf = (s: string) => s.match(/index-[A-Za-z0-9_-]+\.js/)?.[0] ?? ''
/** True when the served index.html points to a different main script than the one running (a new version is out). */
export const newerBuild = (html: string, currentSrc: string) => { const b = buildOf(html); return !!b && b !== buildOf(currentSrc) }
