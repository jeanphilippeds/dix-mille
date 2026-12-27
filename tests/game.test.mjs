import { test } from 'node:test'
import assert from 'node:assert/strict'
import { add, addPlayer, canReorder, carryOver, correctScore, newGame, pending, playing, previousTurn, removePlayer, setOrder, undo, validate, winner, zeroPenaltyTarget, zeroStreak } from '../site/game.mjs'

const scores = game => game.players.map(player => player.score)

test('l’alerte vise le joueur actif et annonce le score du troisième zéro', () => {
  const game = newGame(['JP', 'Buy'])
  game.players[1].score = 5000
  for (let i = 0; i < 4; i++) {
    assert.equal(zeroPenaltyTarget(game), null)
    validate(game)
  }
  assert.equal(zeroPenaltyTarget(game), 0)
  validate(game)
  assert.equal(zeroPenaltyTarget(game), 2500)
  add(game, 100)
  assert.equal(zeroPenaltyTarget(game), null)
  undo(game)
  assert.equal(zeroPenaltyTarget(game), 2500)
  validate(game)
  assert.deepEqual(scores(game), [0, 2500])
  assert.equal(zeroPenaltyTarget(game), null)
  undo(game)
  assert.equal(zeroPenaltyTarget(game), 2500)
})

test('de un à six joueurs, avec rotation', () => {
  assert.throws(() => newGame([]))
  assert.throws(() => newGame(Array(7).fill('A')))
  for (let count = 1; count <= 6; count++) {
    const game = newGame(Array(count).fill('A'))
    for (let i = 0; i < count; i++) {
      assert.equal(game.active, i)
      validate(game)
    }
    assert.equal(game.active, 0)
  }
})

test('1 700 en quatre clics, validation puis annulation pas à pas', () => {
  const game = newGame(['A', 'B'])
  const initial = structuredClone(game)
  for (const points of [1000, 500, 100, 100]) add(game, points)
  assert.equal(pending(game), 1700)
  assert.deepEqual(scores(game), [0, 0])
  validate(game)
  assert.deepEqual(scores(game), [1700, 0])
  assert.equal(game.active, 1)
  for (const amount of [1700, 1600, 1500, 1000, 0]) {
    undo(game)
    assert.equal(pending(game), amount)
  }
  assert.deepEqual(game, initial)
})

for (const [score, target] of [[100, 0], [2500, 0], [2600, 2500], [5000, 2500],
  [5100, 5000], [7500, 5000], [9900, 7500]]) {
  test('rattrapage à ' + score + ' et restauration complète', () => {
    const game = newGame(['A', 'B'])
    game.players[1].score = score
    for (let i = 0; i < score; i += 100) add(game, 100)
    const before = structuredClone(game)
    validate(game)
    assert.deepEqual(scores(game), [score, target])
    undo(game)
    assert.deepEqual(game, before)
  })
}

test('pas de pénalité en dépassant, au premier zéro ou par ricochet', () => {
  const game = newGame(['A', 'B', 'C'])
  game.players[1].score = 2600
  game.players[2].score = 2500
  for (const points of [1000, 1000, 500, 100]) add(game, points)
  validate(game)
  validate(game)
  assert.deepEqual(scores(game), [2600, 2500, 2500])
  add(game, 500)
  validate(game)
  assert.deepEqual(scores(game), [2600, 2500, 3000])
  undo(game)
  undo(game)
  undo(game)
  undo(game)
  assert.deepEqual(scores(game), [0, 2600, 2500])
})

test('victoire à 10 000 ou plus, annulable', () => {
  for (const start of [9000, 9300]) {
    const game = newGame(['A', 'B'])
    game.players[0].score = start
    add(game, 1000)
    validate(game)
    assert.equal(winner(game).name, 'A')
    add(game, 500)
    validate(game)
    assert.equal(game.turns.length, 1)
    undo(game)
    assert.equal(winner(game), undefined)
    assert.equal(pending(game), 1000)
  }
})

