import { add, addPlayer, correctScore, newGame, nextAvatar, pending, playing, removePlayer, undo, validate, winner, zeroPenaltyTarget, zeroStreak } from './game.mjs'
import { celebrate, stopConfetti } from './confetti.mjs'

const $ = selector => document.querySelector(selector)
const format = points => points.toLocaleString('fr-FR')
const key = 'dix-mille:v1'
const setup = $('#setup')

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (saved?.players?.length && [5000, 10000].includes(saved.goal)) return saved
  } catch {
    $('#storage').hidden = false
  }
  return newGame(['Joueur 1', 'Joueur 2', 'Joueur 3'])
}

let game = load()

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(game))
  } catch {
    $('#storage').hidden = false
  }
}

function renderPad() {
  const amount = pending(game)
  const champion = winner(game)
  $('#turn').hidden = !!champion
  $('#victory').hidden = !champion
  if (champion) {
    $('#victory h2').textContent = champion.name + ' remporte la partie !'
    $('#victory p').textContent = format(champion.score) + ' pts'
  }
  const player = game.players[game.active]
  $('#current').textContent = player.name
  const target = champion ? null : zeroPenaltyTarget(game)
  $('#zero-warning').textContent = target === null ? '' :
    `Attention, si ${player.name} fait 0, son score descend à ${format(target)} ${target === 0 ? 'pt' : 'pts'}.`
  $('#points').textContent = '+' + format(amount)
  $('#validate').disabled = !amount
  $('#skip').hidden = !!champion
  $('#skip').disabled = !!amount
  $('#undo').disabled = !amount && !game.turns.length
  save()
}

function render() {
  stopConfetti()
  const champion = winner(game)
  $('#zero-rule').hidden = game.zeroPenalty === false
  $('#zero-rule-off').hidden = !$('#zero-rule').hidden
  $('#match-rule').hidden = game.matchPenalty === false
  $('#match-rule-off').hidden = !$('#match-rule').hidden
  $('#hundreds-rule').hidden = !game.hundredsOnly
  $('[data-add="50"]').hidden = !!game.hundredsOnly
  $('.goal strong').textContent = format(game.goal) + ' pts'
  $('.goal').setAttribute('aria-label', 'Objectif de ' + format(game.goal) + ' points, configurer une nouvelle partie')
  const rows = playing(game).map(index => {
    const player = game.players[index]
    const row = $('#player').content.firstElementChild.cloneNode(true)
    const active = champion ? champion === player : index === game.active
    row.classList.toggle('active', active)
    row.querySelector('.avatar use').setAttribute('href', 'players.svg#p' + (player.avatar ?? index))
    row.querySelector('.name').textContent = player.name
    const zeros = zeroStreak(game, index)
    if (zeros) row.querySelector('.zeros').textContent = zeros === 1 ? '1 zéro' : '2 zéros'
    row.querySelector('.score b').textContent = format(player.score)
    row.querySelector('.track span').style.width = Math.min(100, player.score / game.goal * 100) + '%'
    const select = row.querySelector('.select')
    select.setAttribute('aria-pressed', active)
    select.disabled = !!champion
    select.onclick = () => {
      game.active = index
      render()
      $('.active .select').focus({ preventScroll: true })
    }
    const edit = row.querySelector('.edit')
    edit.setAttribute('aria-label', 'Modifier ' + player.name)
    edit.onclick = () => configure('edit', index)
    return row
  })
  $('#players').replaceChildren(...rows)
  $('#add-player').hidden = !!champion || rows.length >= 6
  $('#count').textContent = game.turns.length
  const last = game.turns.at(-1)
  $('#notice').textContent = last?.points ? dropMessage(last) : ''
  if ($('details').open) renderHistory()
  renderPad()
}

function dropMessage(turn) {
  return turn.drops.map(({ index, from, to }) => {
    const reason = turn.points === 0 ? 'Après trois zéros consécutifs, ' : ''
    const result = from === 0 ? ' tombe à 0 pt.' : ' redescend à ' + format(to) + ' pts.'
    return reason + game.players[index].name + result
  }).join(' ')
}

function renderHistory() {
  const list = $('#history')
  list.replaceChildren()
  if (!game.turns.length) list.textContent = 'Aucun tour enregistré.'
  for (const turn of [...game.turns].reverse()) {
    const item = document.createElement('li')
    const name = document.createElement('span')
    name.textContent = game.players[turn.index ?? turn.active].name
    const action = document.createElement('strong')
    item.append(name, action)
    if (turn.type === 'score') {
      action.textContent = 'Correction'
      item.append(format(turn.from) + ' → ' + format(turn.score) + ' pts')
    } else if (turn.type) {
      action.textContent = turn.type === 'remove' ? 'Suppression' : 'Ajout'
    } else {
      action.textContent = turn.points ? '+' + format(turn.points) : 'Passe'
      item.append(format(turn.score) + ' pts')
    }
    if (turn.drops?.length) {
      const info = document.createElement('small')
      info.textContent = dropMessage(turn)
      item.append(info)
    }
    list.append(item)
  }
}

