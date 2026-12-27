import {analyze} from './engine.mjs'

const $=q=>document.querySelector(q)
const all=q=>[...document.querySelectorAll(q)]
const make=(tag,text='',cls='')=>{
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text)el.textContent=text
  return el
}
const demos={
  orders:[
    ['december.csv','order_id,Full Name,City,subtotal,Legacy Ref\n1001,Ada Finch,Leeds,42.50,Q9\n1002,Theo Reed,York,91.00,P4'],
    ['january.csv','Order ID,City,full_name,subtotal,currency\n1003,"Bath, UK",Lin Park,9.50,GBP\n1004,Derby,Nia Sage,19.00,GBP']
  ],
  duplicate:[
    ['accounts.csv','account_id,Account ID,city,region\n12,72,Oslo,NO'],
    ['ledger.csv','Account ID,region,city\n34,CA,Ottawa']
  ],
  invalid:[
    ['inventory.csv','sku,description,stock\n12,"Small, red",5\n13,Blue'],
    ['catalog.csv','sku,description,stock\n14,Green,9']
  ],
  blank:[['Source CSV',''],['Target CSV','']]
}
const colors={rename:'amber',moved:'sky',same:'purple',added:'green',removed:'rose',resolve:'amber'}
const labels={rename:'Rename',moved:'Moved',same:'Same',added:'Added',removed:'Removed',resolve:'Review'}
const titleCase={source:'Source',target:'Target'}
let current,timer,notice,revision=0
function toast(text){
  clearTimeout(notice)
  $('#notice').textContent=text
  notice=setTimeout(()=>$('#notice').textContent='',2400)
}
function dialog(title,...items){
  $('#heading').textContent=title
  $('#detail').replaceChildren(...items.map(v=>typeof v==='string'?make('p',v):v))
  $('#modal').showModal()
}
$('#guide').onclick=()=>dialog('Reading a column map',
  'Paste a CSV in either editor, load an example or open a UTF-8 file. Table Trace compares the two snapshots locally. Select a field to see its mapping.',
  'A solid line links one source field to one target. A crossing shows a change of position. A dashed end shows an addition, removal or conflict.',
  'Case, spacing, dots, hyphens and underscores can suggest a rename. Repeated names or empty keys need review. Change the headers in the editors to disambiguate them.',
  'Exports include header names, positions, row counts and errors. Body values stay out of the JSON. The manifest cannot rewrite a CSV.',
  'Each snapshot supports 256 columns and 524,288 UTF-16 code units. Files must also be at most 2 MiB. Opening another example replaces both editors.')
