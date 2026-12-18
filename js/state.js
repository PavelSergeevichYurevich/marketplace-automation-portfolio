import { prepare, replaceSource } from './adapters.js'
import { calculate } from './core.js'
import { missing } from './validation.js'

export class Session {
  constructor() {
    this.reset()
  }
  reset() {
    this.mode = 0
    this.scenario = 0
    this.sources = []
    this.report = null
  }
  load() {
    this.sources = prepare(this.mode, this.scenario)
    this.report = null
  }
  choose(mode, scenario) {
    const loaded = this.sources.length
    const recalc = this.report
    this.mode = mode
    this.scenario = scenario
    if (loaded) this.load()
    if (recalc && !missing(this.sources).length) this.run()
  }
  replace() {
    replaceSource(this.sources)
    this.scenario = 6
  }
  run() {
    this.report = calculate(this.sources)
  }
}
