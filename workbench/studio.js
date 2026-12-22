// Original Web Audio instrument. No product assets, proprietary DSP, or external samples.
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
function saveFile(name,blob){
 const u=URL.createObjectURL(blob),a=document.createElement('a');
 a.download=name;a.href=u;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000)
}
function wav(buffer){
 const frames=buffer.length,rate=buffer.sampleRate,data=new DataView(new ArrayBuffer(44+4*frames));
 function tag(i,s){for(let c of s)data.setUint8(i++,c.charCodeAt(0))}
 function n(i,v){data.setUint32(i,v,true)}
 tag(0,'RIFF');n(4,36+4*frames);tag(8,'WAVEfmt ');n(16,16);n(20,131073);n(24,rate);n(28,rate*4);n(32,1048580);tag(36,'data');n(40,frames*4);
 for(let ch=0;ch<2;ch++){const a=buffer.getChannelData(ch);for(let j=0;j<frames;j++)data.setInt16(44+4*j+2*ch,Math.max(-1,Math.min(1,a[j]))*32767,true)}
 return new Blob([data],{type:'audio/wav'})
}
function airea(){
 const presets=[
 ['Still Waters',78,[[41,57,60,64,67],[40,55,59,62,67],[45,55,60,64,71],[43,53,57,60,64]],['Fmaj9','Em7','Am9','G13sus']],
 ['Afterglow',92,[[38,53,57,60,64],[43,53,57,59,64],[36,52,55,59,62],[45,55,59,60,64]],['Dm9','G13','Cmaj9','Am9']],
 ['Blue Hour',68,[[39,55,58,62,65],[43,53,58,62,69],[36,51,55,58,62],[41,55,58,60,63]],['E♭maj9','Gm9','Cm9','F9sus']]
 ];
 let ctx,timer,next,step=0,bus,playing=false,gen=0;
 const parts=['Keys','Strings','Pulse','Bass'],levels=[77,43,38,59],muted=[false,false,false,false];
 $('workspace').innerHTML=`<section class="instrument" data-finish="Obsidian">
 <div class="inshead"><div><h2>AIREA</h2><small>BY NOVALEN†I</small></div><select id="finish" aria-label="Finish"><option>Obsidian</option><option>Verdant</option><option>Opal</option></select></div>
 <div class="sky"><div class="skytext"><div class="kicker">Choose a song</div><select aria-label="Progression" id="song">${presets.map((p,i)=>'<option value="'+i+'">'+p[0]+'</option>').join('')}</select></div>
 <svg viewBox="0 0 800 170" preserveAspectRatio="none" aria-hidden="true">${many(44,j=>'<path d="M -5 '+(120+j)+' Q 180 '+(30+j*4)+' 335 '+(112+j)+' T 570 '+(58+j*2)+' T 815 '+(116-j)+'" fill="none" stroke="currentColor" opacity="'+(.17+j/115)+'"/>')}</svg>
 <div class="halo"></div></div>
 <div id="chords"></div>
 <div class="strip"><button id="listen" class="primary">▶ Play</button><label>Tempo <input id="tempo" type="range" min="60" max="125" value="78"><output id="speed">78 BPM</output></label>
 <label>Key shift<select id="trans">${many(13,j=>'<option '+(j===6?'selected':'')+' value="'+(j-6)+'">'+(j-6)+'</option>')}</select></label><button id="bounce">Export WAV</button></div>
 <div class="mixer">${parts.map((p,i)=>`<div><button id="mute${i}" aria-pressed="false" aria-label="Mute ${p}">${p}</button><input aria-label="${p} volume" id="vol${i}" type="range" value="${levels[i]}"></div>`).join('')}</div>
 <div class="piano">${many(15,j=>'<button aria-label="Play note '+j+'" data-midi="'+(60+[0,2,4,5,7,9,11][j%7]+12*Math.floor(j/7))+'">'+(j%7===0?'C'+(4+Math.floor(j/7)):'')+'</button>')}${many(14,j=>[2,6].includes(j%7)?'':'<button class="sharp" aria-label="Sharp note '+j+'" style="left:'+((j+1)*100/15-2)+'%" data-midi="'+(61+[0,2,4,5,7,9,11][j%7]+12*Math.floor(j/7))+'"></button>')}</div>
 <div id="error" role="alert"></div><p class="foot">Press Play, then tap the keys to play along. Tap a layer name to mute it. WAV saves the backing loop only.</p></section>`;
 const preset=()=>presets[+$('song').value],beat=()=>60/+$('tempo').value;
 function chain(c){
  const dry=c.createGain(),conv=c.createConvolver(),wet=c.createGain(),filter=c.createBiquadFilter(),comp=c.createDynamicsCompressor();
  filter.frequency.value=4900;dry.gain.value=.48;wet.gain.value=.32;comp.threshold.value=-16;comp.ratio.value=4;
  const impulse=c.createBuffer(2,Math.floor(c.sampleRate*2.7),c.sampleRate);
  for(let k=0;k<2;k++){let a=impulse.getChannelData(k);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length)**3.6}
  conv.buffer=impulse;dry.connect(filter);filter.connect(comp);filter.connect(conv).connect(wet).connect(comp);comp.connect(c.destination);return dry
 }
 function note(c,out,key,t,len,part,level){
  if(!level)return;
  const hz=440*2**((key-69)/12),pan=c.createStereoPanner(),env=c.createGain();
  pan.pan.value=part===3?0:Math.sin(key*9)*.36;env.connect(pan).connect(out);
  let a=env.gain,peak=[.15,.055,.105,.32][part]*level,attack=[.009,.36,.012,.03][part];
  a.setValueAtTime(0,t);a.linearRampToValueAtTime(peak,t+attack);a.exponentialRampToValueAtTime(peak*(part===1?.81:part===3?.68:.21),t+len);a.exponentialRampToValueAtTime(.00001,t+len+(part===3?.15:1.05));
  for(let [ratio,volume] of [[[1,1],[2.003,.25],[3.99,.053]],[[.997,1],[1.004,1],[2.01,.23]],[[1,1],[2,.15]],[[1,1],[2,.17]]][part]){
    const o=c.createOscillator(),g=c.createGain();o.type=part===1?'triangle':'sine';o.frequency.value=hz*ratio;g.gain.setValueAtTime(volume,t);
    if(part===0&&ratio>1)g.gain.exponentialRampToValueAtTime(.001,t+.52);
    o.connect(g).connect(env);o.start(t);o.stop(t+len+1.1)
  }
 }
 function schedule(c,out,s,t){
  const b=beat(),ch=preset()[2][Math.floor(s/8)%4].map(n=>n+Number($('trans').value));
  const play=(p,n,l,d=0)=>{if(!muted[p])note(c,out,n,t+d,l*b,p,levels[p]/100)};
  if(s%8===0){ch.slice(1).forEach((n,i)=>{play(0,n,2.8,i*.022);play(1,n,3.88)});play(3,ch[0],3.65)}
  if(s%8!==4)play(2,ch[[1,3,2,4,2,3,4,2][s%8]]+12,.45,s%2?.024:0)
 }
 function audio(){if(!ctx){ctx=new AudioContext();bus=chain(ctx)}if(ctx.state==='suspended')ctx.resume();return ctx}
 function stop(){gen++;clearInterval(timer);playing=false;if(ctx){ctx.close().catch(()=>{});ctx=null}if($('listen')){$('listen').textContent='▶ Play';$('chords').querySelectorAll('button').forEach(b=>b.classList.remove('lit'));$('workspace').classList.remove('playing')}}
 stopAudio=stop;
 function progression(){
  $('chords').innerHTML=preset()[3].map((v,i)=>'<button><small>0'+(i+1)+'</small> '+v+'</button>').join('');
  [...$('chords').children].forEach((b,j)=>b.onclick=()=>{let c=audio();schedule(c,bus,j*8,c.currentTime+.01)})
 }
 progression();$('finish').onchange=e=>$('workspace').firstChild.dataset.finish=e.target.value;
 $('tempo').oninput=()=>$('speed').textContent=$('tempo').value+' BPM';
 $('song').onchange=()=>{stop();$('tempo').value=preset()[1];$('tempo').oninput();progression()};
 parts.forEach((_,i)=>{$('mute'+i).onclick=e=>{muted[i]=!muted[i];e.target.setAttribute('aria-pressed',muted[i])};$('vol'+i).oninput=e=>levels[i]=Number(e.target.value)});
 for(const b of document.querySelectorAll('[data-midi]'))b.onclick=()=>{let c=audio();note(c,bus,+b.dataset.midi+Number($('trans').value),c.currentTime,.78,0,.96)};
 $('listen').onclick=()=>{
  if(playing)return stop();let c=audio(),token=++gen;playing=true;step=0;next=c.currentTime+.05;$('listen').textContent='■ Stop';$('workspace').classList.add('playing');
  timer=setInterval(()=>{if(next<c.currentTime-.2)next=c.currentTime+.02;while(next<c.currentTime+.12){
   let n=step++%32;schedule(c,bus,n,next);if(n%8===0)setTimeout(()=>{if(token===gen)[...$('chords').children].forEach((b,j)=>b.classList.toggle('lit',j===n/8))},Math.max(0,next-c.currentTime)*1000);next+=beat()/2}},30)
 };
 $('bounce').onclick=async e=>{
  let b=e.target;b.disabled=true;b.textContent='Rendering…';
  try{let c=new OfflineAudioContext(2,Math.ceil((16*beat()+4)*44100),44100),out=chain(c);
  for(let i=0;i<32;i++)schedule(c,out,i,i*beat()/2);
  let name='AIREA-'+preset()[0]+'.wav',buf=await c.startRendering();if(b.isConnected)saveFile(name,wav(buf))}
  catch{if(b.isConnected)$('error').textContent='Could not render this track in your browser.'}
  finally{b.disabled=false;b.textContent='Export WAV'}
 }
}
function mount(host,markup){let div=document.createElement('div');div.className='board';div.innerHTML=markup;host.prepend(div);return div}
function ticketDesk(rows,target){
 let dates=[...new Set(rows.map(r=>r.opened_date))].sort(),queues=[...new Set(rows.map(r=>r.category))];
 const box=mount($('out'),`<div class="deskTop"><h3>Queue explorer</h3><select aria-label="Queue" id="segment"><option value="">All queues</option>${queues.map(x=>'<option>'+esc(x)+'</option>').join('')}</select></div>
 <div class="deskTop"><label for="goal">Resolve within <b id="hr"></b></label><input type="range" id="goal" min="1" max="${Math.max(96,target)}" value="${target}"></div>
 <div class="split"><div><div class="kicker">Ticket volume by opening date</div><div id="trend"></div></div><div id="ring"></div></div>
 <div id="drill"></div><div class="deskTop"><h3>Ticket ledger</h3><select id="state" aria-label="Ticket status"><option>All statuses</option><option>Late</option><option>Open</option><option>On time</option></select></div><div id="ledger"></div>`);
 function draw(){
 let q=$('segment').value,hrs=+$('goal').value,sub=rows.filter(r=>!q||r.category===q),counts=new Map(dates.map(d=>[d,0])),state=r=>r.resolved==='0'?'Open':+r.resolution_hours<=hrs?'On time':'Late';
 for(let r of sub)counts.set(r.opened_date,counts.get(r.opened_date)+1);
 const closed=sub.filter(r=>r.resolved==='1'),hits=closed.filter(r=>state(r)==='On time').length,pct=closed.length?Math.round(100*hits/closed.length):0;
 $('hr').textContent=hrs+'h';$('ring').innerHTML='<div class="ring" style="--p:'+pct+'%"><b>'+(closed.length?pct+'%':'—')+'</b></div><small>'+hits+' of '+closed.length+' closed on time</small>';
 let n=Math.min(dates.length,48),bins=Array(n).fill(0);
 dates.forEach((d,j)=>bins[Math.floor(j*n/dates.length)]+=counts.get(d));let max=Math.max(...bins,1);
 $('trend').innerHTML='<div class="columns">'+bins.map((v,j)=>'<div title="'+dates[Math.ceil(j*dates.length/n)]+' · '+v+'" style="height:'+Math.max(1,100*v/max)+'%">'+(n<12?v:'')+'</div>').join('')+'</div><div class="deskTop"><small>'+dates[0]+'</small><small>'+dates.at(-1)+'</small></div>';
 let filtered=sub.filter(r=>$('state').selectedIndex===0||state(r)===$('state').value);
 $('drill').innerHTML='<p>'+sub.length+' tickets · '+(closed.length-hits)+' late · '+(sub.length-closed.length)+' still open. '+(n<dates.length?'Dates grouped into '+n+' intervals. ':'')+'Filters apply to this explorer only.</p>';
 let page=0;function tabulate(){
 $('ledger').innerHTML='<div class="scroll"><table><tr><th>ID</th><th>Queue</th><th>Opened</th><th>Hours</th><th>Status</th></tr>'+filtered.slice(page,page+6).map(r=>'<tr><td>'+esc(r.id)+'</td><td>'+esc(r.category)+'</td><td>'+r.opened_date+'</td><td>'+esc(r.resolution_hours||'—')+'</td><td class="'+(state(r)==='Late'?'warn':'')+'">'+state(r)+'</td></tr>').join('')+'</table></div><div class="deskTop"><small>'+ (filtered.length?page+1:0)+'–'+Math.min(page+6,filtered.length)+' of '+filtered.length+'</small><div><button id="prev" '+(!page?'disabled':'')+'>Back</button> <button id="next" '+(page+6>=filtered.length?'disabled':'')+'>Next</button></div></div>';
 $('prev').onclick=()=>{page-=6;tabulate()};$('next').onclick=()=>{page+=6;tabulate()}
 }tabulate()
 }
 const shortcut=document.createElement('button');shortcut.textContent='Show when all closed tickets were resolved';$('drill').after(shortcut);
 shortcut.onclick=()=>{const times=rows.filter(r=>r.resolved==='1'&&(!$('segment').value||r.category===$('segment').value)).map(r=>+r.resolution_hours);if(!times.length)return toast('No closed tickets in this queue');let h=Math.max(1,Math.ceil(Math.max(...times)));$('goal').max=Math.max(h,96,target);$('goal').value=h;draw();toast(h+' hours covers all closed tickets in this selection')};
 for(let id of ['goal','segment','state'])$(id).oninput=draw;
 draw()
}
function repair(headers,rows,key,email,date){
 let seen=new Set(),bad=[],labels=[];
 rows.forEach((r,i)=>{let why=[];
 for(let h of headers)if(!r[h])why.push('Missing '+h);
 if(r[key]&&seen.has(r[key]))why.push('Repeated ID');seen.add(r[key]);
 if(email&&r[email]&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r[email]))why.push('Invalid email');
 if(date&&r[date]&&!validDate(r[date]))why.push('Invalid date');
 if(why.length){bad.push(i);labels.push(why.join(' · '))}
 });
 const badSet=new Set(bad);
 function serialize(rs){return [headers,...rs.map(r=>headers.map(h=>r[h]))].map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n')}
 mount($('out'),`<div class="deskTop"><h3>Record review</h3><button id="clean">Export valid records</button></div><p>${rows.length-bad.length} valid · ${bad.length} flagged. Only rows that pass every check will be exported.</p><div id="editRow"></div>`);
 $('clean').disabled=bad.length===rows.length;
 $('clean').onclick=()=>download('valid-records.json',rows.filter((_,i)=>!badSet.has(i)));
 if(!bad.length&&!$("data").previousInput)return;
 if(!bad.length){$("editRow").innerHTML='<button id="undo">Undo edit</button>';$("undo").onclick=()=>{$("data").value=$("data").previousInput;$("data").previousInput=null;$("run").click()};return}
 let j=0;
 function view(){
 let i=bad[j],row=rows[i];
 $('editRow').innerHTML='<div class="deskTop"><b>Record '+(i+1)+'</b><span class="warn">'+esc(labels[j])+'</span></div><div class="fields">'+headers.map(h=>'<label>'+esc(h)+'<input value="'+esc(row[h])+'"></label>').join('')+'</div><div class="row"><button class="primary" id="apply">Apply &amp; recheck</button><button id="skip">Next flagged row</button><button id="undo">Undo edit</button></div>';
 if($('data').value===$('data').defaultValue&&[1,2].includes(i)){
 const btn=document.createElement('button');btn.textContent='Fill example fix';$('apply').after(btn);
 btn.onclick=()=>{let fields=document.querySelectorAll('#editRow input');fields[0].value=i+1;fields[1].value=i===1?'sam@example.com':'jo@example.com';fields[2].value=i===1?'2026-02-28':'2026-01-02';toast('Review the changes, then apply them')}
 }
 $('skip').onclick=()=>{j=(j+1)%bad.length;view()};
 $('apply').onclick=()=>{const inputs=document.querySelectorAll('#editRow input');headers.forEach((h,k)=>row[h]=inputs[k].value);$('data').previousInput=$('data').value;$('data').value=serialize(rows);$('run').click()};
 $('undo').disabled=!$('data').previousInput;$('undo').onclick=()=>{$('data').value=$('data').previousInput;$('data').previousInput=null;$('run').click()}
 }
 view()
}
function evidence(lines){
 let freq=new Map(),skip=new Set('this that with from their about more into have they over were will would there should'.split(' '));
 for(let s of lines)for(let word of s.toLowerCase().match(/[\p{L}]{4,}/gu)||[])if(!skip.has(word))freq.set(word,(freq.get(word)||0)+1);
 let terms=[...freq].sort((a,b)=>b[1]-a[1]).slice(0,10);
 mount($('out'),'<h3>Source explorer</h3><p>Choose a term to trace it through the unique passages.</p><div class="pills">'+terms.map(([word,n],i)=>'<button data-term="'+i+'">'+word+' · '+n+'</button>').join('')+'</div><div id="quotes"></div><button id="extract">Save excerpts</button>');
 function show(i){
 let term=terms[i]?.[0]||'',q=lines.filter(s=>s.toLowerCase().includes(term));
 document.querySelectorAll('[data-term]').forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 $('quotes').innerHTML='<small>'+q.length+' passages · first 6 shown</small>'+q.slice(0,6).map(s=>'<blockquote>'+esc(s).replace(new RegExp(term,'igu'),m=>'<mark>'+m+'</mark>')+'</blockquote>').join('');
 $('extract').onclick=()=>saveText('excerpts.txt',q.join('\n\n'))
 }
 if(terms.length)show(0);else $('extract').hidden=true
}
function inspector(d,issues){
 const docNodes=Array.from(d.querySelectorAll('*')),counts=new Map();
 for(let n of docNodes)counts.set(n.localName,1+(counts.get(n.localName)||0));
 mount($('out'),'<div class="deskTop"><h3>Document map</h3><small>Select an element</small></div><div class="pills">'+[...counts].slice(0,30).map(([k,n])=>'<button data-element="'+esc(k)+'">&lt;'+esc(k)+'&gt; · '+n+'</button>').join('')+'</div><div id="markup"></div><h3>Repair plan</h3>'+[...new Set(issues.map(i=>i.type))].map(type=>'<details><summary>'+esc(type)+'</summary><p>'+(/alt/i.test(type)?'Describe the image or use alt="" if it is decorative.':/Duplicate/i.test(type)?'Give each element a unique ID and update the links that target it.':/fragment/i.test(type)?'Match the link fragment to an existing element ID, including case.':/field/i.test(type)?'Connect the input to a visible label using for and id.':/button/i.test(type)?'Add button text that describes the action.':/heading/i.test(type)?'Nest heading levels in order.':'Use a standard link or an event listener.')+'</p></details>').join('')+'<button id="makeFix">Create issue checklist</button>');
 let buttons=document.querySelectorAll('[data-element]');
 for(let b of buttons)b.onclick=()=>{buttons.forEach(x=>x.setAttribute('aria-pressed',x===b));$('markup').innerHTML=docNodes.filter(n=>n.localName===b.dataset.element).slice(0,6).map(n=>'<pre>'+esc(n.outerHTML.slice(0,300))+'</pre>').join('')};
 if($('data').value===$('data').defaultValue){
 const btn=document.createElement('button');btn.textContent='Fix all three issues';btn.className='primary';$('makeFix').before(btn);
 btn.onclick=()=>{$('data').value=$('data').value.replace('#missing','#intro').replace('<img ','<img alt="Garden" ').replace('<p id="intro"','<p id="description"');$('run').click();toast('Fixed the link, added image text and renamed the repeated ID')}
 }
 buttons[0]?.click();$('makeFix').onclick=()=>saveText('review.txt',issues.map(i=>'[ ] '+i.type+' — '+i.detail).join('\n'))
}
function inventory(entries){
 const grouped=new Map();let total=0;
 for(let [name,f] of Object.entries(entries)){
  total+=f.bytes;
  if(!grouped.has(f.sha256))grouped.set(f.sha256,[]);
  grouped.get(f.sha256).push(name)
 }
 let duplicates=[...grouped.values()].filter(v=>v.length>1),bytes=duplicates.reduce((s,a)=>s+entries[a[0]].bytes*(a.length-1),0);
 mount($('out'),'<h3>Storage breakdown</h3><div class="split"><div>'+chart(Object.entries(entries).sort((a,b)=>b[1].bytes-a[1].bytes).slice(0,6).map(([name,f])=>[name,f.bytes]),' B')+'</div><div><div class="ring" style="--p:'+100*bytes/(total||1)+'%"><b>'+bytes.toLocaleString()+' B</b></div><small>Repeated content</small></div></div><h3>Identical files</h3>'+(duplicates.map(a=>'<p>'+a.map(esc).join(' · ')+'</p>').join('')||'<p>No exact duplicates detected.</p>')+'<button id="duplicateList">Export duplicate groups</button>');
 $('duplicateList').onclick=()=>download('duplicate-groups.json',duplicates)
}
function venue(active,room,guests,votes,cap){
 let list=[...guests],colors=['#85fada','#c4a9ff','#ffaa80'],rooms=['Club','Garden','Studio'];
 const xy=(x,y)=>[300+(x-y)*24-(10-Math.ceil(cap/10))*12,32+(x+y)*12+(10-Math.ceil(cap/10))*6];
 const diamond=(x,y,size)=>{let [a,b]=xy(x,y);return 'M'+a+' '+b+'l'+size+' '+size/2+' -'+size+' '+size/2+' -'+size+' -'+size/2+'Z'};
 $('map').innerHTML='<div class="deskTop"><h3>'+esc(room||'Venue')+' · '+(active?'Open':'Closed')+'</h3><small>'+guests.size+' / '+cap+' seats</small></div><svg viewBox="0 0 600 310" aria-label="Seating chart">'+many(cap,j=>{
 let x=j%10,y=Math.floor(j/10),[a,b]=xy(x,y),id=list[j],color=colors[rooms.indexOf(votes.get(id))]||'#f0f1ff';
 return '<path d="'+diamond(x,y,23)+'" stroke="#7185bb55" fill="#252f49"/>'+(id?'<g data-guest="'+id+'" style="cursor:pointer"><title>Guest '+id+' · '+(votes.get(id)||'No vote')+'</title><ellipse cx="'+a+'" cy="'+(b+9)+'" rx="11" ry="5" fill="'+color+'" opacity=".32"/><path stroke="'+color+'" stroke-width="7" stroke-linecap="round" d="M'+a+' '+(b+8)+'v-12"/><circle cx="'+a+'" cy="'+(b-11)+'" r="5" fill="'+color+'"/></g>':'')
 })+'</svg><div class="pills">'+rooms.map((r,i)=>'<small style="color:'+colors[i]+'">● '+r+'</small>').join('')+'<small>○ Awaiting vote</small></div>';
 for(let g of $('map').querySelectorAll('g'))g.onclick=()=>{$('guest').value=g.dataset.guest;toast('Guest '+g.dataset.guest+' selected')}
}
function percussion(c,step,t,d){
 for(let k=0;k<3;k++){
 if(!$('pad'+k+'-'+step)?.classList.contains('hit'))continue;
 const gain=c.createGain(),len=k===0?.28:k===1?.16:.052;
 gain.gain.setValueAtTime([.28,.12,.065][k],t);gain.gain.exponentialRampToValueAtTime(.0001,t+len);gain.connect(c.destination);
 if(!k){let o=c.createOscillator();o.frequency.setValueAtTime(148,t);o.frequency.exponentialRampToValueAtTime(44,t+.075);o.connect(gain);o.start(t);o.stop(t+len)}
 else{let buf=c.createBuffer(1,Math.floor(c.sampleRate*len),c.sampleRate),data=buf.getChannelData(0);
 for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1;
 let noise=c.createBufferSource(),f=c.createBiquadFilter();f.type=k===1?'bandpass':'highpass';f.frequency.value=k===1?1700:7200;noise.buffer=buf;noise.connect(f).connect(gain);noise.start(t)}
 }
 const grid=$('rhythm');setTimeout(()=>{if(grid.isConnected&&$('transport').textContent==='Playing')grid.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('cursor',i%16===step))},Math.max(0,t-c.currentTime)*1000)
}
function rhythm(){
 $('steps').insertAdjacentHTML('afterend','<div class="board"><div class="deskTop"><h3>Rhythm section</h3><button id="wipe">Clear drums</button></div><div id="rhythm">'+['Kick','Snare','Hat'].map((name,k)=>'<div><small>'+name+'</small>'+many(16,j=>'<button id="pad'+k+'-'+j+'" aria-label="'+name+' step '+(j+1)+'"></button>')+'</div>').join('')+'</div></div>');
 let pads=[...$('rhythm').querySelectorAll('button')];
 function hit(b,v){b.classList.toggle('hit',v);b.setAttribute('aria-pressed',v)}
 pads.forEach((b,i)=>{hit(b,[[0,6,8,14],[4,12],[2,6,10,14]][Math.floor(i/16)].includes(i%16));b.onclick=()=>hit(b,!b.classList.contains('hit'))});
 $('wipe').onclick=()=>pads.forEach(b=>hit(b,false));
 $('stop').addEventListener('click',()=>pads.forEach(b=>b.classList.remove('cursor')))
}
function upgrade(id){
 if(id==='airea')return;
 if(id==='sequencer'){rhythm();return}
 if(id==='world'){
  $('workspace').querySelector('.layout').insertAdjacentHTML('beforebegin','<div id="map" class="board"></div>');
  $('cap').value=60;$('open').click();for(let i=0;i<5;i++)$('batch').click();
  for(let i=0;i<15;i++){$('guest').selectedIndex=i;$('choice').selectedIndex=[0,1,2,1,2,2,0][i%7];$('vote').click()}
  $('guest').selectedIndex=15;return
 }
 const layout=$('workspace').querySelector('.layout'),inputs=layout.firstElementChild;
 const details=document.createElement('details');details.className='editor';
 details.innerHTML='<summary>'+({analytics:'Ticket data & report settings',audit:'Import data & set audit rules',qa:'Edit or import HTML',aetheris:'Source text & keywords',vault:'Choose files or compare a manifest'})[id]+'</summary>';
 layout.before(details);details.append(inputs);layout.classList.add('report');
 if(id==='vault'){details.open=true;inputs.querySelector('button').click();return}
 const bar=document.createElement('div');bar.className='deskTop';
 bar.innerHTML='<small id="origin">Example data · processed locally</small><button id="editData">Edit input</button>';
 details.before(bar);
 $('editData').onclick=()=>{details.open=!details.open;if(details.open)$('data').focus()};
 $('data').addEventListener('input',()=>{$('origin').textContent='Local input';$('data').previousInput=null});
 $('loadsample').addEventListener('click',()=>$('origin').textContent='Example data · processed locally');
 $('run').addEventListener('click',()=>{if(!$('error').textContent){details.open=false;details.scrollIntoView({block:'nearest'})}});
 $('error').setAttribute('aria-live','polite')
}
function simplify(id){
 if(id==='airea')return;
 const root=$('workspace'),guide=root.querySelector('.guide'),bar=root.querySelector('.toolbar'),desc=root.querySelector('h2+p');
 const tips={
 analytics:['Resolution times','Move the slider to see how many tickets meet your deadline. Pick a team to compare results.'],
 audit:['Record Audit Kit','Fix the highlighted record, then check it again. Your original file stays untouched.'],
 qa:['Website check','Open a finding to see what needs fixing. Select a tag to inspect its HTML.'],
 aetheris:['Aetheris','Tap a word to find it in the text. Save the matching passages in one click.'],
 vault:['AstroVault','See which files have identical content, even when their names differ.'],
 world:['NOVALENTI WORLD','Pick a guest on the floor and vote for the next room. Each color shows a different choice.'],
 sequencer:['FM-1 Polyseq','Press Play. Tap the numbered pads to change the melody and the colored squares to add drums.']
 };
 root.querySelector('h2').textContent=tips[id][0];
 const repo=desc.querySelector('a');if(repo)bar.append(repo);
 desc.textContent=tips[id][1];desc.className='hint';
 guide.querySelector('summary').textContent='Help & options';guide.append(bar);
 if(id==='sequencer'){
 const rail=document.createElement('div');rail.className='row listenBar';guide.before(rail);
 rail.append($('play'),$('stop'),$('random'),$('transport'));$('random').textContent='Shuffle melody';
 }else if(id==='world'){
 const rail=document.createElement('div');rail.className='ballot';$('map').before(rail);
 rail.innerHTML='<small>Example session</small>';
 for(let k of ['guest','choice'])rail.append(root.querySelector('label[for="'+k+'"]'),$(k));
 rail.append($('vote'));$('vote').className='primary';
 $('vote').addEventListener('click',()=>{if(!$('error').textContent)toast('Guest '+$('guest').value+' voted for '+$('choice').value)});
 }else if(id==='vault'){
 root.querySelector('.editor').open=false;root.querySelector('.editor summary').textContent='Choose your files  ·  Example files loaded';
 $('files').addEventListener('change',()=>root.querySelector('.editor summary').textContent='Choose files or compare a previous scan');
 $('run').textContent='Check files'
 }
}
