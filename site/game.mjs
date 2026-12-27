export const STEPS = [50, 100, 500, 1000]
const CHECKPOINT = 2500

export function newGame(names, goal = 10000, {
  zeroPenalty = true, matchPenalty = true, hundredsOnly = false,
} = {}) {
  if (![5000, 10000].includes(goal)) throw new RangeError('Objectif invalide')
  if (names.length < 1 || names.length > 6) throw new RangeError('1 à 6 joueurs')
  return {
    goal,
    zeroPenalty,
    matchPenalty,
    hundredsOnly,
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
  return game.players.find(player => !player.removed && player.score >= game.goal)
}

// Les indices servent aussi d’identifiants dans les tours déjà enregistrés.
export function playing(game) {
  return game.players.flatMap((player, index) => player.removed ? [] : [index])
}

function nextPlayer(game) {
  const indices = playing(game)
  return indices.find(index => index > game.active) ?? indices[0]
}

// Une modification peut intervenir entre deux clics sur les boutons de points.
function recordChange(game, change, clearDraft = false) {
  const draft = [...game.draft]
  if (clearDraft) game.draft = []
  game.turns.push({ ...change, active: game.active, draft, draftLength: game.draft.length })
}

export function nextAvatar(game) {
  const taken = playing(game).map(index => game.players[index].avatar ?? index)
  return [0, 1, 2, 3, 4, 5].find(avatar => !taken.includes(avatar))
}

export function addPlayer(game, name) {
  const avatar = nextAvatar(game)
  if (avatar === undefined) return
  recordChange(game, { type: 'add', index: game.players.length })
  game.players.push({ name, score: 0, avatar })
}

export function removePlayer(game, index) {
  const indices = playing(game)
  if (!indices.includes(index) || indices.length === 1) return
  recordChange(game, { type: 'remove', index }, index === game.active)
  game.players[index].removed = true
  if (index === game.active) game.active = nextPlayer(game)
}

export function correctScore(game, index, score) {
  const player = game.players[index]
  if (!player || player.removed || score === player.score) return
  if (!Number.isSafeInteger(score) || score < 0) throw new RangeError('Score invalide')
  if (game.hundredsOnly && score % 100 !== 0) throw new RangeError('Le score doit être un multiple de 100')
  const champion = winner(game)
  if (champion && champion !== player && score >= game.goal) throw new RangeError('Victoire déjà attribuée')
  recordChange(game, { type: 'score', index, from: player.score, score })
  player.score = score
}

export function add(game, points) {
  if (game.hundredsOnly && points % 100 !== 0) return
  if (!winner(game) && STEPS.includes(points)) game.draft.push(points)
}

// L’historique suffit pour retrouver la série après une annulation ou un rechargement.
export function zeroStreak(game, index) {
  // Les parties sauvegardées avant l’ajout de l’option gardent la règle active.
  if (game.zeroPenalty === false) return 0
  let count = 0
  for (let i = game.turns.length - 1; i >= 0; i--) {
    const turn = game.turns[i]
    if (turn.type || turn.active !== index) continue
    if (turn.points > 0) break
    count++
  }
  return count % 3
}

function previousCheckpoint(score) {
  // Même sur un palier, on redescend au palier strictement inférieur.
  return Math.max(0, Math.floor((score - 1) / CHECKPOINT) * CHECKPOINT)
}

export function zeroPenaltyTarget(game) {
  if (game.draft.length || zeroStreak(game, game.active) !== 2) return null
  return previousCheckpoint(game.players[game.active].score)
}

export function validate(game) {
  if (winner(game)) return
  const { active, players, draft } = game
  const points = pending(game)
  const drops = []

  function drop(index, to) {
    const from = players[index].score
    players[index].score = to
    drops.push({ index, from, to })
  }

  if (points > 0) {
    players[active].score += points
    if (game.matchPenalty !== false) {
      players.forEach((player, index) => {
        if (!player.removed && index !== active && player.score === players[active].score) {
          drop(index, previousCheckpoint(player.score))
        }
      })
    }
  } else {
    const target = zeroPenaltyTarget(game)
    if (target !== null) drop(active, target)
  }

  const score = players[active].score
  game.turns.push({ active, draft, points, score, drops })
  game.draft = []
  if (score < game.goal) game.active = nextPlayer(game)
}

export function undo(game) {
  if (game.draft.length > (game.turns.at(-1)?.draftLength ?? 0)) {
    game.draft.pop()
    return
  }
  const turn = game.turns.pop()
  if (!turn) return
  game.active = turn.active
  game.draft = turn.draft
  if (turn.type === 'add') {
    game.players.pop()
    return
  }
  if (turn.type === 'remove') {
    delete game.players[turn.index].removed
    return
  }
  if (turn.type === 'score') {
    game.players[turn.index].score = turn.from
    return
  }
  game.players[turn.active].score -= turn.points
  // Les anciennes sauvegardes ne contiennent que des égalités, sans champ « from ».
  for (const drop of turn.drops) game.players[drop.index].score = drop.from ?? turn.score
}
