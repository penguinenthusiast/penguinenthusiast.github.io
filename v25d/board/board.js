const $ = selector => document.querySelector(selector);
const view = $('#viewport'), art = $('#artboard'), bounds = $('#bounds'), dialog = $('#lightbox');
const base = location.protocol === 'file:' ? 'http://127.0.0.1:8126/prototypes/v25d/' : new URL('../', location.href).href;
$('.launch').href = base;
const frames = {
  entrance:['The lake entrance',''], bridge:['Project results on the bridge','#work'], variant:['Variant · The scroll archive','#/work/variant'],
  index:['Project index','?open=index'], case:['Variant · Original case study','../../variant/docs/case-study.html'],
  phone:['Phone · The lake',''], 'index-phone':['Phone · Project index','?open=index'], 'phone-cohort':['Phone · Cohort Atlas','#/work/cohort'],
  'new-ligand':['Ligand · The apothecary','#/work/ligand'], 'new-cohort':['Cohort Atlas · The rooftop bath','#/work/cohort'],
  'new-folio':['Folio · The fox shrine','#/work/folio'], part1:['Variant · Test result','?stop=1#/work/variant'],
  part2:['Variant · Evidence measures','?stop=2#/work/variant'], part3:['Variant · Sources','?stop=3#/work/variant'],
  token:['A note from the tanuki',''],book:['Bath token journal','?open=tokens'],outreach:['Contact Micaela','#contact'],
  before:['Checkpoint · Entrance'], 'phone-before':['Checkpoint · Mobile'], 'variant-before':['Checkpoint · Archive'],
};
const image = key => `<button class="frame" data-frame="${key}" aria-label="Inspect ${frames[key][0]}"><img alt="${frames[key][0]}" src="frames/${key}.jpg" draggable="false"></button>`;
const title = (n, small, name, text) => `<div class="title-row"><div><div class="tag">${n} / 05 &nbsp; · &nbsp; ${small}</div><h1>${name}</h1></div><div><p>${text}</p></div></div>`;
const note = (n,name,text) => `<div class="note"><span class="tiny">${n}</span><h3>${name}</h3><p>${text}</p></div>`;
const cap = (id,label) => `<div class="label"><span class="number">${id}</span>${label}</div>`;
const node = (cl,id,name,key,desc) => `<figure class="node ${cl}">${cap(id,name)}${image(key)}<p>${desc}</p></figure>`;
const choices = (names) => `<div class="switches">${names.map((name,i)=>`<button data-choice="${i}" aria-pressed="${i===0}">${name}</button>`).join('')}</div>`;
const sheets = {
 flow:()=>`${title('01','MICAELA MONTINOLA','Two ways into the work','Follow a lantern into a room, or use the index to open a case study in two clicks. Each route leads to the same evidence.')}
 <div class="legend"><span>Guided visit</span><span>Direct access</span></div>
 <div class="stage"><canvas width="2768" height="1300" aria-hidden="true"></canvas>
 ${node('start','01','Meet Micaela','entrance','Name, field and research approach share the first screen. The lanterns stay visible and interactive.')}
 ${node('a','A1','Cross the bridge','bridge','Compare four findings, then choose a lantern.')}
 ${node('c','A2','Enter a project room','variant','Jump to results, numbers or original sources.')}
 ${node('b','B1','Open the index','index','Compare all four findings in a single list.')}
 ${node('d','B2','Inspect the evidence','case','Read the original methods, results and limitations.')}
 </div>`,
 review:()=>`${title('02','VISUAL AUDIT','Where the painting got lost','Drag the divider to compare the opening, archive and phone layouts with the original Git checkpoint, e5c5cbf.')}
 <div class="compare"><div>${choices(['Lake entrance','Archive','Phone'])}<div id="pair"></div></div><div class="notes" id="review-notes"></div></div>`,
 rooms:()=>`${title('03','CONTENT STRATEGY','Four rooms, four decisions','The original portfolio asks whether a model earned its place. The rooms make those decisions visible, including the work that favored a simpler method.')}
 <div class="room-grid">${[
 ['variant','01 · SCROLL ARCHIVE','Variant','Ledgers and scrolls represent the sources behind a claim. Two rows of lights compare correct outcomes.','94% with AI · 60% with rules','variant/docs/case-study.html','Read the study'],
 ['new-ligand','02 · APOTHECARY','Ligand','The jars separate four chemical families. The kettle makes a slow agent easy to compare with a fixed workflow.','3 ms fixed · 10,944 ms with AI','ligand/docs/case-study.html','Read the study'],
 ['new-cohort','03 · ROOFTOP BATH','Cohort Atlas','Stars represent the 1,793 patients. The two waterlines show how little the survival score changed.','+0.013 · 95% CI −0.002 to +0.027','cohort_atlas/docs/explorer/index.html','Open the cohort explorer'],
 ['new-folio','04 · FOX SHRINE','Folio','Eleven tablets stand for eleven questions. Four red marks show where the search could only support a broader answer.','0 unsupported claims out of 55','folio/docs/reading-room/index.html','Visit the reading room']
 ].map(([key,no,name,copy,value,url,link])=>`<article class="room">${image(key)}<div><span class="tiny">${no}</span><h3>${name}</h3><p>${copy}</p><strong>${value}</strong><a href="${base}../../${url}" target="_blank" rel="noopener">${link} ↗</a></div></article>`).join('')}</div>
 <div class="callout"><strong>Next design test</strong>Let readers compare the four decisions side by side. Ask whether they can identify the project that dropped its AI agent and explain why.</div>`,
 mobile:()=>`${title('04','RESPONSIVE FLOW','A shorter path on a phone','The first view reserves space for the architecture. The book stays within reach, even when the desktop navigation disappears.')}
 <div class="phones">${[
 ['01','Arrive','phone','An open view of the roof, then the name and a single primary action.'],
 ['02','Choose','index-phone','Compare all four findings without scrolling through the world.'],
 ['03','Read','phone-cohort','The finding and the case study appear together on first entry.']
 ].map(([i,n,k,d])=>`<figure class="phone">${cap(i,n)}${image(k)}<p>${d}</p></figure>`).join('')}
 <div class="notes">${note('01 · ORIENTATION','Keep a way back','The top arrow returns to the matching lantern. The chapter control stays within thumb reach as the visitor reads.')}
 ${note('02 · ACCESS','Offer a still visit','Reduced motion starts in quiet mode. Visitors can turn motion on again. If WebGL fails, the reading view keeps the paintings and links.')}
 ${note('03 · NEXT TEST','Ask a first-time visitor','Can they reach a case study without a tutorial, return to the same project, and contact Micaela? Check the flow on a real phone with a changing browser toolbar.')}</div></div>`,
 life:()=>`${title('05','INTERACTION NOTES','Motion with a purpose','Tokens reveal details about Micaela’s research practice. The visitor can ignore every collectible and still reach all four projects.')}
 <div class="life"><div>${choices(['Greet a spirit','Token journal','Test result','Numbers','Sources','Contact'])}<div id="life-frame"></div></div>
 <div class="notes">${note('01 · THE WATER','Follow the swim direction','Depth changes shift a koi sideways in perspective. Projecting the spine along that motion reduces sliding. A contact shadow seats the tanuki on the planks.')}
 ${note('02 · THE SKY','Protect the silhouette','A hard horizontal edge cut off the chimney smoke in portrait view. A soft alpha falloff and more sky keep the plume continuous. The rooftop moon now clears the navigation.')}
 ${note('03 · THE CONTROLS','Let the scene rest','Opening the journal pauses the scene. Quiet mode rests between inputs. Individual archive hotspots now take the reader to the matching citation or cost figure.')}
 ${note('04 · FUTURE IDEA','A research trail','Let visitors pin one result per room and bring the choices to a single comparison sheet. Test whether the saved findings help them recall the work.')}</div></div>`
};
const audits = [
 ['before','entrance',[
 ['01 · COMPOSITION','Give the inn a silhouette','The old title crossed the luminous upper windows. A two-line signature, a small vermilion seal and an indigo wash keep the lettering on the darker shore.'],
 ['02 · LEGIBILITY','Keep instructions off faces','The hint and separate ink blots covered the tanuki and lantern spirit. The short invitation now sits on the bottom edge.'],
 ['03 · NAVIGATION','Make the work obvious','The gold button leads to the bridge. A book in the header opens all four findings and direct links.']]],
 ['variant-before','variant',[
 ['01 · HIERARCHY','Lead with a decision','The introduction filled the screen with two long explanations and an analogy. The new opening states what the tool does and how it performed.'],
 ['02 · ACCESS','Put evidence on entry','A reader used to pass three numbers before reaching the case study. The first screen now links to it and the project plans.'],
 ['03 · WAYFINDING','Name the next step','The chapter control shows where the reader is. The scroll, shelves and tassels also act as project-specific navigation.']]],
 ['phone-before','phone',[
 ['01 · LAYOUT','Give the roof more space','An overlapping headline and a dense instruction line made the bridge hard to see. A lower text block leaves the upper storeys open.'],
 ['02 · CONTROLS','Keep a compact header','The quiet switch used to wrap. It now fits next to the token journal. The index also provides access to About and Contact.'],
 ['03 · CHECK AGAIN','Watch the smallest width','At narrow widths, check long email addresses and glyphs after fonts load. Keep the name, index and actions inside both edges.']]]
];
const lifeFrames=[['token','The tanuki shares a note about defining the test first. The token count reflects collection order.'],['book','All seven spirits have a place in the journal. Collected notes remain available in the same browser after reload.'],['part1','In Variant, the painted shelf lights echo the outcome comparison. Exact results stay in the text.'],['part2','Each metric explains what was counted and why the number matters.'],['part3','The sources sit alongside the next project and the route back to the bridge.'],['outreach','A working email link, GitHub and LinkedIn replace the placeholder destinations.']];
function select(i){
 document.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.choice===i));
 if($('#pair')){
  const [a,b,list]=audits[i];
  $('#pair').innerHTML=`<div class="compare-box ${i===2?'portrait':''}"><img src="frames/${b}.jpg" alt="${frames[b][0]}"><img class="was" src="frames/${a}.jpg" alt="${frames[a][0]}"><i></i><span>Before</span><span>After</span><input type="range" min="0" max="100" value="49" aria-label="Width of before image"></div><div class="inspect"><button data-frame="${a}">Inspect checkpoint</button><button data-frame="${b}">Inspect redesign</button></div>`;
  $('#pair input').oninput=e=>e.target.parentElement.style.setProperty('--split',e.target.value+'%');
  $('#review-notes').innerHTML=list.map(n=>note(...n)).join('');
 } else if($('#life-frame')) {
  const [key,desc]=lifeFrames[i];$('#life-frame').innerHTML=image(key)+`<p class="caption-text">${desc}</p>`;
 }
}
function draw(){
 const canvas=art.querySelector('canvas');if(!canvas)return;
 const g=canvas.getContext('2d');g.scale(2,2);g.lineWidth=2.25;g.lineJoin='round';g.lineCap='round';
 const link=(x,y,u,v,dash=false,vertical=false)=>{
  g.strokeStyle=g.fillStyle=dash?'#aa4b2c':'#24665f';g.setLineDash(dash?[7,6]:[]);
  g.beginPath();g.moveTo(x,y);
  if(vertical)g.lineTo(u,v);else g.bezierCurveTo((x+u)/2+15,y,(x+u)/2-15,v,u,v);
  g.stroke();g.setLineDash([]);g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill();
  g.save();g.translate(u,v);if(vertical)g.rotate(Math.PI/2);g.beginPath();g.moveTo(-9,-5);g.lineTo(0,0);g.lineTo(-9,5);g.stroke();g.restore();
 };
 link(424,310,497,154);link(424,339,497,505,true);link(900,154,982,154);link(900,505,982,505,true);
};
let zoom=1,fitZoom=1,active='flow';
function resize(z){
 const w=view.clientWidth,h=view.clientHeight;
 fitZoom=Math.min(w/1480,h/850);
 zoom=z??fitZoom;
 const W=Math.round(1480*zoom),H=Math.round(850*zoom);
 bounds.style.width=W+'px';bounds.style.height=H+'px';bounds.style.marginTop=Math.max(0,(h-H)/2)+'px';
 art.style.transform='scale('+zoom+')';$('#scale').value=Math.round(zoom*100)+'%';
}
function render(v){
 if(!Object.hasOwn(sheets,v))v='flow';active=v;
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));
 art.className=v==='flow'?'flow':'';art.innerHTML=sheets[v]();draw();select(0);
 $('#page').textContent='0'+(Object.keys(sheets).indexOf(v)+1)+' / 05   ·   '+$('[data-view="'+v+'"]').textContent;
 resize();view.scrollTo(0,0);
}
function zoomBy(amount){
 const old=zoom, x=(view.scrollLeft+view.clientWidth/2)/old, y=(view.scrollTop+view.clientHeight/2)/old;
 resize(Math.max(fitZoom*.7,Math.min(2.5,zoom*amount)));view.scrollTo(x*zoom-view.clientWidth/2,y*zoom-view.clientHeight/2);
}
$('#fit').onclick=()=>{resize();view.scrollTo(0,0)};$('#plus').onclick=()=>zoomBy(1.2);$('#minus').onclick=()=>zoomBy(1/1.2);
addEventListener('resize',()=>resize());
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.view){location.hash=b.dataset.view;render(b.dataset.view);b.scrollIntoView({block:'nearest',inline:'nearest'})}
 if(b.dataset.choice!=null)select(+b.dataset.choice);
 const key=b.dataset.frame;if(!key)return;
 const [desc,href]=frames[key];const img=dialog.querySelector('img');img.src='frames/'+key+'.jpg';img.alt=desc;
 dialog.querySelector('.caption').innerHTML=desc+(href!=null?`<a target="_blank" rel="noopener" href="${base+href}">Open live ↗</a>`:'');dialog.showModal();
});
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
let drag;
view.onpointerdown=e=>{if(e.pointerType!=='mouse'||e.target.closest('button,a,input')||e.button!==0)return;drag=[e.clientX,e.clientY,view.scrollLeft,view.scrollTop];view.setPointerCapture(e.pointerId);view.classList.add('dragging')};
view.onpointermove=e=>{if(drag)view.scrollTo(drag[2]+drag[0]-e.clientX,drag[3]+drag[1]-e.clientY)};
view.onlostpointercapture=()=>{drag=null;view.classList.remove('dragging')};
addEventListener('hashchange',()=>{if(location.hash.slice(1)!==active)render(location.hash.slice(1))});
render(location.hash.slice(1));