function describe(side,index){
  const name=current[side].headers[index-1]
  const match=current.columns.find(c=>side==='source'?c.origin===index:c.position===index)
  const conflict=current.conflicts.find(c=>c[side].includes(index))
  const lines=[make('code',JSON.stringify(name))]
  if(conflict){
    lines.push(conflict.kind==='empty_name'?'This label has no usable key. Give the field a distinct name.':
      'More than one field shares the same key. Give each a distinct label before matching.')
    for(const part of ['source','target']){
      if(conflict[part].length)lines.push(titleCase[part]+' positions '+conflict[part].join(', '))
    }
  }else if(match?.origin){
    const old=current.source.headers[match.origin-1],next=current.target.headers[match.position-1]
    lines.push('Source '+match.origin+' → Target '+match.position,
      make('code',JSON.stringify(old)+' → '+JSON.stringify(next)))
    if(match.kind==='rename')lines.push('Suggested rename. These two labels have one matching key. Confirm that they still mean the same thing.')
    else lines.push(match.moved?'The spelling is unchanged. The column moved.':'The spelling and position are unchanged.')
  }else lines.push(side==='source'?'No target label matches. Review the removal before migrating.':
    'A new target field needs a value or a default.')
  dialog(titleCase[side]+' field '+index,...lines)
}
function mark(row){
  const kind=row.kind==='resolve'?'resolve':row.kind==='add'?'added':
    row.kind==='rename'?'rename':row.moved?'moved':'same'
  return {kind,moved:row.moved}
}
const tone=k=>'var(--'+colors[k]+')'
function focusGroup(key){
  for(const item of all('#wires [data-path]')){
    const same=key===item.dataset.path
    if(item.tagName==='BUTTON')item.classList.toggle('is-active',same)
    else item.classList.toggle('soft',!!key&&!same)
  }
}
function node(side,i,key,kind,alsoMoved=false){
  const name=current[side].headers[i-1]
  const action=labels[kind]+(kind==='rename'&&alsoMoved?' + move':'')
  const b=make('button','','node is-'+kind)
  b.dataset.path=key
  b.style.setProperty('--c',tone(kind))
  b.title=name+' · '+action
  b.setAttribute('aria-label',titleCase[side]+' '+i+', '+(name||'unnamed')+', '+action)
  b.append(make('small',String(i).padStart(2,'0')),make('strong',name||'(empty)'))
  if(side==='target'){
    const label=make('span','','action')
    label.innerHTML='<svg aria-hidden="true"><use href="#'+kind+'"/></svg>'
    label.append(document.createTextNode(action));b.append(label)
  }
  b.onfocus=b.onpointerenter=()=>focusGroup(key)
  b.onblur=b.onpointerleave=()=>focusGroup('')
  b.onclick=()=>describe(side,i)
  return b
}
function wire(from,to,kind,key){
  const shape=document.createElementNS('http://www.w3.org/2000/svg','path')
  const a=from?from*60-30:0,b=to?to*60-30:0
  const d=from&&to?'M0 '+a+' C165 '+a+' 195 '+b+' 360 '+b:from?'M0 '+a+'H92':'M268 '+b+'H360'
  shape.setAttribute('d',d);shape.setAttribute('stroke',tone(kind))
  if(!from||!to)shape.setAttribute('stroke-dasharray','5 6')
  shape.dataset.path=key
  $('#links').append(shape)
}
function explain(){
  const output=$('#alerts')
  output.replaceChildren()
  for(const side of ['source','target']){
    const {issues,omitted}=current[side]
    for(const error of issues.slice(0,6)){
      output.append(make('p',titleCase[side]+' · record '+error.record+', field '+error.column+' — '+error.message))
    }
    if(issues.length+omitted>6)output.append(make('p',(issues.length+omitted-6)+' more issues on this side.'))
  }
  if(current.conflicts.length)output.append(make('p','Review conflicting headers. Select a marked field for details.'))
}
function map(){
  const {source,target,status,columns,removed,conflicts}=current
  $('#before').replaceChildren();$('#after').replaceChildren();$('#links').replaceChildren()
  const legend=$('#legend')
  legend.replaceChildren()
  const blocked=status==='invalid'
  for(const sel of ['.titles','#wires','#legend'])$(sel).hidden=blocked
  const size=p=>p.headers.length+(p.headers.length===1?' field':' fields')
  $('#counts').textContent=blocked?'Check CSV structure':size(source)+' → '+size(target)
  explain()
  if(blocked)return
  const height=60*Math.max(source.headers.length,target.headers.length)
  $('#links').setAttribute('viewBox','0 0 360 '+height)
  const count=k=>columns.filter(row=>row.kind===k).length
  const tally=[
    ['rename',count('rename'),'renamed'],['moved',columns.filter(c=>c.moved).length,'moved'],
    ['added',count('add'),'added'],['removed',removed.length,'removed'],
    ['resolve',conflicts.length,'to review']
  ]
  for(const [key,n,label] of tally){
    const item=make('span',n+' '+label)
    item.style.setProperty('--c',tone(key))
    item.prepend(make('i'))
    if(n||key!=='resolve')legend.append(item)
  }
  const index=new Map(columns.filter(c=>c.origin).map(c=>[c.origin,c]))
  for(let i=1;i<=source.headers.length;i++){
    const row=index.get(i)
    const {kind,moved}=row?mark(row):{kind:removed.includes(i)?'removed':'resolve',moved:false}
    $('#before').append(node('source',i,'s'+i,kind,moved))
    wire(i,row?.position,kind,'s'+i)
  }
  for(const row of columns){
    const {kind,moved}=mark(row),key=row.origin?'s'+row.origin:'t'+row.position
    $('#after').append(node('target',row.position,key,kind,moved))
    if(!row.origin)wire(null,row.position,kind,key)
  }
}
const editors=['source','target'].map(side=>{
  const pane=$('#'+side),input=pane.querySelector('textarea'),name=pane.querySelector('h2')
  const file=pane.querySelector('input'),lines=pane.querySelector('pre')
  let count=1,reading=0
  function numbers(){
    const h=parseFloat(getComputedStyle(input).lineHeight)
    const offset=Math.floor(input.scrollTop/h)
    lines.textContent=Array.from({length:9},(_,n)=>offset+n+1).filter(x=>x<=count).join('\n')
    const top=parseFloat(getComputedStyle(input).paddingTop)-input.scrollTop%h
    lines.style.paddingTop=Math.max(0,top)+'px'
    lines.style.transform='translateY('+Math.min(0,top)+'px)'
  }
  function update(){
    count=Math.max(1,(input.value.match(/\n/g)||[]).length+1)
    numbers()
  }
  function put(title,text){
    input.value=text;name.textContent=title;name.title=title
    input.scrollTop=0;input.scrollLeft=0
    update()
  }
  async function read(f){
    if(!f)return
    const epoch=revision,ticket=++reading
    try{
      if(f.size>2*1024*1024)throw new Error('File too large')
      const data=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer())
      if(epoch!==revision||ticket!==reading)return
      put(f.name,data)
      recalculate()
    }catch{
      if(epoch!==revision||ticket!==reading)return
      $('#file-error').hidden=false
      $('#file-error').textContent='Choose a UTF-8 CSV file up to 2 MiB. Your current snapshots are unchanged.'
    }finally{file.value=''}
  }
  pane.querySelector('button').onclick=()=>file.click()
  file.onchange=()=>read(file.files[0])
  pane.ondragover=e=>{
    if(!e.dataTransfer.types.includes('Files'))return
    e.preventDefault();pane.classList.add('drop')
  }
  pane.ondragleave=()=>pane.classList.remove('drop')
  pane.ondrop=e=>{
    pane.classList.remove('drop')
    if(e.dataTransfer.files.length){e.preventDefault();read(e.dataTransfer.files[0])}
  }
  input.oninput=()=>{
    reading++;name.textContent=side+'.csv';name.title=name.textContent
    update();clearTimeout(timer);$('#export').disabled=true
    timer=setTimeout(recalculate,90)
  }
  input.onscroll=numbers
  window.addEventListener('resize',numbers)
  return {put,get:()=>[name.textContent,input.value]}
})
function recalculate(){
  clearTimeout(timer);$('#file-error').hidden=true
  current=JSON.parse(analyze(...editors.map(item=>item.get()[1])))
  $('#export').disabled=current.status==='invalid'
  $('#json').textContent=JSON.stringify(current,null,2)
  map()
}
function populate(pair){
  revision++
  editors.forEach((editor,i)=>editor.put(...pair[i]))
  recalculate()
}
function panel(name){
  for(const q of ['map','json']){
    $('#'+q).hidden=name!==q
    $('[data-panel='+q+']').setAttribute('aria-pressed',String(name===q))
  }
}
for(const b of all('[data-panel]'))b.onclick=()=>panel(b.dataset.panel)
$('#examples').onchange=e=>{
  populate(demos[e.target.value])
  panel('map')
  e.target.value=''
}
$('#swap').onclick=()=>populate(editors.map(item=>item.get()).reverse())
$('#export').onclick=()=>{
  const a=make('a')
  a.download='table-trace.json'
  a.href=URL.createObjectURL(new Blob([$('#json').textContent+'\n'],{type:'application/json'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  toast(current.status==='review'?'Review manifest prepared':'Manifest prepared')
}
populate(demos.orders)
