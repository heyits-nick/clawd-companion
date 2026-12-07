import type { Register, EngineInterface } from 'claude-code'

// Everything goes to the critter on this machine only; nothing leaves 127.0.0.1.
const URL = 'http://127.0.0.1:47321/event'

let toolSeen = false
let lastLimits = ''

// Fire and forget: the critter being closed must never slow Claude down.
function send($: EngineInterface, body: Record<string, unknown>) {
  const work = (async () => {
    const [id, cwd] = await Promise.all([$.session.id(), $.session.cwd()])
    await $.http.fetch(URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...body, session: { id, cwd } }),
      timeoutMs: 1500,
    })
  })().catch(() => {})
  $.session.waitUntil(work)
}

export const register: Register = on => {
  on('session.state', ($, e, next) => {
    send($, { t: 'state', status: e.status, waitingFor: e.waitingFor })
    return next(e)
  })

  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) { toolSeen = false; send($, { t: 'turn_start' }) }
    return next(e)
  })

  on('tool.call', ($, e, next) => {
    if (e.tool === 'AskUserQuestion') send($, { t: 'question' })
    else if (!toolSeen) { toolSeen = true; send($, { t: 'tool' }) }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', ($, e, next) => {
    if (e.agentId === undefined) send($, { t: 'turn_complete', reason: e.reason, durationMs: e.durationMs })
    return next(e)
  })

  on('agent.report', ($, e, next) => {
    send($, { t: 'agent_done', agent: e.subagentType })
    return next(e)
  }).catch(($, e, next) => next(e))

  on('session.compact', ($, e, next) => {
    if (e.trigger !== 'precompute' && e.agentId === undefined) send($, { t: 'compact', trigger: e.trigger })
    return next(e)
  }).catch(($, e, next) => next(e))

  // A session that ends while busy must not leave the critter working forever.
  on('session.end', ($, e, next) => {
    send($, { t: 'state', status: 'idle' })
    return next(e)
  })

  on('session.measure', ($, e, next) => {
    const limits = e.rateLimits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt }))
    const key = JSON.stringify(limits)
    if (limits.length && key !== lastLimits) { lastLimits = key; send($, { t: 'measure', rateLimits: limits }) }
    return next(e)
  })
}
