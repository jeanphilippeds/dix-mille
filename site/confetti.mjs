let cancelBurst = () => {}

export function stopConfetti() {
  cancelBurst()
}

export function celebrate() {
  cancelBurst()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  if (motion.matches) return

  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.className = 'confetti'
  const context = canvas.getContext('2d')
  if (!context) return

  const width = innerWidth
  const height = innerHeight
  const scale = Math.min(devicePixelRatio, 2)
  canvas.width = width * scale
  canvas.height = height * scale
  context.scale(scale, scale)
  document.body.append(canvas)

  const colors = ['#ffce58', '#fff9eb', '#fa9276', '#96e9c4', '#b69bff', '#74cffc']
  const pieces = Array.from({ length: Math.min(190, Math.ceil(width / 3)) }, (_, i) => {
    const left = i % 2 === 0
    return {
      x: left ? 0 : width,
      y: height * .78,
      vx: (left ? 1 : -1) * width * (.12 + Math.random() * .72),
      vy: -height * (1.1 + Math.random() * 1.1),
      angle: Math.random() * Math.PI,
      spin: 3 + Math.random() * 10,
      size: 6 + Math.random() * 7,
      color: colors[Math.floor(Math.random() * colors.length)],
    }
  })

  let frame
  const start = performance.now()
  cancelBurst = () => {
    cancelAnimationFrame(frame)
    canvas.remove()
    motion.removeEventListener('change', stopConfetti)
    cancelBurst = () => {}
  }
  motion.addEventListener('change', stopConfetti)

  function draw(now) {
    const t = Math.max(0, (now - start) / 1000)
    if (t > 3) return cancelBurst()
    context.clearRect(0, 0, width, height)
    context.globalAlpha = Math.min(1, (3 - t) * 2)
    for (const piece of pieces) {
      const angle = piece.angle + piece.spin * t
      const x = piece.x + piece.vx * (1 - Math.exp(-1.3 * t)) / 1.3 + 12 * Math.sin(angle) * t
      const y = piece.y + piece.vy * t + .81 * height * t * t
      context.save()
      context.translate(x, y)
      context.rotate(angle)
      context.fillStyle = piece.color
      context.fillRect(-piece.size / 2, -3, piece.size, 6 * Math.cos(angle * 1.5))
      context.restore()
    }
    frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
}
