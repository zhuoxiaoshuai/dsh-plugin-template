import { useEffect, useRef, useState } from 'react'
import { Button, PageShell, StatusBanner } from 'dsh-plugin-kit/ui'
import { createFrameBridge } from '../communication/frame-bridge.ts'
const frameSource = `<html><body>本地 iframe 示例<script>window.addEventListener('message', e => { if(e.source!==parent || e.origin!==parent.location.origin || e.data?.type!=='request')return;const m=e.data;setTimeout(()=>parent.postMessage({type:'reply',requestId:m.requestId,generation:m.generation,value:'回复 '+m.payload},e.origin),m.payload==='slow'?350:20) })</script></body></html>`
export function FrameExample() {
  const [version, setVersion] = useState(0), [message, setMessage] = useState('等待请求'), bridge = useRef<ReturnType<typeof createFrameBridge> | undefined>(undefined), revision = useRef(version)
  revision.current = version
  useEffect(() => { bridge.current = createFrameBridge(window, location.origin); return () => bridge.current?.dispose() }, [])
  const request = async (payload: string) => { const own = revision.current; try { const value = await bridge.current!.request(payload, (v): v is string => typeof v === 'string'); if (own === revision.current) setMessage(value) } catch (e) { if (own === revision.current) setMessage(String(e)) } }
  return <PageShell title="iframe 通信示例"><Button onClick={() => { void request('slow') }}>发送慢请求</Button><Button onClick={() => { setVersion(n => n + 1); setMessage('已更换 iframe') }}>更换 iframe</Button><Button onClick={() => { void request('new') }}>发送新请求</Button><iframe key={version} title="本地通信窗口" srcDoc={frameSource} onLoad={e => { if (e.currentTarget.contentWindow) bridge.current?.attach(e.currentTarget.contentWindow) }} /><StatusBanner message={message} /></PageShell>
}
