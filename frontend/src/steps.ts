// The fixed 12-star constellation (see CONTRACT.md)
export interface StepDef {
  step: string
  idx: number
  label: string
  short: string
  agent: string
  deps: string[]
  llm: boolean
  /** constellation position (durable lane local space) */
  pos: [number, number, number]
  labelSide: 'top' | 'bottom'
}

export const STEP_DEFS: StepDef[] = [
  { step: 'plan', idx: 1, label: 'Plan the mission', short: 'Plan', agent: 'Planner', deps: [], llm: true, pos: [-7.2, 0.1, 0.0], labelSide: 'bottom' },
  { step: 'scout_1', idx: 2, label: 'Scout angle 1', short: 'Scout 1', agent: 'Scout', deps: ['plan'], llm: true, pos: [-5.5, 1.35, 0.5], labelSide: 'top' },
  { step: 'scout_2', idx: 3, label: 'Scout angle 2', short: 'Scout 2', agent: 'Scout', deps: ['plan'], llm: true, pos: [-5.3, 0.05, -0.5], labelSide: 'bottom' },
  { step: 'scout_3', idx: 4, label: 'Scout angle 3', short: 'Scout 3', agent: 'Scout', deps: ['plan'], llm: true, pos: [-5.5, -1.25, 0.3], labelSide: 'bottom' },
  { step: 'analyze', idx: 5, label: 'Extract knowledge', short: 'Analyze', agent: 'Analyst', deps: ['scout_1', 'scout_2', 'scout_3'], llm: true, pos: [-3.6, 0.45, 0.2], labelSide: 'top' },
  { step: 'graph_query', idx: 6, label: 'Query the graph (Cypher)', short: 'Cypher', agent: 'Cartographer', deps: ['analyze'], llm: false, pos: [-2.0, -0.7, -0.4], labelSide: 'bottom' },
  { step: 'draft', idx: 7, label: 'Write the draft', short: 'Draft', agent: 'Writer', deps: ['graph_query'], llm: true, pos: [-0.4, 0.55, 0.3], labelSide: 'top' },
  { step: 'critique_1', idx: 8, label: 'Critique round 1', short: 'Critique 1', agent: 'Critic', deps: ['draft'], llm: true, pos: [1.2, -0.65, 0.0], labelSide: 'bottom' },
  { step: 'revise', idx: 9, label: 'Revise the draft', short: 'Revise', agent: 'Writer', deps: ['critique_1'], llm: true, pos: [2.8, 0.55, -0.4], labelSide: 'top' },
  { step: 'critique_2', idx: 10, label: 'Critique round 2', short: 'Critique 2', agent: 'Critic', deps: ['revise'], llm: true, pos: [4.35, -0.6, 0.3], labelSide: 'bottom' },
  { step: 'approval', idx: 11, label: 'Human sign-off', short: 'Sign-off', agent: 'Human', deps: ['critique_2'], llm: false, pos: [5.9, 0.5, 0.0], labelSide: 'top' },
  { step: 'publish', idx: 12, label: 'Publish the brief', short: 'Publish', agent: 'Publisher', deps: ['approval'], llm: false, pos: [7.4, -0.35, -0.2], labelSide: 'bottom' },
]

export const STEP_BY_ID: Record<string, StepDef> = Object.fromEntries(STEP_DEFS.map((d) => [d.step, d]))

export const EDGES: [string, string][] = STEP_DEFS.flatMap((d) => d.deps.map((dep) => [dep, d.step] as [string, string]))

export const AGENT_COLORS: Record<string, string> = {
  Planner: '#ffd27a',
  Scout: '#7dd3fc',
  Analyst: '#c4b5fd',
  Cartographer: '#5eead4',
  Writer: '#fda4af',
  Critic: '#fb923c',
  Human: '#93c5fd',
  Publisher: '#34d399',
}
