import { render } from 'preact'
import './styles.css'
import { App } from './ui/App'
import { watchTheme } from './theme'
import { startAutoUpdate } from './ui/autoUpdate'
import { runSplash } from './ui/splash'

watchTheme()
startAutoUpdate()

render(<App />, document.getElementById('app')!)
runSplash()
