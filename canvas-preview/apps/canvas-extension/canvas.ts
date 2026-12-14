import {cameraPrompt} from "../../packages/nodeShared/src/cameraPrompt";
import {wouldCycle} from "../../packages/nodeScaffold/src/connection";

const names={text:"Văn bản",image:"Hình ảnh",video:"Video",audio:"Âm thanh",camera:"Máy quay",board:"Phân cảnh"};
type Kind=keyof typeof names;
interface Card {id:string;type:Kind;x:number;y:number;text:string;media:string;shots:string[];camera:{azimuth:number;elevation:number;distance:number}}
const initial=()=>({format:"toonflow-canvas-1",name:"Bảng vẽ 1",nodes:[] as Card[],edges:[] as {source:string;target:string}[],x:0,y:0,z:1});
let model=initial(),source="",pending:ReturnType<typeof setTimeout>,db:IDBDatabase;
const q=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
const status=(s:string)=>{q("#status").textContent=s};
function save(){
 const t=db.transaction("boards","readwrite");t.objectStore("boards").put(model,"current");
 t.oncomplete=()=>status("Đã lưu trên máy");t.onerror=()=>status("Lưu lỗi. Hãy xuất dự án để sao lưu.");
}
function dirty(){status("Đang lưu…");clearTimeout(pending);save()}
function element<K extends keyof HTMLElementTagNameMap>(tag:K,parent:Element,text=""){
 const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;
}
function button(parent:Element,text:string,action:()=>void){const b=element("button",parent,text);b.onclick=action;return b}
function transform(){
 q("#world").style.transform="translate("+model.x+"px,"+model.y+"px) scale("+model.z+")";
 q("#home").textContent=Math.round(model.z*100)+"%";
}
function wire(){
 const svg=document.querySelector("#wires")!;svg.replaceChildren();
 for(const edge of model.edges){
  const a=model.nodes.find(n=>n.id===edge.source)!,b=model.nodes.find(n=>n.id===edge.target)!;
  const line=document.createElementNS("http://www.w3.org/2000/svg","path");
  const x=a.x+480,y=a.y+(a.type==="audio"?106:140),u=b.x,v=b.y+(b.type==="audio"?106:140);
  line.setAttribute("d",`M${x},${y} C${x+80},${y} ${u-80},${v} ${u},${v}`);
  line.setAttribute("fill","none");line.setAttribute("stroke","#72ba96");line.setAttribute("stroke-width","4");
  line.onclick=()=>{if(confirm("Gỡ dây nối?")){model.edges=model.edges.filter(e=>e!==edge);dirty();render()}};
  svg.append(line)
 }
}
function accepts(a:Card,b:Card){return b.type==="board"||b.type===a.type&&b.type!=="camera"}
function link(id:string){
 const a=model.nodes.find(n=>n.id===source),b=model.nodes.find(n=>n.id===id)!;
 if(!a)return status("Chọn cổng ra của node nguồn trước.");
 if(!accepts(a,b))return status("Kiểu dữ liệu không khớp.");
 if(wouldCycle(source,id,model.edges))return status("Không thể nối vòng lặp.");
 if(!model.edges.some(e=>e.source===source&&e.target===id))model.edges.push({source,target:id});
 source="";dirty();render()
}
function drag(el:HTMLElement,start:(e:PointerEvent)=>boolean,move:(dx:number,dy:number)=>void){
 el.addEventListener("pointerdown",e=>{
  if(e.button!==0||!start(e))return;
  const x=e.clientX,y=e.clientY;
  el.setPointerCapture(e.pointerId);
  const update=(next:PointerEvent)=>move(next.clientX-x,next.clientY-y);
  const stop=()=>{el.removeEventListener("pointermove",update);el.removeEventListener("lostpointercapture",stop);dirty()};
  el.addEventListener("pointermove",update);el.addEventListener("lostpointercapture",stop);
 })
}
function make(type:Kind):Card{
 const left=(64-model.x)/model.z,top=(58-model.y)/model.z;
 let x=left,y=top;
 while(model.nodes.some(n=>x<n.x+502&&x+502>n.x&&y<n.y+292&&y+292>n.y)){
  x+=525;if((x+480)*model.z+model.x>innerWidth-25){x=left;y+=310}
 }
 if(y*model.z+model.y>innerHeight-285)model.y=58-y*model.z;
 const node={id:crypto.randomUUID(),type,x,y,text:"",media:"",camera:{azimuth:0,elevation:0,distance:4.8},shots:[""]};
 model.nodes.push(node);return node
}
function render(){
 const cards=q("#cards");cards.replaceChildren();q("#empty").hidden=!!model.nodes.length;
 q<HTMLInputElement>("#name").value=model.name;transform();wire();
 for(const n of model.nodes){
  const box=element("article",cards);box.className=n.type;box.style.left=n.x+"px";box.style.top=n.y+"px";
  const bar=element("div",box);bar.className="bar";element("b",bar,names[n.type]);
  button(bar,"Xóa",()=>{if(!confirm("Xóa node và các dây nối?"))return;model.nodes=model.nodes.filter(v=>v.id!==n.id);model.edges=model.edges.filter(e=>e.source!==n.id&&e.target!==n.id);if(source===n.id)source="";dirty();render()});
  let ox=0,oy=0;drag(bar,e=>{ox=n.x;oy=n.y;return !(e.target as Element).closest("button")},(dx,dy)=>{n.x=Math.round(ox+dx/model.z);n.y=Math.round(oy+dy/model.z);box.style.left=n.x+"px";box.style.top=n.y+"px";wire()});
  const content=element("div",box);content.className="body";
  if(n.type==="text"){const field=element("textarea",content);field.placeholder="Nội dung hoặc lời thoại…";field.value=n.text;field.oninput=()=>{n.text=field.value;dirty()}}
  else if(n.type==="camera"){
   const label={azimuth:"Góc ngang",elevation:"Góc cao",distance:"Khoảng cách"};
   for(const key of ["azimuth","elevation","distance"] as const){
    const row=element("label",content,label[key]),slider=element("input",row),value=element("output",row,String(n.camera[key]));
    slider.type="range";slider.min=String({azimuth:-180,elevation:-30,distance:2}[key]);slider.max=String({azimuth:180,elevation:60,distance:10}[key]);slider.step=key==="distance"?"0.1":"1";slider.value=String(n.camera[key]);
    slider.oninput=()=>{n.camera[key]=Number(slider.value);value.textContent=slider.value;prompt.textContent=cameraPrompt(n.camera);dirty()}
   }
   const prompt=element("code",content,cameraPrompt(n.camera));
   button(content,"Thêm vào phân cảnh",()=>{const board=model.nodes.find(v=>v.type==="board")??make("board");if(board.shots.length===1&&!board.shots[0])board.shots=[];board.shots.push(cameraPrompt(n.camera));dirty();render()})
  }else if(n.type==="board"){
   for(const [i,shot] of n.shots.entries()){const row=element("div",content);row.className="shot";element("span",row,String(i+1).padStart(2,"0"));const field=element("textarea",row);field.value=shot;field.placeholder="Diễn biến cảnh…";field.oninput=()=>{n.shots[i]=field.value;dirty()};button(row,"×",()=>{n.shots.splice(i,1);dirty();render()})}
   button(content,"+ Cảnh",()=>{n.shots.push("");dirty();render()});
  }else{
   if(n.media){const media=element(n.type==="image"?"img":n.type,content);media.src=n.media;if(media instanceof HTMLMediaElement)media.controls=true}
   const file=element("input",content);file.type="file";file.accept=(n.type==="image"?"image":n.type)+"/*";
   file.onchange=()=>{const f=file.files?.[0];if(!f)return;if(!f.type.startsWith(file.accept.slice(0,-1))||f.size>32*1024**2)return status("Chọn đúng loại tệp, tối đa 32 MiB.");const reader=new FileReader();reader.onload=()=>{n.media=String(reader.result);dirty();render()};reader.readAsDataURL(f)}
  }
  const input=button(box,"‹",()=>link(n.id));input.className="port in";input.title="Cổng vào";
  const out=button(box,"›",()=>{source=source===n.id?"":n.id;render();status(source?"Chọn cổng vào của node đích.":"Đã hủy nối.")});out.className="port out"+(source===n.id?" hot":"");out.title="Cổng ra"
 }
}
const viewport=q("#viewport");let px=0,py=0;
drag(viewport,e=>{px=model.x;py=model.y;return e.target===viewport},(dx,dy)=>{model.x=px+dx;model.y=py+dy;transform()});
function zoom(f:number){const z=Math.max(.25,Math.min(2,model.z*f)),x=viewport.clientWidth/2,y=viewport.clientHeight/2;model.x=x-(x-model.x)*z/model.z;model.y=y-(y-model.y)*z/model.z;model.z=z;transform();dirty()}
q("#plus").onclick=()=>zoom(1.25);q("#minus").onclick=()=>zoom(.8);q("#home").onclick=()=>{model.x=model.y=0;model.z=1;transform();dirty()};
q<HTMLInputElement>("#name").oninput=e=>{model.name=(e.target as HTMLInputElement).value;dirty()};
document.querySelectorAll<HTMLElement>("[data-add]").forEach(b=>b.onclick=()=>{make(b.dataset.add as Kind);dirty();render()});
q("#export").onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(model)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=(model.name||"Toonflow")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)};
function validate(v:typeof model){
 if(v.format!=="toonflow-canvas-1"||typeof v.name!=="string"||![v.x,v.y,v.z].every(Number.isFinite)||v.z<.25||v.z>2||!Array.isArray(v.nodes)||!Array.isArray(v.edges))throw Error();
 const ids=new Set<string>();
 for(const n of v.nodes){
  if(!Object.hasOwn(names,n.type)||typeof n.id!=="string"||ids.has(n.id)||![n.x,n.y,n.camera.azimuth,n.camera.elevation,n.camera.distance].every(Number.isFinite)||typeof n.text!=="string"||typeof n.media!=="string"||!Array.isArray(n.shots)||n.shots.some(s=>typeof s!=="string"))throw Error();
  if(n.media&&!n.media.startsWith("data:"+(n.type==="image"?"image":n.type)+"/"))throw Error();
  ids.add(n.id)
 }
 for(const e of v.edges){const a=v.nodes.find(n=>n.id===e.source),b=v.nodes.find(n=>n.id===e.target);if(!a||!b||!accepts(a,b)||wouldCycle(a.id,b.id,v.edges))throw Error()}
}
q("#import").onclick=()=>q("#json").click();
q<HTMLInputElement>("#json").onchange=async e=>{const input=e.target as HTMLInputElement,f=input.files?.[0];if(!f)return;try{const v=JSON.parse(await f.text());validate(v);if(!confirm("Thay bảng hiện tại bằng dự án đã chọn?"))return;model=v;source="";dirty();render()}catch{status("Tệp dự án không hợp lệ.")}finally{input.value=""}};
document.body.inert=true;
const request=indexedDB.open("toonflow-extension",1);
request.onupgradeneeded=()=>request.result.createObjectStore("boards");
request.onerror=()=>status("Không mở được kho dự án.");
request.onsuccess=()=>{db=request.result;const r=db.transaction("boards").objectStore("boards").get("current");r.onsuccess=()=>{if(r.result){validate(r.result);model=r.result}render();document.body.inert=false;status("Lưu trên máy")}};