test('partie courte, palier à 2 500 et victoire à 5 000 ou plus', () => {
  assert.equal(newGame(['A']).goal, 10000)
  assert.throws(() => newGame(['A'], 7000))
  const game = newGame(['A', 'B'], 5000)
  for (let turn = 0; turn < 2; turn++) {
    for (let i = 0; i < 4; i++) add(game, 1000)
    validate(game)
  }
  assert.deepEqual(scores(game), [2500, 4000])
  assert.equal(winner(game), undefined)
  validate(game)
  add(game, 1000)
  validate(game)
  assert.equal(winner(game).name, 'B')
  undo(game)
  assert.equal(winner(game), undefined)
  add(game, 100)
  validate(game)
  assert.equal(winner(game).score, 5100)
})

test('les trois zéros se comptent par joueur, sans pénalité en cascade', () => {
  const game = newGame(['A', 'B', 'C'])
  game.players[0].score = 6700
  game.players[2].score = 5000
  for (let round = 1; round <= 2; round++) {
    validate(game)
    add(game, 100)
    validate(game)
    validate(game)
    assert.equal(zeroStreak(game, 0), round)
    assert.equal(zeroStreak(game, 1), 0)
    assert.equal(zeroStreak(game, 2), round)
    assert.deepEqual(scores(game), [6700, round * 100, 5000])
  }
  const before = structuredClone(game)
  validate(game)
  assert.deepEqual(scores(game), [5000, 200, 5000])
  assert.equal(zeroStreak(game, 0), 0)
  assert.equal(zeroStreak(game, 2), 2)
  assert.equal(game.turns.at(-1).score, 5000)
  assert.deepEqual(game.turns.at(-1).drops, [{ index: 0, from: 6700, to: 5000 }])
  const restored = JSON.parse(JSON.stringify(game))
  undo(restored)
  assert.deepEqual(restored, before)
  assert.equal(zeroStreak(restored, 0), 2)
})

test('marquer interrompt la série, annuler la validation la rétablit', () => {
  const game = newGame(['A'], 5000)
  game.players[0].score = 3500
  validate(game)
  validate(game)
  add(game, 100)
  assert.equal(zeroStreak(game, 0), 2)
  validate(game)
  assert.equal(zeroStreak(game, 0), 0)
  undo(game)
  assert.equal(zeroStreak(game, 0), 2)
  validate(game)
  validate(game)
  validate(game)
  assert.deepEqual(scores(game), [3600])
  validate(game)
  assert.deepEqual(scores(game), [2500])
})

test('une chute par série de trois zéros, même sur un palier, sans score négatif', () => {
  const game = newGame(['A'])
  game.players[0].score = 7500
  for (const target of [5000, 2500, 0, 0]) {
    const start = game.players[0].score
    validate(game)
    validate(game)
    assert.equal(game.players[0].score, start)
    validate(game)
    assert.equal(game.players[0].score, target)
    assert.equal(zeroStreak(game, 0), 0)
  }
})

test('annuler une égalité enregistrée avant la règle des trois zéros', () => {
  const game = newGame(['A', 'B'])
  game.players[1].score = 500
  add(game, 500)
  validate(game)
  delete game.turns[0].drops[0].from
  undo(game)
  assert.deepEqual(scores(game), [0, 500])
})

test('pénalité active par défaut et dans les anciennes sauvegardes', () => {
  const game = newGame(['A'])
  assert.equal(game.zeroPenalty, true)
  game.players[0].score = 3500
  validate(game)
  validate(game)
  delete game.zeroPenalty
  assert.equal(zeroStreak(game, 0), 2)
  validate(game)
  assert.deepEqual(scores(game), [2500])
})

