import { add, newGame, pending, undo, validate, winner, zeroPenaltyTarget, zeroStreak } from './game.mjs'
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
  const target = zeroPenaltyTarget(game)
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
  $('.goal strong').textContent = format(game.goal) + ' pts'
  $('.goal').setAttribute('aria-label', 'Objectif de ' + format(game.goal) + ' points, configurer une nouvelle partie')
  const rows = game.players.map((player, index) => {
    const row = $('#player').content.firstElementChild.cloneNode(true)
    const active = index === game.active
    row.classList.toggle('active', active)
    row.querySelector('.avatar use').setAttribute('href', 'players.svg#p' + index)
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
  $('#add-player').hidden = !!champion || game.players.length >= 6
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
    name.textContent = game.players[turn.active].name
    const action = document.createElement('strong')
    action.textContent = turn.points ? '+' + format(turn.points) : 'Passe'
    item.append(name, action, format(turn.score) + ' pts')
    if (turn.drops.length) {
      const info = document.createElement('small')
      info.textContent = dropMessage(turn)
      item.append(info)
    }
    list.append(item)
  }
}

function configure(mode, index = game.players.length) {
  const fresh = mode === 'new'
  const editing = mode === 'edit'
  $('#setup-title').textContent = fresh ? 'Nouvelle partie' : editing ? 'Modifier le joueur' : 'Ajouter un joueur'
  $('#warning').hidden = !fresh || (!game.turns.length && !game.draft.length)
  $('#setup .primary').textContent = fresh ? 'Commencer' : editing ? 'Enregistrer' : 'Ajouter'
  $('fieldset').hidden = !fresh
  $('.penalty-option').hidden = !fresh
  const options = $('#setup form').elements
  options.goal.value = String(game.goal)
  options.zeroPenalty.checked = options.zeroPenalty.defaultChecked
  const fields = $('#names')
  fields.replaceChildren()

  function refreshFields() {
    $('#more').hidden = !fresh || fields.children.length >= 6
    Array.from(fields.children).forEach((field, i) => {
      const number = fresh ? i : index
      const input = field.querySelector('input')
      let suffix = number + 1
      if (!fresh && !editing) {
        while (game.players.some(player => player.name === 'Joueur ' + suffix)) suffix++
      }
      input.placeholder = 'Joueur ' + suffix
      input.setAttribute('aria-label', 'Nom du joueur ' + (number + 1))
      field.querySelector('use').setAttribute('href', 'players.svg#p' + number)
      const remove = field.querySelector('button')
      remove.setAttribute('aria-label', 'Retirer le joueur ' + (number + 1))
      remove.hidden = fresh ? fields.children.length === 1 :
        !editing || game.players.length === 1 || game.turns.length > 0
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
      if (fresh) {
        field.remove()
        refreshFields()
      } else {
        game.players.splice(index, 1)
        if (game.active > index || game.active >= game.players.length) game.active--
        setup.close()
        render()
      }
    }
    fields.append(field)
    refreshFields()
    input.focus()
  }

  if (fresh) {
    game.players.forEach((player, i) => addField(player.name === 'Joueur ' + (i + 1) ? '' : player.name))
  } else addField(game.players[index]?.name)
  $('#more').onclick = () => addField()
  $('#setup form').onsubmit = event => {
    event.preventDefault()
    const names = Array.from(fields.querySelectorAll('input'), input => input.value.trim() || input.placeholder)
    if (fresh) game = newGame(names, Number(options.goal.value), options.zeroPenalty.checked)
    else if (editing) game.players[index].name = names[0]
    else game.players.push({ name: names[0], score: 0 })
    setup.close()
    render()
  }
  setup.showModal()
  fields.querySelector('input').focus()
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
