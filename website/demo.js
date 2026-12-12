const shot = document.querySelector('#shot')
const views = document.querySelectorAll('[data-board]')
for (const view of views) view.onclick = () => {
  shot.src = './assets/' + view.dataset.board + '.webp'
  shot.alt = view.dataset.alt
  for (const button of views) button.setAttribute('aria-pressed', String(button === view))
}
let layer = 1
for (const note of document.querySelectorAll('.paper')) {
  const box = note.parentElement
  function move(x,y) {
    note.style.left = 100 * Math.min(box.clientWidth-note.offsetWidth,Math.max(0,x))/box.clientWidth + '%'
    note.style.top = 100 * Math.min(box.clientHeight-note.offsetHeight,Math.max(0,y))/box.clientHeight + '%'
    note.style.zIndex = ++layer
  }
  note.onpointerdown = e => {
    if (!e.isPrimary || e.button) return
    note.setPointerCapture(e.pointerId)
    const x = e.clientX - note.offsetLeft, y = e.clientY - note.offsetTop
    move(note.offsetLeft,note.offsetTop)
    note.onpointermove = event => {
      if (note.hasPointerCapture(event.pointerId)) move(event.clientX-x,event.clientY-y)
    }
  }
  note.onkeydown = e => {
    const step = {ArrowLeft:[-10,0], ArrowRight:[10,0], ArrowUp:[0,-10], ArrowDown:[0,10]}[e.key]
    if (!step) return
    e.preventDefault()
    move(note.offsetLeft+step[0],note.offsetTop+step[1])
  }
}
const pad = document.querySelector('#pad'), ink = document.querySelector('#ink')
function point(e) {
  const r = pad.getBoundingClientRect()
  return [(e.clientX-r.left)*500/r.width,(e.clientY-r.top)*330/r.height].map(Math.round).join(' ')
}
pad.onpointerdown = e => {
  if (!e.isPrimary || e.button) return
  pad.setPointerCapture(e.pointerId)
  const path = document.createElementNS('http://www.w3.org/2000/svg','path')
  ink.append(path)
  let line = 'M'+point(e)+'l0 .1'
  path.setAttribute('d',line)
  pad.onpointermove = m => {
    if (pad.hasPointerCapture(m.pointerId)) path.setAttribute('d',line+='L'+point(m))
  }
}
document.querySelector('#clear').onclick = () => ink.replaceChildren()
