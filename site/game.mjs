export const STEPS = [100, 500, 1000]
const CHECKPOINT = 2500

export function newGame(names, goal = 10000) {
  if (![5000, 10000].includes(goal)) throw new RangeError('Objectif invalide')
  if (names.length < 1 || names.length > 6) throw new RangeError('1 à 6 joueurs')
  return {
    goal,
    players: names.map(name => ({ name, score: 0 })),
    active: 0,
    draft: [],
    turns: [],
  }
}

export function pending(game) {
  return game.draft.reduce((total, points) => total + points, 0)
}

export function winner(game) {
  return game.players.find(player => player.score >= game.goal)
}

export function add(game, points) {
  if (!winner(game) && STEPS.includes(points)) game.draft.push(points)
}

export function validate(game) {
  if (winner(game)) return
  const { active, players, draft } = game
  const points = pending(game)
  const score = players[active].score + points
  const drops = []

  players.forEach((player, index) => {
    if (points > 0 && index !== active && player.score === score) {
      // Même sur un palier, on redescend au palier strictement inférieur.
      player.score = Math.floor((score - 1) / CHECKPOINT) * CHECKPOINT
      drops.push({ index, to: player.score })
    }
  })
  players[active].score = score
  game.turns.push({ active, draft, points, score, drops })
  game.draft = []
  if (score < game.goal) game.active = (active + 1) % players.length
}

export function undo(game) {
  if (game.draft.length) {
    game.draft.pop()
    return
  }
  const turn = game.turns.pop()
  if (!turn) return
  game.active = turn.active
  game.draft = turn.draft
  game.players[turn.active].score -= turn.points
  for (const drop of turn.drops) game.players[drop.index].score = turn.score
}
