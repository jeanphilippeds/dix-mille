import {
  add, addPlayer, canReorder, carried, carryOver, correctScore, newGame, nextAvatar, pending,
  playing, previousTurn, removePlayer, setOrder, undo, validate, winner, zeroPenaltyTarget, zeroStreak,
} from './game.mjs'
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
  const previous = previousTurn(game)
  const carry = carried(game.draft)
  $('#carry').hidden = !previous
  if (previous) {
    $('#carry span').textContent = `Reprendre les ${format(previous.points)} pts de ${game.players[previous.active].name}`
  }
  $('#carried').textContent = carry
    ? `${format(carry.points)} pts repris de ${game.players[carry.from].name}` +
      (game.draft.length === 1 ? ' · Ajoutez vos points' : '')
    : ''
  $('#order').hidden = !canReorder(game)
  const target = champion ? null : zeroPenaltyTarget(game)
  $('#zero-warning').textContent = target === null ? '' :
    `Attention, si ${player.name} fait 0, son score descend à ${format(target)} ${target === 0 ? 'pt' : 'pts'}.`
  $('#points').textContent = '+' + format(amount)
  $('#validate').disabled = !amount || (!!carry && game.draft.length === 1)
  $('#skip').hidden = !!champion
  $('#skip').disabled = !!amount && !carry
  $('#skip span').textContent = carry ? 'Faire 0' : 'Passer'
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
    select.disabled = !!champion || !!carried(game.draft)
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
      const carry = carried(turn.draft)
      if (carry) {
        const info = document.createElement('small')
        info.textContent = `${turn.points ? 'Dont' : 'Reprise manquée de'} ${format(carry.points)} pts de ${game.players[carry.from].name}`
        item.append(info)
      }
    }
    if (turn.drops?.length) {
      const info = document.createElement('small')
      info.textContent = dropMessage(turn)
      item.append(info)
    }
    list.append(item)
  }
}

