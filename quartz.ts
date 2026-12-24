import { compoundResources } from "./quartz/compound/resources"
import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"

const config = await loadQuartzConfig()
config.plugins.emitters.push(compoundResources)
export default config
export const layout = await loadQuartzLayout()