function configure(mode, index) {
  const fresh = mode === 'new'
  const editing = mode === 'edit'
  const indices = playing(game)
  const player = game.players[index]
  $('#setup-title').textContent = fresh ? 'Nouvelle partie' : editing ? 'Modifier le joueur' : 'Ajouter un joueur'
  $('#warning').hidden = !fresh || (!game.turns.length && !game.draft.length)
  $('#setup .primary').textContent = fresh ? 'Commencer' : editing ? 'Enregistrer' : 'Ajouter'
  $('fieldset').hidden = !fresh
  $('#game-options').hidden = !fresh
  const options = $('#setup form').elements
  options.goal.value = String(game.goal)
  for (const option of setup.querySelectorAll('#game-options input')) {
    option.checked = option.defaultChecked
  }
  $('#score-field').hidden = !editing
  options.score.disabled = !editing
  $('#remove').hidden = !editing || indices.length === 1
  if (editing) {
    const champion = winner(game)
    options.score.value = player.score
    options.score.step = game.hundredsOnly ? 100 : 1
    $('#score-hint').textContent = game.hundredsOnly
      ? 'Saisissez un multiple de 100. Le tour et les points en attente sont conservés.'
      : 'Le tour et les points en attente sont conservés.'
    options.score.max = champion && champion !== player ? game.goal - 1 : Number.MAX_SAFE_INTEGER
    options.score.onfocus = () => options.score.select()
    $('#remove').onclick = () => confirmRemoval(index)
  }
  const fields = $('#names')
  fields.replaceChildren()

  function refreshFields() {
    $('#more').hidden = !fresh || fields.children.length >= 6
    Array.from(fields.children).forEach((field, i) => {
      const number = fresh ? i : editing ? indices.indexOf(index) : indices.length
      const input = field.querySelector('input')
      let suffix = number + 1
      if (!fresh && !editing) {
        while (indices.some(id => game.players[id].name === 'Joueur ' + suffix)) suffix++
      }
      input.placeholder = 'Joueur ' + suffix
      input.setAttribute('aria-label', 'Nom du joueur ' + (number + 1))
      const avatar = fresh ? i : editing ? player.avatar ?? index : nextAvatar(game)
      field.querySelector('use').setAttribute('href', 'players.svg#p' + avatar)
      const remove = field.querySelector('button')
      remove.setAttribute('aria-label', 'Retirer le joueur ' + (number + 1))
      remove.hidden = !fresh || fields.children.length === 1
    })
  }

  function addField(name = '') {
    const field = document.createElement('div')
    field.className = 'field'
    field.innerHTML = '<svg class="avatar" aria-hidden="true"><use/></svg>' +
      '<input maxlength="24" autocomplete="off">' +
      '<button type="button"><svg><use href="#cross"/></svg></button>'
    const input = field.querySelector('input')
    input.value = name
    input.onfocus = () => input.select()
    field.querySelector('button').onclick = () => {
      field.remove()
      refreshFields()
    }
    fields.append(field)
    refreshFields()
    input.focus()
  }

  if (fresh) {
    indices.forEach((id, i) => {
      const name = game.players[id].name
      addField(name === 'Joueur ' + (i + 1) ? '' : name)
    })
  } else addField(player?.name)
  $('#more').onclick = () => addField()
  $('#setup form').onsubmit = event => {
    event.preventDefault()
    const names = Array.from(fields.querySelectorAll('input'), input => input.value.trim() || input.placeholder)
    const previousWinner = winner(game)
    if (fresh) {
      game = newGame(names, Number(options.goal.value), {
        zeroPenalty: options.zeroPenalty.checked,
        matchPenalty: options.matchPenalty.checked,
        hundredsOnly: options.hundredsOnly.checked,
      })
    } else if (editing) {
      correctScore(game, index, options.score.valueAsNumber)
      player.name = names[0]
    } else {
      addPlayer(game, names[0])
    }
    setup.close()
    render()
    if (!previousWinner && game.goal === 10000 && winner(game)) celebrate()
  }
  setup.showModal()
  if (!fresh) fields.querySelector('input').focus()
}

function confirmRemoval(index) {
  const dialog = $('#removal')
  const player = game.players[index]
  const draft = index === game.active ? pending(game) : 0
  $('#removal-text').textContent = player.name + ' quittera la partie. Ses tours resteront dans l’historique.' +
    (draft ? ' Les ' + format(draft) + ' points en attente seront annulés.' : '')
  $('#cancel-remove').onclick = () => dialog.close()
  $('#confirm-remove').onclick = () => {
    removePlayer(game, index)
    dialog.close()
    setup.close()
    render()
  }
  dialog.showModal()
}

for (const button of document.querySelectorAll('[data-add]')) {
  button.onclick = () => {
    add(game, Number(button.dataset.add))
    renderPad()
  }
}
$('#validate').onclick = $('#skip').onclick = () => {
  validate(game)
  render()
  if (game.goal === 10000 && winner(game)) celebrate()
}
$('#undo').onclick = () => {
  undo(game)
  render()
}
document.addEventListener('keydown', event => {
  if ($('dialog[open]') || event.shiftKey || event.altKey || !(event.ctrlKey || event.metaKey)) return
  if (event.key.toLowerCase() === 'z') {
    event.preventDefault()
    $('#undo').click()
  }
})
if (navigator.platform.includes('Mac')) $('kbd').textContent = '⌘ Z'
$('#add-player').onclick = () => configure('add')
$('.goal').onclick = $('#new').onclick = $('#victory button').onclick = () => configure('new')
$('#rules').onclick = () => $('#instructions').showModal()
for (const button of document.querySelectorAll('.close')) {
  button.onclick = () => button.closest('dialog').close()
}
$('details').ontoggle = renderHistory
render()