function enableSorting(fields, refresh) {
  function announce(field) {
    const position = Array.from(fields.children).indexOf(field) + 1
    const input = field.querySelector('input')
    $('#sort-status').textContent = `${input.value || input.placeholder}, position ${position} sur ${fields.children.length}`
  }

  fields.onkeydown = event => {
    if (!event.target.matches('.grip') || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const field = event.target.closest('.field')
    if (event.key === 'ArrowUp' && field.previousElementSibling) field.after(field.previousElementSibling)
    if (event.key === 'ArrowDown' && field.nextElementSibling) field.before(field.nextElementSibling)
    refresh()
    field.scrollIntoView({ block: 'nearest' })
    announce(field)
  }

  fields.onpointerdown = event => {
    const field = event.target.closest('.field')
    if (!field || !event.isPrimary || event.button !== 0 || fields.children.length < 2) return
    if (!event.target.closest('.grip') && !field.querySelector('input').readOnly) return
    event.preventDefault()
    const original = Array.from(fields.children)
    const offset = event.clientY - field.getBoundingClientRect().top
    let y = event.clientY
    let frame
    field.classList.add('dragging')
    fields.setPointerCapture(event.pointerId)

    function move() {
      cancelAnimationFrame(frame)
      const bounds = setup.getBoundingClientRect()
      const scroll = y < bounds.top + 44 ? -8 : y > bounds.bottom - 44 ? 8 : 0
      const before = setup.scrollTop
      setup.scrollTop += scroll
      if (setup.scrollTop !== before) frame = requestAnimationFrame(move)

      // Déplacer les voisins garde la poignée sous le doigt, même pendant le défilement.
      field.style.transform = ''
      const list = fields.getBoundingClientRect()
      const height = field.offsetHeight
      const top = Math.max(list.top, Math.min(y - offset, list.bottom - height))
      while (field.previousElementSibling && top < field.previousElementSibling.getBoundingClientRect().top + height / 2) {
        field.after(field.previousElementSibling)
      }
      while (field.nextElementSibling && top + height > field.nextElementSibling.getBoundingClientRect().top + height / 2) {
        field.before(field.nextElementSibling)
      }
      field.style.transform = `translateY(${top - field.getBoundingClientRect().top}px)`
    }

    function finish(cancelled) {
      cancelAnimationFrame(frame)
      fields.onpointermove = fields.onpointerup = fields.onlostpointercapture = null
      setup.oncancel = setup.onclose = null
      field.classList.remove('dragging')
      field.style.transform = ''
      if (cancelled) fields.replaceChildren(...original)
      refresh()
      announce(field)
    }

    fields.onpointermove = e => {
      if (e.pointerId !== event.pointerId) return
      y = e.clientY
      move()
    }
    fields.onpointerup = e => {
      if (e.pointerId === event.pointerId) finish(false)
    }
    fields.onlostpointercapture = setup.onclose = () => finish(true)
    setup.oncancel = e => {
      e.preventDefault()
      finish(true)
    }
  }
}

function configure(mode, index) {
  const fresh = mode === 'new'
  const editing = mode === 'edit'
  const ordering = mode === 'order'
  const indices = playing(game)
  const player = game.players[index]
  $('#setup-title').textContent = {
    new: 'Nouvelle partie', edit: 'Modifier le joueur', add: 'Ajouter un joueur', order: 'Ordre de jeu',
  }[mode]
  $('#warning').hidden = !fresh || (!game.turns.length && !game.draft.length)
  $('#setup .primary').textContent = fresh ? 'Commencer' : mode === 'add' ? 'Ajouter' : 'Enregistrer'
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
  enableSorting(fields, refreshFields)

  function refreshFields() {
    $('#more').hidden = !fresh || fields.children.length >= 6
    $('#sort-hint').hidden = !(fresh || ordering) || fields.children.length < 2
    Array.from(fields.children).forEach((field, i) => {
      const number = fresh || ordering ? i : editing ? indices.indexOf(index) : indices.length
      const input = field.querySelector('input')
      let suffix = fresh ? Number(field.dataset.avatar) + 1 : number + 1
      if (mode === 'add') {
        while (indices.some(id => game.players[id].name === 'Joueur ' + suffix)) suffix++
      }
      input.placeholder = 'Joueur ' + suffix
      input.setAttribute('aria-label', 'Nom du joueur ' + (number + 1))
      const remove = field.querySelector('.remove-field')
      remove.setAttribute('aria-label', 'Retirer le joueur ' + (number + 1))
      remove.hidden = !fresh || fields.children.length === 1
      const grip = field.querySelector('.grip')
      grip.hidden = $('#sort-hint').hidden
      grip.setAttribute('aria-label', 'Déplacer le joueur ' + (i + 1))
    })
  }

  function addField(name = '', id = index) {
    const field = document.createElement('div')
    field.className = 'field'
    field.innerHTML = '<button class="grip" type="button" aria-keyshortcuts="ArrowUp ArrowDown"><svg><use href="#grip"/></svg></button>' +
      '<svg class="avatar" aria-hidden="true"><use/></svg>' +
      '<input maxlength="24" autocomplete="off">' +
      '<button class="remove-field" type="button"><svg><use href="#cross"/></svg></button>'
    const avatar = id !== undefined ? game.players[id].avatar ?? id
      : fresh ? [0, 1, 2, 3, 4, 5].find(n => !fields.querySelector(`[data-avatar="${n}"]`)) : nextAvatar(game)
    field.dataset.avatar = avatar
    if (ordering) field.dataset.id = id
    field.querySelector('.avatar use').setAttribute('href', 'players.svg#p' + avatar)
    const input = field.querySelector('input')
    input.value = name
    input.readOnly = ordering
    if (ordering) input.tabIndex = -1
    input.onfocus = () => input.select()
    field.querySelector('.remove-field').onclick = () => {
      field.remove()
      refreshFields()
    }
    fields.append(field)
    refreshFields()
    input.focus()
  }

  if (fresh || ordering) {
    indices.forEach(id => {
      const { name, avatar = id } = game.players[id]
      addField(fresh && name === 'Joueur ' + (avatar + 1) ? '' : name, id)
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
      game.players.forEach((player, i) => { player.avatar = Number(fields.children[i].dataset.avatar) })
    } else if (ordering) {
      setOrder(game, Array.from(fields.children, field => Number(field.dataset.id)))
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
  if (editing || mode === 'add') fields.querySelector('input').focus()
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
$('#carry').onclick = () => {
  carryOver(game)
  render()
}
$('#validate').onclick = $('#skip').onclick = event => {
  validate(game, { bust: event.currentTarget === $('#skip') && !!carried(game.draft) })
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
$('#order').onclick = () => configure('order')
$('.goal').onclick = $('#new').onclick = $('#victory button').onclick = () => configure('new')
$('#rules').onclick = () => $('#instructions').showModal()
for (const button of document.querySelectorAll('.close')) {
  button.onclick = () => button.closest('dialog').close()
}
$('details').ontoggle = renderHistory
render()
