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
const one = selector => document.querySelector(selector)
const media = one('.media'), msg = one('#filemsg')
function showFile(file) {
  if (!file || !/^image\/(jpeg|png|gif|webp)$/.test(file.type)) {
    msg.textContent = 'Choose a JPG, PNG, GIF or WebP file.'
    return
  }
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    const sample = one('#sample')
    if (sample.src.startsWith('blob:')) URL.revokeObjectURL(sample.src)
    sample.src = url
    sample.alt = file.name
    sample.style.objectFit = 'contain'
    sample.style.background = '#fffcf4'
    msg.textContent = 'Preview only. Your file stays on this device.'
  }
  img.onerror = () => { URL.revokeObjectURL(url); msg.textContent = 'Could not open that image.' }
  img.src = url
}
media.ondragover = e => {e.preventDefault();media.classList.add('over')}
media.ondragleave = () => media.classList.remove('over')
media.ondrop = e => {e.preventDefault();media.ondragleave();showFile(e.dataTransfer.files[0])}
one('.filepick input').onchange = e => showFile(e.target.files[0])
function choices(selector,select) {
  const buttons = document.querySelectorAll(selector+' button')
  buttons.forEach((btn,i) => btn.onclick = () => {
    buttons.forEach(b => b.setAttribute('aria-pressed',String(b===btn)))
    select(btn,i)
  })
}
choices('.swatches',(b,i)=>{
  const surface = one('#surface'), dark = [2,4,5].includes(i)
  surface.style.backgroundColor = b.style.getPropertyValue('--chip')
  surface.style.color = dark ? 'white' : '#192330'
  surface.style.setProperty('--grid',dark?'#ffffff24':'#22334422')
  surface.classList.toggle('dots',i!==3 && i!==4)
  one('#surfaceName').textContent = b.title
})
let duration=1500, remaining=duration, endTime, ticking=null
const start = one('#run')
function paintClock(){
  const seconds = Math.ceil(remaining)
  one('.ring output').textContent = [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  one('.ring').style.setProperty('--elapsed',100*(1-remaining/duration)+'%')
}
function pauseClock(){
  clearInterval(ticking)
  ticking=null
  start.textContent='▶ Start'
}
function tick(){
  remaining=Math.max(0,(endTime-Date.now())/1000)
  if(!remaining) pauseClock()
  paintClock()
}
start.onclick=()=>{
  if(ticking!==null){tick();pauseClock();return}
  if(!remaining) remaining=duration
  endTime=Date.now()+remaining*1000
  start.textContent='Ⅱ Pause'
  ticking=setInterval(tick,200)
  tick()
}
one('#reset').onclick=()=>{pauseClock();remaining=duration;paintClock()}
choices('.modes',(b,i)=>{
  duration=[1500,300,900][i]
  one('.ring small').textContent=['FOCUS','BREAK','LONG BREAK'][i]
  one('#reset').onclick()
})
let audio, master, active=-1
const level=one('.soundbox input')
function stopAudio(){
  if(audio) audio.close()
  audio=master=null
  active=-1
  one('#playing').textContent='Choose a sound'
  document.querySelectorAll('.sounds button').forEach(b=>b.setAttribute('aria-pressed','false'))
}
level.oninput=()=>{if(master) master.gain.setTargetAtTime(level.value/240,audio.currentTime,.04)}
choices('.sounds',(button,i)=>{
  const previous=active
  stopAudio()
  if(previous===i)return
  try {
    audio=new AudioContext()
    const ctx=audio
    ctx.resume().catch(()=>{if(audio===ctx){stopAudio();one('#playing').textContent='Audio unavailable'}})
    master=ctx.createGain()
    master.gain.value=0
    master.connect(ctx.destination)
    level.oninput()
    const buffer=ctx.createBuffer(1,ctx.sampleRate*9,ctx.sampleRate)
    const data=buffer.getChannelData(0)
    for(let k=0;k<data.length;k++)data[k]=Math.random()*2-1
    const bed=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    bed.buffer=buffer;bed.loop=true
    filter.frequency.value=[5100,950,560,430,310,650][i]
    gain.gain.value=[.54,.68,1.3,1.1,1.4,.47][i]
    bed.connect(filter).connect(gain).connect(master)
    const lfo=ctx.createOscillator(),depth=ctx.createGain()
    depth.gain.value=gain.gain.value*[.08,.24,.8,.28,.66,.18][i]
    lfo.frequency.value=[.16,.13,.11,.64,.21,.18][i]
    lfo.connect(depth).connect(gain.gain);lfo.start();bed.start()
    if([1,3,5].includes(i)){
      const fx=ctx.createBufferSource()
      const loop=ctx.createBuffer(1,ctx.sampleRate*13,ctx.sampleRate),out=loop.getChannelData(0)
      for(let t=.25;t<12.6;t+=i===3?.05+Math.random()*.45:.65+Math.random()*2){
        const freq=i===1?1800+Math.random()*900:3900
        for(let k=0;k<ctx.sampleRate*.32;k++){
          const x=k/ctx.sampleRate
          out[Math.floor(t*ctx.sampleRate)+k]+=i===3?(Math.random()-.5)*Math.exp(-100*x):.12*Math.sin(2*Math.PI*x*(freq+(i===1?1200*x:0)))*Math.sin(Math.PI*x/.32)**2*Math.cos(x*(i===1?21:75))**2
        }
      }
      fx.buffer=loop;fx.loop=true;fx.connect(master);fx.start()
    }
    active=i
    button.setAttribute('aria-pressed','true')
    one('#playing').textContent=button.title+' · Tap to stop'
  } catch {stopAudio();one('#playing').textContent='Audio unavailable'}
})
window.addEventListener('pagehide',stopAudio)

const gallery = document.querySelector('.show')
if (gallery) {
  const cards = Array.from(gallery.querySelectorAll('.deck button'))
  const viewer = gallery.querySelector('dialog')
  let current = 0
  function bringForward(index) {
    current = (index + cards.length) % cards.length
    cards.forEach((card,i) => {
      card.dataset.slot = ['front','left','right'][(i-current+cards.length)%cards.length]
      card.setAttribute('aria-label',(i===current?'Enlarge ':'Show ')+card.dataset.name)
    })
    gallery.querySelector('figcaption span').textContent = cards[current].dataset.name
  }
  cards.forEach((card,i) => card.onclick = () => {
    if (current !== i) return bringForward(i)
    const source = card.querySelector('img')
    const image = viewer.querySelector('img')
    image.src = source.src
    image.alt = source.alt
    viewer.showModal()
  })
  gallery.querySelector('figcaption button:first-child').onclick = () => bringForward(current-1)
  gallery.querySelector('figcaption button:last-child').onclick = () => bringForward(current+1)
  gallery.onkeydown = e => {
    if (viewer.open || !['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    bringForward(current+(e.key==='ArrowRight'?1:-1))
    if (cards.includes(e.target)) cards[current].focus()
  }
  viewer.onclick = e => {if (e.target===viewer) viewer.close()}
}