for (const goal of [5000, 10000]) {
  test('sans pénalité en ' + goal + ', les zéros sont ignorés et les égalités restent actives', () => {
    const game = newGame(['A', 'B'], goal, { zeroPenalty: false })
    game.players[0].score = 3000
    game.players[1].score = 2500
    const saved = JSON.parse(JSON.stringify(game))
    for (let turn = 0; turn < 6; turn++) {
      assert.equal(zeroPenaltyTarget(saved), null)
      validate(saved)
      assert.equal(zeroStreak(saved, turn % 2), 0)
      assert.deepEqual(saved.turns.at(-1).drops, [])
    }
    assert.deepEqual(scores(saved), [3000, 2500])
    undo(saved)
    add(saved, 500)
    validate(saved)
    assert.deepEqual(scores(saved), [2500, 3000])
    undo(saved)
    assert.deepEqual(scores(saved), [3000, 2500])
  })
}

test('corriger le total conserve le tour, les zéros et les autres scores', () => {
  const game = newGame(['A', 'B'])
  for (let i = 0; i < 4; i++) validate(game)
  game.players[1].score = 3500
  const before = structuredClone(game)
  correctScore(game, 0, 3500)
  assert.deepEqual(scores(game), [3500, 3500])
  assert.equal(game.active, 0)
  assert.equal(zeroPenaltyTarget(game), 2500)
  correctScore(game, 0, 3500)
  undo(game)
  assert.deepEqual(game, before)
})

test('correction valide, victoire et reprise après annulation', () => {
  const game = newGame(['A', 'B'], 5000, { hundredsOnly: false })
  const initial = structuredClone(game)
  for (const score of [NaN, Infinity, -1, 0.1]) {
    assert.throws(() => correctScore(game, 1, score), RangeError)
  }
  correctScore(game, 1, 5050)
  assert.equal(winner(game).name, 'B')
  assert.throws(() => correctScore(game, 0, 5000), RangeError)
  correctScore(game, 1, 0)
  assert.equal(winner(game), undefined)
  undo(game)
  assert.equal(winner(game).name, 'B')
  removePlayer(game, 1)
  assert.equal(winner(game), undefined)
  undo(game)
  undo(game)
  assert.deepEqual(game, initial)
})

test('Ctrl+Z respecte les incréments avant et après une modification', () => {
  const game = newGame(['A', 'B'], 10000, { hundredsOnly: false })
  add(game, 500)
  const before = structuredClone(game)
  correctScore(game, 1, 1750)
  assert.equal(pending(game), 500)
  add(game, 100)
  undo(game)
  assert.equal(pending(game), 500)
  assert.equal(game.players[1].score, 1750)
  undo(game)
  assert.deepEqual(game, before)
  removePlayer(game, 0)
  assert.equal(pending(game), 0)
  assert.equal(game.active, 1)
  add(game, 1000)
  undo(game)
  const restored = JSON.parse(JSON.stringify(game))
  undo(restored)
  assert.deepEqual(restored, before)
})

test('suppression en cours de partie, rotation et annulation après un rattrapage', () => {
  const game = newGame(['A', 'B', 'C'])
  add(game, 500)
  validate(game)
  add(game, 500)
  validate(game)
  add(game, 500)
  const before = structuredClone(game)
  removePlayer(game, 1)
  assert.deepEqual(playing(game), [0, 2])
  assert.equal(game.active, 2)
  assert.equal(pending(game), 500)
  validate(game)
  assert.equal(game.active, 0)
  assert.deepEqual(game.turns.at(-1).drops, [])
  validate(game)
  assert.equal(game.active, 2)
  undo(game)
  undo(game)
  undo(game)
  assert.deepEqual(game, before)
  undo(game)
  undo(game)
  assert.deepEqual(scores(game), [500, 0, 0])
})

