export const STEPS = [100, 500, 1000]
const CHECKPOINT = 2500

export function newGame(names, goal = 10000, zeroPenalty = true) {
  if (![5000, 10000].includes(goal)) throw new RangeError('Objectif invalide')
  if (names.length < 1 || names.length > 6) throw new RangeError('1 à 6 joueurs')
  return {
    goal,
    zeroPenalty,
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

// L’historique suffit pour retrouver la série après une annulation ou un rechargement.
export function zeroStreak(game, index) {
  // Les parties sauvegardées avant l’ajout de l’option gardent la règle active.
  if (game.zeroPenalty === false) return 0
  let count = 0
  for (let i = game.turns.length - 1; i >= 0; i--) {
    const turn = game.turns[i]
    if (turn.active !== index) continue
    if (turn.points > 0) break
    count++
  }
  return count % 3
}

export function validate(game) {
  if (winner(game)) return
  const { active, players, draft } = game
  const points = pending(game)
  const drops = []

  function drop(index) {
    const from = players[index].score
    // Même sur un palier, on redescend au palier strictement inférieur.
    const to = Math.max(0, Math.floor((from - 1) / CHECKPOINT) * CHECKPOINT)
    players[index].score = to
    drops.push({ index, from, to })
  }

  if (points > 0) {
    players[active].score += points
    players.forEach((player, index) => {
      if (index !== active && player.score === players[active].score) drop(index)
    })
  } else if (zeroStreak(game, active) === 2) {
    drop(active)
  }

  const score = players[active].score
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
  // Les anciennes sauvegardes ne contiennent que des égalités, sans champ « from ».
  for (const drop of turn.drops) game.players[drop.index].score = drop.from ?? turn.score
}
