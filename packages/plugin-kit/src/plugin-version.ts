declare const __PLUGIN_VERSION__: string

/** Build injects package.json version; source without a bundler define falls back to `dev`. */
export function pluginVersion(): string {
  return typeof __PLUGIN_VERSION__ === 'string' && __PLUGIN_VERSION__ ? __PLUGIN_VERSION__ : 'dev'
}
