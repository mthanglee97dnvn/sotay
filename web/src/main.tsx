import { render } from 'preact'
import './styles.css'
import { App } from './ui/App'
import { watchTheme } from './theme'
import { startAutoUpdate } from './ui/autoUpdate'

watchTheme()
startAutoUpdate()

render(<App />, document.getElementById('app')!)