test('rotation du dernier au premier, remplaçant indépendant et limites de la table', () => {
  const game = newGame(['A', 'B', 'C', 'D', 'E', 'F'])
  addPlayer(game, 'G')
  assert.equal(game.turns.length, 0)
  game.active = 5
  validate(game)
  game.active = 5
  removePlayer(game, 5)
  assert.equal(game.active, 0)
  addPlayer(game, 'G')
  assert.equal(playing(game).length, 6)
  assert.equal(zeroStreak(game, 6), 0)
  assert.equal(game.players[6].avatar, 5)
  undo(game)
  undo(game)
  assert.equal(zeroStreak(game, 5), 1)
  for (let i = 0; i < 6; i++) removePlayer(game, i)
  assert.deepEqual(playing(game), [5])
  validate(game)
  assert.equal(game.active, 5)
})

test('les trois options sont activées par défaut pour les deux objectifs', () => {
  for (const goal of [5000, 10000]) {
    const game = newGame(['A'], goal)
    assert.equal(game.zeroPenalty, true)
    assert.equal(game.matchPenalty, true)
    assert.equal(game.hundredsOnly, true)
  }
})

test('décocher les multiples de 100 autorise le pas de 50, annulable', () => {
  const game = newGame(['A', 'B'], 10000, { hundredsOnly: false })
  assert.equal(game.hundredsOnly, false)
  assert.equal(game.matchPenalty, true)
  for (const step of [1000, 500, 100, 100, 50]) add(game, step)
  assert.equal(pending(game), 1750)
  validate(game)
  assert.deepEqual(scores(game), [1750, 0])
  undo(game)
  undo(game)
  assert.equal(pending(game), 1700)
})

for (const goal of [5000, 10000]) {
  for (const matchPenalty of [true, false]) {
    test('égalité à 2 550 en ' + goal + (matchPenalty ? ' avec' : ' sans') + ' pénalité', () => {
      const game = newGame(['A', 'B'], goal, { matchPenalty, hundredsOnly: false })
      correctScore(game, 1, 2550)
      for (const step of [1000, 1000, 500, 50]) add(game, step)
      const restored = JSON.parse(JSON.stringify(game))
      validate(restored)
      assert.deepEqual(scores(restored), [2550, matchPenalty ? 2500 : 2550])
      assert.equal(restored.turns.at(-1).drops.length, matchPenalty ? 1 : 0)
      undo(restored)
      assert.deepEqual(restored, game)
    })
  }
}

test('les multiples de 100 sont imposés sur les ajouts et les corrections', () => {
  const game = newGame(['A'])
  add(game, 50)
  assert.equal(pending(game), 0)
  for (const step of [1000, 500, 100]) add(game, step)
  add(game, 50)
  validate(game)
  assert.deepEqual(scores(game), [1600])
  assert.throws(() => correctScore(game, 0, 1750), RangeError)
  assert.deepEqual(scores(game), [1600])
  correctScore(game, 0, 1800)
  assert.deepEqual(scores(game), [1800])
})

test('les trois zéros restent indépendants de la règle des égalités', () => {
  const game = newGame(['A', 'B'], 5000, { matchPenalty: false, hundredsOnly: true })
  correctScore(game, 0, 2500)
  correctScore(game, 1, 2500)
  for (let i = 0; i < 5; i++) validate(game)
  assert.deepEqual(scores(game), [0, 2500])
})

test('une ancienne sauvegarde conserve les pénalités d’égalité et accepte le +50', () => {
  const game = newGame(['A', 'B'])
  delete game.matchPenalty
  delete game.hundredsOnly
  correctScore(game, 1, 50)
  add(game, 50)
  validate(game)
  assert.deepEqual(scores(game), [50, 0])
})

test('reprise de 700 points, ajout obligatoire, réussite et annulation complète', () => {
  const game = newGame(['JP', 'Buy', 'Malo'])
  for (const step of [500, 100, 100]) add(game, step)
  validate(game)
  const before = structuredClone(game)
  carryOver(game)
  carryOver(game)
  validate(game)
  assert.equal(pending(game), 700)
  assert.equal(game.turns.length, 1)
  add(game, 100)
  const restored = JSON.parse(JSON.stringify(game))
  validate(restored)
  assert.deepEqual(scores(restored), [700, 800, 0])
  assert.equal(previousTurn(restored).points, 800)
  undo(restored)
  assert.deepEqual(restored, game)
  undo(restored)
  assert.equal(pending(restored), 700)
  undo(restored)
  assert.deepEqual(restored, before)
})

