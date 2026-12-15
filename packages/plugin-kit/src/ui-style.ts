import { useInsertionEffect } from 'react'
export const kitCss = `
.dpk-root,.dpk-dialog,.dpk-menu{--dpk-bg:var(--dsw-alias-bg-layer-1,Canvas);--dpk-fg:var(--dsw-alias-label-primary,CanvasText);--dpk-muted:var(--dsw-alias-label-secondary,GrayText);--dpk-line:var(--dsw-alias-border-l3,ButtonBorder);--dpk-accent:var(--dsw-alias-brand-primary,Highlight);color:var(--dpk-fg);font:inherit;font-size:13px;box-sizing:border-box}
.dpk-root{height:100%;min-height:0;min-width:0;display:flex;flex-direction:column;background:var(--dpk-bg)}
.dpk-heading{padding:16px;border-bottom:1px solid var(--dpk-line)}.dpk-heading h2{font-size:16px;margin:0 0 6px}.dpk-muted{color:var(--dpk-muted);line-height:1.6}.dpk-content{padding:16px;min-height:0;min-width:0;overflow:auto;flex:1}.dpk-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}.dpk-toolbar-main{flex:1;min-width:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dpk-field{display:flex;flex-direction:column;gap:6px;min-width:0;margin-bottom:14px}.dpk-field input,.dpk-field textarea{box-sizing:border-box;width:100%;min-width:0}.dpk-error{color:color-mix(in srgb,var(--dsw-alias-state-error-primary,MarkText) 80%,var(--dpk-fg))}.dpk-modal{width:min(560px,100%);padding:0;gap:0}.dpk-dialog{max-width:100%;width:100%;max-height:85vh;overflow:auto;padding:20px;background:var(--dpk-bg);border-radius:12px}.dpk-dialog h2{margin:0 0 12px;font-size:17px}.dpk-dialog-footer{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px}.dpk-status{padding:12px;border:1px solid var(--dpk-line);border-radius:8px;margin:10px 0;overflow-wrap:anywhere}.dpk-status pre{white-space:pre-wrap;max-height:180px;overflow:auto;font:inherit}.dpk-empty{text-align:center;padding:28px 12px}.dpk-select{position:relative;min-width:0}.dpk-select-trigger{display:flex;gap:6px;align-items:center}.dpk-listbox{position:fixed;z-index:1000;max-height:260px;overflow:auto;box-sizing:border-box;background:var(--dpk-bg);color:var(--dpk-fg);border:1px solid var(--dpk-line);border-radius:8px;padding:4px;box-shadow:0 8px 24px color-mix(in srgb,CanvasText 15%,transparent)}.dpk-option{display:block;width:100%;border:0;background:transparent;color:inherit;text-align:left;padding:8px;border-radius:4px;overflow-wrap:anywhere;cursor:pointer}.dpk-option[aria-selected=true],.dpk-option[data-active=true]{background:color-mix(in srgb,var(--dpk-accent) 15%,var(--dpk-bg))}.dpk-option:disabled{opacity:.5;cursor:default}.dpk-select-search{padding:4px}.dpk-split{display:flex;min-width:0;min-height:160px;overflow:hidden}.dpk-split-first,.dpk-split-second{min-width:0;overflow:auto}.dpk-split-second{flex:1}.dpk-divider{width:8px;flex-shrink:0;cursor:col-resize;touch-action:none;background:transparent;border:0;border-inline:1px solid var(--dpk-line)}.dpk-divider:focus-visible{outline:2px solid var(--dpk-accent)}.dpk-split[data-stacked=true]{flex-direction:column;gap:12px}.dpk-split[data-stacked=true]>.dpk-split-first{width:100%!important;max-width:none!important}.dpk-table-wrap{overflow:auto;max-width:100%}.dpk-table{border-collapse:collapse;width:100%;text-align:left}.dpk-table th,.dpk-table td{padding:9px 10px;border-bottom:1px solid var(--dpk-line);overflow-wrap:anywhere;max-width:320px}.dpk-table tr[aria-selected=true]{background:color-mix(in srgb,var(--dpk-accent) 12%,var(--dpk-bg))}.dpk-pagination{display:flex;gap:10px;align-items:center;justify-content:flex-end;flex-wrap:wrap;padding:12px 0}.dpk-tree{list-style:none;padding:0;margin:0}.dpk-tree [role=group]{padding-left:18px;list-style:none}.dpk-tree-row{display:flex;gap:4px;align-items:center;padding:4px;border-radius:5px}.dpk-tree-row[data-selected=true]{background:color-mix(in srgb,var(--dpk-accent) 12%,var(--dpk-bg))}.dpk-tree-label{border:0;background:transparent;color:inherit;text-align:left;flex:1;min-width:0;overflow-wrap:anywhere;cursor:pointer}.dpk-check{display:flex;gap:8px;align-items:center}.dpk-check input{accent-color:var(--dpk-accent)}.dpk-inline{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.dpk-root :focus-visible,.dpk-dialog :focus-visible{outline:2px solid var(--dpk-accent);outline-offset:2px}
.dpk-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--dpk-line);background:var(--dpk-bg);color:var(--dpk-fg);font:inherit;font-size:13px;line-height:1.2;padding:6px 12px;border-radius:8px;cursor:pointer;white-space:nowrap}
.dpk-btn-md{padding:6px 12px}.dpk-btn-sm{padding:3px 8px;font-size:12px}
.dpk-btn-ghost{border-color:transparent;background:transparent}
.dpk-btn-primary{background:var(--dpk-accent);border-color:var(--dpk-accent);color:var(--dsw-alias-label-primary-foreground,ButtonText)}
.dpk-btn-outline{border-color:var(--dpk-line);background:var(--dpk-bg)}
.dpk-btn-toolbar{border-color:transparent;background:transparent;padding:4px 8px}
.dpk-btn:disabled{opacity:.5;cursor:not-allowed}
.dpk-input{box-sizing:border-box;font:inherit;font-size:13px;color:var(--dpk-fg);background:var(--dpk-bg);border:1px solid var(--dpk-line);border-radius:8px;padding:6px 10px;min-width:0}
.dpk-input:focus-visible{outline:2px solid var(--dpk-accent);outline-offset:1px}
.dpk-tooltip{position:relative;display:inline-flex;min-width:0}
.dpk-tooltip-bubble{position:absolute;left:50%;bottom:calc(100% + 6px);transform:translateX(-50%);background:var(--dpk-fg);color:var(--dpk-bg);padding:4px 8px;border-radius:6px;font-size:12px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity 120ms ease-out;z-index:1200}
@media (prefers-reduced-motion:reduce){.dpk-tooltip-bubble{transition:none}}
.dpk-tooltip[data-side=bottom] .dpk-tooltip-bubble{bottom:auto;top:calc(100% + 6px)}
.dpk-tooltip:hover .dpk-tooltip-bubble,.dpk-tooltip:focus-within .dpk-tooltip-bubble{opacity:1}
.dpk-menu-anchor{display:inline-flex;min-width:0}
.dpk-menu{position:fixed;z-index:1200;min-width:180px;max-width:320px;max-height:60vh;overflow:auto;padding:4px;display:flex;flex-direction:column;gap:2px;background:var(--dpk-bg);color:var(--dpk-fg);border:1px solid var(--dpk-line);border-radius:8px;box-shadow:0 8px 24px color-mix(in srgb,CanvasText 15%,transparent)}
.dpk-menu-sub{z-index:1201;max-width:260px}
.dpk-menu-item{display:flex;align-items:center;gap:6px;width:100%;border:0;background:transparent;color:inherit;text-align:left;padding:7px 9px;border-radius:5px;font:inherit;font-size:13px;cursor:pointer}
.dpk-menu-item:hover,.dpk-menu-item[data-active=true]{background:color-mix(in srgb,var(--dpk-accent) 12%,var(--dpk-bg))}
.dpk-menu-item[data-danger=true]{color:var(--dsw-alias-state-error-primary,MarkText)}
.dpk-menu-item:disabled{opacity:.5;cursor:default}
.dpk-menu-separator{height:1px;margin:4px 2px;background:var(--dpk-line)}
.dpk-menu-label{padding:5px 9px;font-size:11px;color:var(--dpk-muted)}
.dpk-modal-root{position:fixed;inset:0;z-index:1000}
.dpk-modal-mask{position:absolute;inset:0;background:color-mix(in srgb,CanvasText 45%,transparent)}
.dpk-modal{position:fixed;z-index:1001;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;max-height:90vh;outline:none}
`
const styles = new WeakMap<Document, { node: HTMLStyleElement; count: number }>()
export function useKitStyles(ownerDocument?: Document) {
  useInsertionEffect(() => {
    const doc = ownerDocument ?? (typeof document === 'undefined' ? undefined : document)
    if (!doc) return
    let row = styles.get(doc)
    if (!row) { const node = doc.createElement('style'); node.dataset.plugin = 'dsh-plugin-kit'; node.textContent = kitCss; doc.head.appendChild(node); row = { node, count: 0 }; styles.set(doc, row) }
    row.count++
    return () => { if (--row.count === 0) { row.node.remove(); styles.delete(doc) } }
  }, [ownerDocument])
}
