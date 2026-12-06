import { createRoot } from 'react-dom/client'
import { WorkbenchPage } from '../workbench/page.tsx'
import './showcase.css'
import { V2Lab } from './v2-lab.tsx'
import { ResourceWorkbenchExample } from '../resources/page.tsx'
import { RequestResultsExample } from '../request-results/page.tsx'
import { ToolResultCard } from '../tool-card/page.tsx'
import { LifecycleExample } from '../lifecycle/page.tsx'
import { FrameExample } from '../iframe/page.tsx'
const root = createRoot(document.getElementById('app')!)
const demo = new URLSearchParams(location.search).get('demo')
document.body.dataset.demo = demo ?? 'workbench'
root.render(demo === 'v2' ? <V2Lab /> : demo === 'resource' ? <ResourceWorkbenchExample /> : demo === 'request' ? <RequestResultsExample /> : demo === 'card' ? <ToolResultCard /> : demo === 'lifecycle' ? <LifecycleExample /> : demo === 'iframe' ? <FrameExample /> : <WorkbenchPage />)
document.getElementById('theme')!.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark'
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
})
Object.assign(window, { __dpkShowcase: { unmount: () => root.unmount() } })
