import { test } from 'node:test'
import assert from 'node:assert/strict'
import { add, newGame, pending, undo, validate, winner, zeroPenaltyTarget, zeroStreak } from '../site/game.mjs'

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
    const game = newGame(['A', 'B'], goal, false)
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