test('reprise manquée après deux zéros, seul le joueur actif est pénalisé', () => {
  const game = newGame(['JP', 'Buy'])
  correctScore(game, 1, 4200)
  for (let i = 0; i < 4; i++) validate(game)
  add(game, 500)
  validate(game)
  carryOver(game)
  add(game, 100)
  assert.equal(zeroPenaltyTarget(game), 2500)
  const before = structuredClone(game)
  validate(game, { bust: true })
  assert.deepEqual(scores(game), [500, 2500])
  assert.equal(game.turns.at(-1).points, 0)
  assert.equal(previousTurn(game), undefined)
  undo(game)
  assert.deepEqual(game, before)
})

test('reprise du dernier gain et non du total, après correction puis échec immédiat', () => {
  const game = newGame(['A', 'B'], 5000, { hundredsOnly: false })
  correctScore(game, 0, 1000)
  add(game, 50)
  validate(game)
  correctScore(game, 1, 2000)
  carryOver(game)
  assert.equal(pending(game), 50)
  validate(game, { bust: true })
  assert.deepEqual(scores(game), [1050, 2000])
  assert.equal(zeroStreak(game, 1), 1)
})

test('pas de reprise sans gain adverse, pendant une saisie, après un départ ou une victoire', () => {
  const game = newGame(['A', 'B'])
  carryOver(game)
  assert.equal(pending(game), 0)
  add(game, 100)
  validate(game)
  add(game, 500)
  carryOver(game)
  assert.equal(pending(game), 500)
  undo(game)
  removePlayer(game, 0)
  assert.equal(previousTurn(game), undefined)
  add(game, 100)
  validate(game)
  assert.equal(previousTurn(game), undefined)
  addPlayer(game, 'C')
  correctScore(game, 1, 10000)
  game.active = 2
  assert.equal(previousTurn(game), undefined)
})

test('la reprise peut atteindre l’objectif et la victoire reste annulable', () => {
  const game = newGame(['A', 'B'], 5000)
  correctScore(game, 1, 4400)
  add(game, 500)
  validate(game)
  carryOver(game)
  add(game, 100)
  validate(game)
  assert.equal(winner(game).name, 'B')
  undo(game)
  assert.equal(winner(game), undefined)
  assert.equal(pending(game), 600)
})

test('ordre conservé après rechargement, rotation et verrouillage dès le premier tour', () => {
  const game = newGame(['A', 'B', 'C'])
  setOrder(game, [1, 1, 0])
  assert.deepEqual(playing(game), [0, 1, 2])
  setOrder(game, [2, 0, 1])
  const restored = JSON.parse(JSON.stringify(game))
  assert.equal(restored.active, 2)
  add(restored, 100)
  assert.equal(canReorder(restored), false)
  undo(restored)
  assert.equal(canReorder(restored), true)
  for (const next of [0, 1, 2]) {
    validate(restored)
    assert.equal(restored.active, next)
    assert.equal(canReorder(restored), false)
    setOrder(restored, [0, 1, 2])
    assert.deepEqual(playing(restored), [2, 0, 1])
  }
})

test('ordre compatible avec une modification des participants et son annulation', () => {
  const game = newGame(['A', 'B', 'C'])
  removePlayer(game, 1)
  addPlayer(game, 'D')
  assert.equal(canReorder(game), true)
  setOrder(game, [3, 0, 2])
  assert.equal(game.active, 3)
  removePlayer(game, 3)
  assert.equal(game.active, 0)
  undo(game)
  assert.deepEqual(playing(game), [3, 0, 2])
  undo(game)
  undo(game)
  assert.deepEqual(playing(game), [0, 1, 2])
  assert.equal(canReorder(newGame(['A'])), false)
})
