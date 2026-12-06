/** cordis.patch.yml 的 id，也是 host / client 的 `export const name`。 */
export const PLUGIN_ID = 'plugin-template'

/** 页签类型 id。keyed seat 的 key 必须与它相同。 */
export const TAB_ID = 'plugin-template'

/** `openTab` 用的 kind。与 TAB_ID 相同，避免类型和槽对不上。 */
export const TAB_KIND = 'plugin-template'

/** 开始页卡片、页签标题、输入框左侧芯片共用这一句。 */
export const TAB_LABEL = '空白页'

/** 开始页 guide 排序。官方 builtin 用 10/20…，第三方排在后面。 */
export const TAB_GUIDE_ORDER = 99
