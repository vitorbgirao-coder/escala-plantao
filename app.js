/* Escala de Plantão — suplemento do Excel. Não contém nomes, e-mails nem dados: tudo vem da planilha. */

let ANALISTAS = [];
const PALETA = [
  { nome:"Azul",    cor:"#0047D6" }, { nome:"Amarelo", cor:"#E6A800" }, { nome:"Verde", cor:"#008A3E" }, { nome:"Preto", cor:"#000000" },
  { nome:"Laranja", cor:"#E65C00" }, { nome:"Marrom",  cor:"#8B4A1C" }, { nome:"Cinza", cor:"#5F6670" }
];
const alfa = hex => 1;
const ativos = () => ANALISTAS.filter(a=>a.ativo);
const $ = s => document.querySelector(s);
const chave = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const an = id => ANALISTAS.find(a=>a.id===id);
const tint = (hex, a) => { const n=parseInt(hex.slice(1),16); return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`; };

/* feriados: nacionais + RJ (estado e município do Rio), calculados para qualquer ano */
function pascoa(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mes=Math.floor((h+l-7*m+114)/31),dia=((h+l-7*m+114)%31)+1;return new Date(y,mes-1,dia);}
const CONF = { inicio:"17:00", fim:"08:00", outlook:true, avisoIncompleto:true, avisoDias:5, avisoEmail:"", travarPassado:true };
const ferRemovidos = new Set(), ferExtras = {}, obs = {};
function feriados(y){
  const f = feriadosBase(y);
  ferRemovidos.forEach(k=>{ delete f[k]; });
  Object.entries(ferExtras).forEach(([k,n])=>{ if(k.startsWith(y+"-")) f[k]=n; });
  return f;
}
const mesIdx = k => { const [y,m]=k.split("-").map(Number); return y*12+m-1; };
const hojeIdx = (()=>{ const h=new Date(); return h.getFullYear()*12+h.getMonth(); })();
const bloqueado = k => CONF.travarPassado && mesIdx(k) < hojeIdx;
const avisoBloq = () => toast("Mês passado bloqueado para alterações (Configurações › Proteção)");
const especial = (dt, fer) => dt.getDay()===0 || dt.getDay()===6 || !!fer[chave(dt)];
function contFds(id, y, m){
  const fer=feriados(y), nd=new Date(y,m+1,0).getDate(); let n=0;
  for(let d=1; d<=nd; d++){ const dt=new Date(y,m,d); if(escala[chave(dt)]===id && especial(dt,fer)) n++; }
  return n;
}
function feriadosBase(y){
  const f={}, add=(m,d,n)=>f[chave(new Date(y,m-1,d))]=n, rel=(dt,dd,n)=>{const x=new Date(dt);x.setDate(x.getDate()+dd);f[chave(x)]=n;};
  add(1,1,"Confraternização");add(1,20,"São Sebastião");add(4,21,"Tiradentes");add(4,23,"São Jorge");add(5,1,"Dia do Trabalho");
  add(9,7,"Independência");add(10,12,"N. Sra. Aparecida");add(11,2,"Finados");add(11,15,"Proclamação da República");
  add(11,20,"Consciência Negra");add(12,25,"Natal");
  const p=pascoa(y); rel(p,-48,"Carnaval");rel(p,-47,"Carnaval");rel(p,-2,"Sexta-feira Santa");rel(p,60,"Corpus Christi");
  return f;
}

const escala = {}, indisp = {};

let mes = new Date(); mes = new Date(mes.getFullYear(), mes.getMonth(), 1);
const sel = { ativo:false, analista:null, dias:new Set() };

function render(){
  const y=mes.getFullYear(), m=mes.getMonth(), fer=feriados(y), hoje=chave(new Date());
  $("#titulo").textContent = `${MESES[m]} ${y}`;
  const ini = new Date(y,m,1), offset = ini.getDay(), ndias = new Date(y,m+1,0).getDate();
  const celulas = Math.ceil((offset+ndias)/7)*7;
  let html="", semPlantao=0;
  for(let i=0;i<celulas;i++){
    const d = new Date(y,m,1-offset+i), k=chave(d), dentro=d.getMonth()===m;
    const fds = d.getDay()===0||d.getDay()===6, fer_ = fer[k];
    const ind = (indisp[k]||[]).map(an).filter(Boolean);
    const pl = an(escala[k]);
    if(dentro && !pl) semPlantao++;
    const faixas = ind.length ? `<div class="faixas">${ind.map(a=>`<span style="background:${tint(a.cor, alfa(a.cor))}"></span>`).join("")}</div>` : "";
    html += `<div class="dia ${dentro?"":"fora"} ${fds||fer_?"vermelho":""} ${k===hoje?"hojeD":""} ${ind.length?"pintado":""} ${sel.dias.has(k)?"selecionado":""}" data-k="${k}" title="${ind.length?"Indisponíveis: "+ind.map(a=>a.nome).join(", "):""}">
      ${faixas}
      <div class="num"><span>${d.getDate()}</span>${fer_?`<span class="feriado">${limpa(fer_)}</span>`:""}${obs[k]?`<span class="obs" title="${obs[k].replace(/"/g,"&quot;")}">✎</span>`:""}</div>
      ${pl?`<div class="plantao" ${dentro&&!bloqueado(k)?`draggable="true" data-from="${k}" title="Arraste para outro dia para trocar"`:""}><span>${pl.nome}</span></div>`:(dentro?`<div class="vazio">Sem plantonista</div>`:"")}
    </div>`;
  }
  $("#grade").innerHTML = html;
  $("#grade").style.gridTemplateRows = `repeat(${celulas/7},1fr)`;
  $("#resumo").textContent = semPlantao ? `${semPlantao} dia(s) sem plantonista` : "Todos os dias com plantonista";
  legenda();
  $("#listaAnalistas").innerHTML = ativos().map(a=>{
    const n = Object.entries(escala).filter(([k,v])=>v===a.id && k.startsWith(`${y}-${String(m+1).padStart(2,"0")}`)).length;
    const f = contFds(a.id, y, m);
    return `<div class="analista" draggable="true" data-id="${a.id}"><span class="cor" style="background:${a.cor}"></span><span class="nome">${a.nome}<small title="Plantões em fim de semana ou feriado neste mês">${f} fds/feriado</small></span><span class="dias">${n} dia${n===1?"":"s"}</span></div>`;
  }).join("");
}
/* legenda fixa: não depende das cores escolhidas para os analistas */
function legenda(){
  $("#legInd").style.background = "repeating-linear-gradient(135deg, #fff 0 2px, #B89BC2 2px 4px)";
  $("#legVar").style.background = "linear-gradient(90deg, #fff 0 33%, #B89BC2 33% 66%, #fff 66%)";
  $("#legVar").style.boxShadow = "inset 0 0 0 1px #B89BC2";
}

/* atribuir com regra de indisponibilidade */
function atribuir(k, id){
  if(bloqueado(k)){ avisoBloq(); return false; }
  const a = an(id);
  if((indisp[k]||[]).includes(id)){
    const [y,mo,d]=k.split("-");
    $("#alertaTxt").textContent = `${a.nome} marcou indisponibilidade em ${d}/${mo}/${y}.`;
    $("#alerta").classList.add("on"); return false;
  }
  escala[k]=id; salvar([P(k)]); render(); toast(`${a.nome} escalado(a) em ${k.split("-").reverse().join("/")}`); return true;
}
function toast(t){ const el=$("#toast"); el.textContent=t; el.classList.add("on"); clearTimeout(toast.t); toast.t=setTimeout(()=>el.classList.remove("on"),2200); }
$("#alertaOk").onclick = ()=>$("#alerta").classList.remove("on");

/* arrastar */
let arr=null;
document.addEventListener("dragstart",e=>{
  const p=e.target.closest&&e.target.closest(".plantao[draggable]");
  if(p){ arr={tipo:"dia",k:p.dataset.from}; p.classList.add("arrastando"); e.dataTransfer.setData("text/plain","dia"); return; }
  const a=e.target.closest&&e.target.closest(".analista"); if(!a) return;
  arr={tipo:"an",id:a.dataset.id}; a.classList.add("arrastando"); e.dataTransfer.setData("text/plain",a.dataset.id); destacar(null);});
document.addEventListener("dragend",()=>{document.querySelectorAll(".arrastando,.alvo").forEach(x=>x.classList.remove("arrastando","alvo"));});
document.addEventListener("dragover",e=>{const d=e.target.closest(".dia:not(.fora)"); if(!d||!arr) return; e.preventDefault(); document.querySelectorAll(".alvo").forEach(x=>x!==d&&x.classList.remove("alvo")); d.classList.add("alvo");});
document.addEventListener("drop",e=>{const d=e.target.closest(".dia:not(.fora)"); if(!d||!arr) return; e.preventDefault(); d.classList.remove("alvo");
  const x=arr; arr=null; if(x.tipo==="an") atribuir(d.dataset.k, x.id); else trocar(x.k, d.dataset.k);});
const dataBR = k => k.split("-").reverse().join("/");
function trocar(k1, k2){
  if(k1===k2) return;
  if(bloqueado(k1)||bloqueado(k2)){ avisoBloq(); return; }
  const a=escala[k1], b=escala[k2];
  const ind = (k,id) => (indisp[k]||[]).includes(id);
  if(a && ind(k2,a)){ $("#alertaTxt").textContent=`${an(a).nome} marcou indisponibilidade em ${dataBR(k2)}.`; $("#alerta").classList.add("on"); return; }
  if(b && ind(k1,b)){ $("#alertaTxt").textContent=`${an(b).nome} marcou indisponibilidade em ${dataBR(k1)}.`; $("#alerta").classList.add("on"); return; }
  if(a) escala[k2]=a; else delete escala[k2];
  if(b) escala[k1]=b; else delete escala[k1];
  salvar([P(k1),P(k2)]);
  render();
  toast(b ? `Troca feita: ${dataBR(k1)} ${an(b).nome} ↔ ${dataBR(k2)} ${an(a).nome}` : `${an(a).nome} passou de ${dataBR(k1)} para ${dataBR(k2)}`);
}
/* destacar os dias de um analista ao passar o mouse no nome */
function destacar(id){
  document.body.classList.toggle("destacando", !!id);
  document.querySelectorAll(".dia[data-k]").forEach(d=>d.classList.toggle("dest", !!id && escala[d.dataset.k]===id));
}
$("#listaAnalistas").addEventListener("mouseover",e=>{ const a=e.target.closest(".analista"); if(a && !arr) destacar(a.dataset.id); });
$("#listaAnalistas").addEventListener("mouseleave",()=>destacar(null));

/* popup do dia */
let diaAberto=null;
function abrirDia(k){
  diaAberto=k; const [y,mo,d]=k.split("-").map(Number), dt=new Date(y,mo-1,d);
  const fer=feriados(y)[k];
  $("#cxTitulo").innerHTML = `${["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"][dt.getDay()]}, ${d} de ${MESES[mo-1].toLowerCase()}<small>${fer?"Feriado: "+fer:"Escolha o plantonista do dia"}</small>`;
  const ind = indisp[k]||[];
  $("#cxPlantao").innerHTML = ativos().map(a=>`<div class="opc ${escala[k]===a.id?"sel":""} ${ind.includes(a.id)?"bloq":""}" data-id="${a.id}"><span class="cor" style="background:${a.cor}"></span>${a.nome}<small>${ind.includes(a.id)?"Indisponível":escala[k]===a.id?"Plantonista":""}</small></div>`).join("");
  $("#cxInd").innerHTML = ativos().map(a=>`<label class="chk"><input type="checkbox" data-id="${a.id}" ${ind.includes(a.id)?"checked":""}><span class="cor" style="background:${a.cor}"></span>${a.nome}</label>`).join("");
  const bl = bloqueado(k);
  $("#cxBloq").style.display = bl ? "block" : "none";
  $("#cxObs").value = obs[k] || ""; $("#cxObs").disabled = bl;
  document.querySelectorAll("#cxInd input").forEach(i=>i.disabled=bl);
  $("#cxLimpar").disabled = bl;
  $("#veu").classList.add("on");
}
$("#cxObs").addEventListener("input",e=>{ if(bloqueado(diaAberto)) return; const k=diaAberto, t=e.target.value.trim(); if(t) obs[k]=t; else delete obs[k]; render();
  clearTimeout(obsTimer); obsTimer=setTimeout(()=>salvar([O(k)]),700); });
let obsTimer=null;
$("#grade").addEventListener("click",e=>{ if(sel.ativo) return; const d=e.target.closest(".dia:not(.fora)"); if(d) abrirDia(d.dataset.k);});
$("#cxPlantao").addEventListener("click",e=>{const o=e.target.closest(".opc"); if(!o) return; if(atribuir(diaAberto,o.dataset.id)) abrirDia(diaAberto);});
$("#cxInd").addEventListener("change",e=>{
  if(bloqueado(diaAberto)){ avisoBloq(); abrirDia(diaAberto); return; }
  const id=e.target.dataset.id, l=new Set(indisp[diaAberto]||[]);
  e.target.checked ? l.add(id) : l.delete(id); indisp[diaAberto]=[...l];
  const lista=[I(diaAberto,id,e.target.checked)];
  if(e.target.checked && escala[diaAberto]===id){ delete escala[diaAberto]; lista.push(P(diaAberto)); toast(`${an(id).nome} saiu do plantão deste dia (indisponível)`); }
  salvar(lista);
  render(); abrirDia(diaAberto);
});
$("#cxLimpar").onclick=()=>{ if(bloqueado(diaAberto)) return avisoBloq(); delete escala[diaAberto]; salvar([P(diaAberto)]); render(); abrirDia(diaAberto);};
$("#cxOk").onclick=$("#cxFechar").onclick=()=>$("#veu").classList.remove("on");
$("#veu").addEventListener("click",e=>{if(e.target.id==="veu") $("#veu").classList.remove("on");});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){$("#veu").classList.remove("on");$("#alerta").classList.remove("on");$("#confLimpar").classList.remove("on");}});

/* navegação mensal */
$("#ant").onclick=()=>{mes=new Date(mes.getFullYear(),mes.getMonth()-1,1);render();renderSel();};
$("#prox").onclick=()=>{mes=new Date(mes.getFullYear(),mes.getMonth()+1,1);render();renderSel();};
$("#btnHoje").onclick=()=>{const h=new Date();mes=new Date(h.getFullYear(),h.getMonth(),1);render();};
/* abas */
$("#abas").onclick=e=>{const b=e.target.closest("button"); if(!b) return;
  document.querySelectorAll("#abas button").forEach(x=>x.classList.toggle("ativo",x===b));
  $("#vCal").classList.toggle("on",b.dataset.v==="cal"); $("#vCfg").classList.toggle("on",b.dataset.v==="cfg");
  if(b.dataset.v==="cfg"){ renderCfg(); opcoesMes(); renderConf(); renderFer(); $("#cfgResultado").textContent=""; } else render();};

/* configurações (edita um rascunho; só vale ao salvar) */
let rascunho=null, paletaAberta=null;
function renderCfg(){
  if(!rascunho) rascunho = ANALISTAS.map(a=>({...a}));
  $("#cfgVazio").classList.toggle("oculto", rascunho.length>0);
  $("#cfgLista").innerHTML = rascunho.map((a,i)=>`
    <div class="cfg-linha ${a.ativo?"":"inativo"}" data-i="${i}">
      <div style="position:relative"><button class="corbtn" data-acao="cor" style="background:${a.cor}" title="Escolher cor"></button>
        ${paletaAberta===i?`<div class="paleta">${PALETA.map(p=>{const usada=rascunho.some((x,j)=>j!==i&&x.ativo&&x.cor===p.cor);return `<div class="pcor"><button data-acao="pick" data-cor="${p.cor}" style="background:${p.cor}" class="${usada?"usada":""} ${a.cor===p.cor?"atual":""}" title="${usada?p.nome+" (já usada)":p.nome}"></button><small>${p.nome}</small></div>`;}).join("")}</div>`:""}</div>
      <input type="text" data-campo="nome" value="${a.nome}" placeholder="Nome do analista">
      <input type="email" data-campo="email" value="${a.email}" placeholder="nome@radixeng.com">
      <div class="part"><button class="chave ${a.ativo?"on":""}" data-acao="ativo" title="Participa da escala"></button>${a.ativo?"Sim":"Não"}</div>
      <button class="lixo" data-acao="remover" title="Remover analista">✕</button>
    </div>`).join("");
}
$("#cfgLista").addEventListener("click",e=>{
  const b=e.target.closest("[data-acao]"); if(!b) return; const i=+b.closest(".cfg-linha").dataset.i;
  if(b.dataset.acao==="cor") paletaAberta = paletaAberta===i?null:i;
  if(b.dataset.acao==="pick"){ rascunho[i].cor=b.dataset.cor; paletaAberta=null; }
  if(b.dataset.acao==="ativo") rascunho[i].ativo=!rascunho[i].ativo;
  if(b.dataset.acao==="remover") rascunho.splice(i,1);
  renderCfg();
});
$("#cfgLista").addEventListener("input",e=>{
  const l=e.target.closest(".cfg-linha"); if(!l) return; const i=+l.dataset.i;
  if(e.target.dataset.campo) rascunho[i][e.target.dataset.campo]=e.target.value;
  e.target.classList.remove("erro");
});
$("#cfgAdd").onclick=()=>{ const livre=(PALETA.find(p=>!rascunho.some(a=>a.ativo&&a.cor===p.cor))||PALETA[0]).cor;
  rascunho.push({id:"a"+Date.now(),nome:"",email:"",cor:livre,ativo:true}); renderCfg();
  const ult=[...document.querySelectorAll('#cfgLista input[data-campo="nome"]')].pop(); if(ult) ult.focus(); };
$("#cfgSalvar").onclick=()=>{
  let ok=true, msgs=[];
  document.querySelectorAll("#cfgLista .cfg-linha").forEach(l=>{ const a=rascunho[+l.dataset.i];
    if(!a.nome.trim()){ l.querySelector('[data-campo="nome"]').classList.add("erro"); ok=false; }
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email.trim())){ l.querySelector('[data-campo="email"]').classList.add("erro"); ok=false; } });
  if(!ok) msgs.push("Preencha nome e um e-mail válido para cada analista.");
  const cores=rascunho.filter(a=>a.ativo).map(a=>a.cor.toLowerCase());
  if(new Set(cores).size!==cores.length){ ok=false; msgs.push("Dois analistas que participam estão com a mesma cor."); }
  $("#cfgAviso").textContent=msgs.join(" ");
  if(!ok) return;
  ANALISTAS = rascunho.map(a=>({...a,nome:limpa(a.nome).trim(),email:a.email.trim()})); rascunho=null; renderCfg(); render();
  salvar([{t:"a",lista:ANALISTAS}]);
  toast("Configurações salvas");
};

/* ---------- indisponibilidade em vários dias ---------- */
function renderSel(){
  $("#barraSel").classList.toggle("on", sel.ativo);
  document.body.classList.toggle("modoSel", sel.ativo);
  $("#selAnalistas").innerHTML = ativos().map(a=>`<button class="chipA ${sel.analista===a.id?"on":""}" data-id="${a.id}"><i style="background:${a.cor}"></i>${a.nome}</button>`).join("");
  const n = sel.dias.size;
  $("#selCont").textContent = `${n} dia${n===1?"":"s"} selecionado${n===1?"":"s"}`;
  document.querySelectorAll(".dia[data-k]").forEach(d=>d.classList.toggle("selecionado", sel.dias.has(d.dataset.k)));
}
$("#btnInd").onclick=()=>{ sel.ativo=true; if(!sel.analista && ativos()[0]) sel.analista=ativos()[0].id; renderSel(); };
$("#selSair").onclick=()=>{ sel.ativo=false; sel.dias.clear(); renderSel(); };
$("#selLimpar").onclick=()=>{ sel.dias.clear(); renderSel(); };
$("#selAnalistas").onclick=e=>{ const b=e.target.closest("[data-id]"); if(!b) return; sel.analista=b.dataset.id; renderSel(); };
$("#selPeriodo").onclick=()=>{
  const de=$("#selDe").value, ate=$("#selAte").value;
  if(!de||!ate){ toast("Informe as duas datas do período"); return; }
  let a=new Date(de+"T00:00"), b=new Date(ate+"T00:00"); if(a>b) [a,b]=[b,a];
  for(const d=new Date(a); d<=b; d.setDate(d.getDate()+1)) sel.dias.add(chave(d));
  mes=new Date(a.getFullYear(),a.getMonth(),1); render(); renderSel();
};
/* arrastar o mouse sobre os dias: seleciona (ou tira, se começou num dia já selecionado) */
let arrastoSel=null;
$("#grade").addEventListener("mousedown",e=>{
  if(!sel.ativo) return; const d=e.target.closest(".dia:not(.fora)"); if(!d) return; e.preventDefault();
  arrastoSel = sel.dias.has(d.dataset.k) ? "tirar" : "por";
  arrastoSel==="por" ? sel.dias.add(d.dataset.k) : sel.dias.delete(d.dataset.k); renderSel();
});
$("#grade").addEventListener("mouseover",e=>{
  if(!sel.ativo||!arrastoSel) return; const d=e.target.closest(".dia:not(.fora)"); if(!d) return;
  arrastoSel==="por" ? sel.dias.add(d.dataset.k) : sel.dias.delete(d.dataset.k); renderSel();
});
document.addEventListener("mouseup",()=>{ arrastoSel=null; });
$("#selAplicar").onclick=()=>{
  if(!sel.analista){ toast("Escolha o analista"); return; }
  if(!sel.dias.size){ toast("Selecione pelo menos um dia"); return; }
  const a=an(sel.analista); let tirados=0;
  const bloq=[...sel.dias].filter(bloqueado); bloq.forEach(k=>sel.dias.delete(k));
  if(bloq.length) toast(`${bloq.length} dia(s) de meses passados ignorados (bloqueados)`);
  const lista=[];
  sel.dias.forEach(k=>{ const l=new Set(indisp[k]||[]); l.add(a.id); indisp[k]=[...l]; lista.push(I(k,a.id,true)); if(escala[k]===a.id){ delete escala[k]; lista.push(P(k)); tirados++; } });
  salvar(lista);
  const n=sel.dias.size; sel.dias.clear(); render(); renderSel();
  toast(`${a.nome}: ${n} dia(s) marcados como indisponível` + (tirados?` · saiu do plantão em ${tirados} dia(s)`:""));
};
$("#selRemover").onclick=()=>{
  if(!sel.analista||!sel.dias.size){ toast("Escolha o analista e os dias"); return; }
  [...sel.dias].filter(bloqueado).forEach(k=>sel.dias.delete(k));
  const a=an(sel.analista), n=sel.dias.size;
  sel.dias.forEach(k=>{ indisp[k]=(indisp[k]||[]).filter(x=>x!==a.id); });
  salvar([...sel.dias].map(k=>I(k,a.id,false)));
  sel.dias.clear(); render(); renderSel(); toast(`${a.nome}: indisponibilidade removida de ${n} dia(s)`);
};

/* ---------- exportar o mês para .xlsx (gerado na própria página, sem bibliotecas) ---------- */
const CRC = (()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
const crc32 = b => { let c=0xFFFFFFFF; for(let i=0;i<b.length;i++) c = CRC[(c^b[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; };
function zip(arquivos){                     // zip sem compressão (formato aceito pelo Excel)
  const enc=new TextEncoder(), partes=[], central=[]; let pos=0;
  const u16=v=>[v&255,(v>>8)&255], u32=v=>[v&255,(v>>8)&255,(v>>16)&255,(v>>>24)&255];
  arquivos.forEach(([nome,txt])=>{
    const n=enc.encode(nome), d=enc.encode(txt), c=crc32(d);
    const cab=[...u32(0x04034b50),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(c),...u32(d.length),...u32(d.length),...u16(n.length),...u16(0)];
    partes.push(new Uint8Array(cab),n,d);
    central.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(c),...u32(d.length),...u32(d.length),...u16(n.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(pos)]),n);
    pos += cab.length+n.length+d.length;
  });
  const tamC = central.reduce((t,x)=>t+x.length,0);
  const fim=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(arquivos.length),...u16(arquivos.length),...u32(tamC),...u32(pos),...u16(0)]);
  const tudo=[...partes,...central,fim], tot=tudo.reduce((t,x)=>t+x.length,0), out=new Uint8Array(tot); let o=0;
  tudo.forEach(x=>{ out.set(x,o); o+=x.length; }); return out;
}
const xesc = t => String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const colL = i => String.fromCharCode(65+i);
const serial = d => Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5 + 25569;
/* estilos: 1 cabeçalho roxo · 2 data · 3 texto vermelho · 4 data vermelha · 5 título */
function planilhaXML(linhas, larguras){
  const rows = linhas.map((cels,r)=>`<row r="${r+1}">${cels.map((c,i)=>{
    if(c==null) return ""; const ref=colL(i)+(r+1), st=c.s?` s="${c.s}"`:"";
    return typeof c.v==="number" ? `<c r="${ref}"${st}><v>${c.v}</v></c>` : `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${xesc(c.v)}</t></is></c>`;
  }).join("")}</row>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${larguras.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData></worksheet>`;
}
function exportarMes(){
  const y=mes.getFullYear(), m=mes.getMonth(), fer=feriados(y), nd=new Date(y,m+1,0).getDate();
  const DS=["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];
  const titulo=`Escala de Plantão – ${MESES[m]} ${y}`;
  const l1=[[{v:titulo,s:5}],[],["Data","Dia da semana","Plantonista","E-mail do plantonista","Indisponíveis","Feriado / fim de semana","Observação do dia"].map(v=>({v,s:1}))];
  for(let d=1; d<=nd; d++){
    const dt=new Date(y,m,d), k=chave(dt), fds=dt.getDay()===0||dt.getDay()===6, f=fer[k], vermelho=fds||f;
    const pl=an(escala[k]), ind=(indisp[k]||[]).map(an).filter(Boolean).map(a=>a.nome).join(", ");
    l1.push([{v:serial(dt),s:vermelho?4:2},{v:DS[dt.getDay()],s:vermelho?3:0},{v:pl?pl.nome:"(sem plantonista)",s:pl?0:3},{v:pl?pl.email:""},{v:ind},{v:f?`Feriado: ${f}`:(fds?"Fim de semana":""),s:vermelho?3:0},{v:obs[k]||""}]);
  }
  const l2=[[{v:`Resumo – ${MESES[m]} ${y}`,s:5}],[],["Analista","E-mail","Dias de plantão","Fins de semana / feriados","Dias indisponível"].map(v=>({v,s:1}))];
  const prefixo=`${y}-${String(m+1).padStart(2,"0")}`;
  ANALISTAS.forEach(a=>{
    const nP=Object.entries(escala).filter(([k,v])=>v===a.id&&k.startsWith(prefixo)).length;
    const nI=Object.entries(indisp).filter(([k,v])=>k.startsWith(prefixo)&&v.includes(a.id)).length;
    if(a.ativo||nP||nI) l2.push([{v:a.nome},{v:a.email},{v:nP},{v:contFds(a.id,y,m)},{v:nI}]);
  });
  const estilos=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FFD93F3F"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF541E62"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF541E62"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const blob = zip([
    ["[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Escala" sheetId="1" r:id="rId1"/><sheet name="Resumo" sheetId="2" r:id="rId2"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml",estilos],
    ["xl/worksheets/sheet1.xml",planilhaXML(l1,[13,15,22,32,38,28,40])],
    ["xl/worksheets/sheet2.xml",planilhaXML(l2,[22,32,16,24,18])]
  ]);
  entregarArquivo(blob, `Escala_Plantao_${y}-${String(m+1).padStart(2,"0")}.xlsx`, `${MESES[m].toLowerCase()}/${y}`);
}
$("#btnExportar").onclick = exportarMes;

/* ---------- Configurações: montagem automática ---------- */
function opcoesMes(){
  const h=new Date(), atual=`${mes.getFullYear()}-${mes.getMonth()}`; let o="";
  for(let i=-2;i<=12;i++){ const d=new Date(h.getFullYear(),h.getMonth()+i,1); const v=`${d.getFullYear()}-${d.getMonth()}`;
    o+=`<option value="${v}" ${v===atual?"selected":""}>${MESES[d.getMonth()]} ${d.getFullYear()}${d.getFullYear()*12+d.getMonth()<hojeIdx&&CONF.travarPassado?" (bloqueado)":""}</option>`; }
  $("#cfgMes").innerHTML=o;
}
const mesEscolhido = () => { const [y,m]=$("#cfgMes").value.split("-").map(Number); return {y,m}; };
const modoEscolhido = () => document.querySelector('input[name="modoP"]:checked').value;
function preencherMes(y, m, modo){
  const nd=new Date(y,m+1,0).getDate(), fer=feriados(y), ids=ativos().map(a=>a.id);
  const k = d => chave(new Date(y,m,d));
  if(modo==="tudo") for(let d=1; d<=nd; d++) delete escala[k(d)];
  const carga={}, cargaF={}; ids.forEach(id=>{carga[id]=0; cargaF[id]=0;});
  for(let d=1; d<=nd; d++){ const id=escala[k(d)]; if(ids.includes(id)){ carga[id]++; if(especial(new Date(y,m,d),fer)) cargaF[id]++; } }
  let feitos=0, semOpcao=0;
  for(let d=1; d<=nd; d++){
    if(escala[k(d)]) continue;
    const esp=especial(new Date(y,m,d),fer);
    let cand=ids.filter(id=>!(indisp[k(d)]||[]).includes(id));
    if(!cand.length){ semOpcao++; continue; }
    const vizinhos=[chave(new Date(y,m,d-1)), chave(new Date(y,m,d+1))].map(x=>escala[x]);
    const semSeguido=cand.filter(id=>!vizinhos.includes(id)); if(semSeguido.length) cand=semSeguido;
    cand.sort((a,b)=> esp ? (cargaF[a]-cargaF[b] || carga[a]-carga[b]) : (carga[a]-carga[b] || cargaF[a]-cargaF[b]));
    const id=cand[0]; escala[k(d)]=id; carga[id]++; if(esp) cargaF[id]++; feitos++;
  }
  return {feitos, semOpcao};
}
$("#cfgPreencher").onclick=()=>{
  const {y,m}=mesEscolhido();
  if(bloqueado(chave(new Date(y,m,1)))) return avisoBloq();
  const r=preencherMes(y,m,modoEscolhido()); mes=new Date(y,m,1); render(); salvar(diasDoMes(y,m).map(P));
  $("#cfgResultado").textContent=`${MESES[m]} ${y}: ${r.feitos} dia(s) preenchido(s)`+(r.semOpcao?` · ${r.semOpcao} dia(s) sem ninguém disponível`:"")+". Veja na aba Calendário.";
};
$("#cfgCopiar").onclick=()=>{
  const {y,m}=mesEscolhido();
  if(bloqueado(chave(new Date(y,m,1)))) return avisoBloq();
  const nd=new Date(y,m+1,0).getDate(), ndA=new Date(y,m,0).getDate(), modo=modoEscolhido(); let feitos=0, pulados=0;
  for(let d=1; d<=nd; d++){
    const k=chave(new Date(y,m,d)); if(modo==="vazios" && escala[k]) continue;
    if(d>ndA){ if(modo==="tudo") delete escala[k]; continue; }
    const id=escala[chave(new Date(y,m-1,d))];
    if(!id || !an(id)?.ativo){ if(modo==="tudo") delete escala[k]; continue; }
    if((indisp[k]||[]).includes(id)){ pulados++; if(modo==="tudo") delete escala[k]; continue; }
    escala[k]=id; feitos++;
  }
  mes=new Date(y,m,1); render(); salvar(diasDoMes(y,m).map(P));
  $("#cfgResultado").textContent=`${MESES[m]} ${y}: ${feitos} dia(s) copiados de ${MESES[(m+11)%12].toLowerCase()}`+(pulados?` · ${pulados} pulado(s) por indisponibilidade`:"")+".";
};

/* ---------- Configurações: plantão, avisos e proteção (salvam na hora) ---------- */
function renderConf(){
  document.querySelectorAll("[data-conf]").forEach(i=>{ if(document.activeElement!==i) i.value=CONF[i.dataset.conf]; });
  document.querySelectorAll("[data-conf-chave]").forEach(b=>b.classList.toggle("on", !!CONF[b.dataset.confChave]));
  $("#subAviso").style.display = CONF.avisoIncompleto ? "grid" : "none";
}
$("#vCfg").addEventListener("change",e=>{ const i=e.target.closest("[data-conf]"); if(!i) return;
  CONF[i.dataset.conf] = i.type==="number" ? Math.max(1,Math.min(30,+i.value||5)) : i.value; salvar([{t:"c",conf:CONF}]); toast("Configuração salva"); });
$("#vCfg").addEventListener("click",e=>{ const b=e.target.closest("[data-conf-chave]"); if(!b) return;
  CONF[b.dataset.confChave]=!CONF[b.dataset.confChave]; renderConf(); opcoesMes(); render(); salvar([{t:"c",conf:CONF}]); toast("Configuração salva"); });

/* ---------- Configurações: feriados ---------- */
function renderFer(){
  const h=new Date().getFullYear(), atual=+$("#ferAno").value || mes.getFullYear();
  $("#ferAno").innerHTML=[h,h+1].map(a=>`<option ${a===atual?"selected":""}>${a}</option>`).join("");
  const y=+$("#ferAno").value, base=feriadosBase(y), itens=[];
  Object.entries(base).forEach(([k,n])=>itens.push({k,n,orig:"auto",rem:ferRemovidos.has(k)}));
  Object.entries(ferExtras).filter(([k])=>k.startsWith(y+"-")).forEach(([k,n])=>itens.push({k,n,orig:"manual"}));
  itens.sort((a,b)=>a.k.localeCompare(b.k));
  $("#ferLista").innerHTML = itens.map(f=>`<div class="fer-item ${f.rem?"removido":""}"><span>${dataBR(f.k)}</span><span>${f.n}</span><span class="tagO">${f.orig==="auto"?"Automático":"Incluído"}</span>
    ${f.rem?`<button class="mini rest" data-rest="${f.k}" title="Restaurar">↺</button>`:`<button class="mini" data-rem="${f.k}" data-orig="${f.orig}" title="Remover">✕</button>`}</div>`).join("");
}
$("#ferAno").onchange=renderFer;
$("#ferLista").onclick=e=>{ const r=e.target.closest("[data-rem]"), s=e.target.closest("[data-rest]");
  if(r){ const k=r.dataset.rem;
    if(r.dataset.orig==="auto"){ ferRemovidos.add(k); salvar([{t:"f",k,nome:feriadosBase(+k.slice(0,4))[k]||"",tipo:"Removido",on:true}]); }
    else { const nome=ferExtras[k]; delete ferExtras[k]; salvar([{t:"f",k,nome,tipo:"Incluído",on:false}]); } }
  if(s){ ferRemovidos.delete(s.dataset.rest); salvar([{t:"f",k:s.dataset.rest,tipo:"Removido",on:false}]); }
  if(r||s){ renderFer(); render(); } };
$("#ferAdd").onclick=()=>{ const d=$("#ferData").value, n=$("#ferNome").value.trim();
  if(!d||!n){ toast("Informe a data e o nome do feriado"); return; }
  ferExtras[d]=limpa(n); ferRemovidos.delete(d); salvar([{t:"f",k:d,nome:limpa(n),tipo:"Incluído",on:true},{t:"f",k:d,tipo:"Removido",on:false}]); $("#ferNome").value=""; $("#ferAno").value=d.slice(0,4); renderFer(); render(); toast(`Feriado incluído: ${dataBR(d)} ${n}`); };

/* ---------- limpar o mês exibido ---------- */
$("#btnLimpar").onclick=()=>{
  if(bloqueado(chave(mes))) return avisoBloq();
  const nome=`${MESES[mes.getMonth()].toLowerCase()} de ${mes.getFullYear()}`;
  $("#confTit").textContent=`Limpar ${nome}?`;
  $("#confTxt").textContent=`Todos os plantonistas, indisponibilidades e observações de ${nome} serão apagados. Os outros meses não mudam.`;
  $("#confLimpar").classList.add("on");
};
$("#confNao").onclick=()=>$("#confLimpar").classList.remove("on");
$("#confSim").onclick=()=>{
  const prefixo=`${mes.getFullYear()}-${String(mes.getMonth()+1).padStart(2,"0")}-`;
  Object.keys(escala).filter(k=>k.startsWith(prefixo)).forEach(k=>delete escala[k]);
  Object.keys(indisp).filter(k=>k.startsWith(prefixo)).forEach(k=>delete indisp[k]);
  Object.keys(obs).filter(k=>k.startsWith(prefixo)).forEach(k=>delete obs[k]);
  [...sel.dias].filter(k=>k.startsWith(prefixo)).forEach(k=>sel.dias.delete(k));
  salvar([{t:"l",prefixo}]);
  $("#confLimpar").classList.remove("on"); render(); renderSel();
  toast(`${MESES[mes.getMonth()]} de ${mes.getFullYear()} limpo`);
};


/* ======================================================================
   Gravação na planilha Escala_Plantao.xlsx (tabelas do Excel)
   ====================================================================== */
const VERSAO = "1.0.0";
const TB  = { escala:"tbEscala", indisp:"tbIndisponibilidade", analistas:"tbAnalistas", feriados:"tbFeriados", conf:"tbConfig" };
const ABA = { escala:"Escala", indisp:"Indisponibilidade", analistas:"Analistas", feriados:"Feriados", conf:"Configuracoes" };
const CAB = {
  escala:    ["Data","AnalistaID","Plantonista","Email","Observacao"],
  indisp:    ["Data","AnalistaID","Analista"],
  analistas: ["ID","Nome","Email","Cor","Participa"],
  feriados:  ["Data","Nome","Tipo"],
  conf:      ["Inicio","Fim","Outlook","AvisoIncompleto","AvisoDias","AvisoEmail","TravarPassado"]
};
const DIALOGO = /[?&]dialogo=1/.test(location.search);

const limpa = s => String(s ?? "").replace(/[<>"]/g, "");
const simNao = v => v ? "Sim" : "Não";
const ehSim = v => !/^(n(ã|a)o|false|0)$/i.test(String(v ?? "").trim()) && String(v ?? "").trim() !== "";
const diasDoMes = (y, m) => Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => chave(new Date(y, m, i + 1)));
/* datas na planilha ficam como texto AAAA-MM-DD; se alguém digitar uma data de verdade, converte */
function normData(v){
  if (typeof v === "number" && v > 20000) { const d = new Date(Math.round((v - 25569) * 864e5)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`; }
  const s = String(v ?? "").trim(), br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return br ? `${br[3]}-${br[2]}-${br[1]}` : s;
}
const colLetra = n => String.fromCharCode(64 + n);

/* operações (o que mudou) */
const P = k => { const a = an(escala[k]); return { t:"p", k, id: escala[k] || "", nome: a ? a.nome : "", email: a ? a.email : "" }; };
const O = k => ({ t:"o", k, txt: obs[k] || "" });
const I = (k, id, on) => ({ t:"i", k, id, on, nome: (an(id) || {}).nome || "" });

/* ---------------- fonte: Excel (painel) ---------------- */
const FonteExcel = {
  async carregar(){
    return Excel.run(async ctx => {
      const t = {};
      for (const k in TB) { t[k] = ctx.workbook.tables.getItemOrNullObject(TB[k]); t[k].load("isNullObject"); }
      await ctx.sync();
      const faltando = Object.keys(TB).filter(k => t[k].isNullObject);
      if (faltando.length) return { faltando };
      const r = {};
      for (const k in TB) r[k] = { h: t[k].getHeaderRowRange().load("values"), b: t[k].getDataBodyRange().load("values") };
      await ctx.sync();
      const out = {};
      for (const k in TB) {
        const cab = r[k].h.values[0].map(x => String(x).trim());
        out[k] = r[k].b.values
          .filter(l => l.some(c => String(c ?? "").trim() !== ""))
          .map(l => Object.fromEntries(cab.map((c, j) => [c, l[j]])));
      }
      return out;
    });
  },

  async aplicar(ops){
    if (!ops.length) return {};
    const precisa = new Set();
    ops.forEach(o => {
      if (o.t === "p" || o.t === "o") precisa.add("escala");
      if (o.t === "i") precisa.add("indisp");
      if (o.t === "a") { precisa.add("analistas"); precisa.add("escala"); precisa.add("indisp"); }
      if (o.t === "f") precisa.add("feriados");
      if (o.t === "c") precisa.add("conf");
      if (o.t === "l") { precisa.add("escala"); precisa.add("indisp"); }
    });
    return Excel.run(async ctx => {
      const T = {}, R = {};
      precisa.forEach(k => {
        T[k] = ctx.workbook.tables.getItem(TB[k]);
        R[k] = { h: T[k].getHeaderRowRange().load("values"), b: T[k].getDataBodyRange().load("values") };
      });
      await ctx.sync();

      /* modelo em memória de cada tabela */
      const M = {};
      precisa.forEach(k => {
        const cab = R[k].h.values[0].map(x => String(x).trim());
        CAB[k].forEach(c => { if (!cab.includes(c)) throw new Error(`A tabela ${TB[k]} não tem a coluna "${c}".`); });
        M[k] = { cab, linhas: R[k].b.values.map((v, i) => ({ i, v: v.map(x => x ?? ""), mud: false, del: false })), novas: [] };
      });
      const col = (k, c) => M[k].cab.indexOf(c);
      const get = (k, l, c) => l.v[col(k, c)];
      const set = (k, l, c, val) => { const j = col(k, c); if (String(l.v[j]) !== String(val)) { l.v[j] = val; l.mud = true; } };
      const vivas = k => M[k].linhas.filter(l => !l.del).concat(M[k].novas.filter(l => !l.del));
      const achar = (k, f) => vivas(k).filter(l => f(l));
      const nova = (k, obj) => { const l = { i: -1, v: M[k].cab.map(c => obj[c] ?? ""), mud: true, del: false }; M[k].novas.push(l); return l; };
      const apagar = l => { l.del = true; };
      const daData = (k, d) => l => normData(get(k, l, "Data")) === d;

      for (const o of ops) {
        if (o.t === "p") {
          const ls = achar("escala", daData("escala", o.k));
          if (o.id) {
            const l = ls[0] || nova("escala", { Data: o.k });
            set("escala", l, "Data", o.k); set("escala", l, "AnalistaID", o.id); set("escala", l, "Plantonista", o.nome); set("escala", l, "Email", o.email);
            ls.slice(1).forEach(x => { const ob = get("escala", x, "Observacao"); if (ob && !get("escala", l, "Observacao")) set("escala", l, "Observacao", ob); apagar(x); });
          } else ls.forEach(l => {
            if (String(get("escala", l, "Observacao")).trim()) { set("escala", l, "AnalistaID", ""); set("escala", l, "Plantonista", ""); set("escala", l, "Email", ""); }
            else apagar(l);
          });
        }
        if (o.t === "o") {
          const ls = achar("escala", daData("escala", o.k));
          if (o.txt) { const l = ls[0] || nova("escala", { Data: o.k }); set("escala", l, "Observacao", o.txt); }
          else ls.forEach(l => { if (String(get("escala", l, "AnalistaID")).trim()) set("escala", l, "Observacao", ""); else apagar(l); });
        }
        if (o.t === "i") {
          const ls = achar("indisp", l => normData(get("indisp", l, "Data")) === o.k && String(get("indisp", l, "AnalistaID")) === o.id);
          if (o.on) { if (!ls.length) nova("indisp", { Data: o.k, AnalistaID: o.id, Analista: o.nome }); }
          else ls.forEach(apagar);
        }
        if (o.t === "l") {
          ["escala", "indisp"].forEach(k => achar(k, l => normData(get(k, l, "Data")).startsWith(o.prefixo)).forEach(apagar));
        }
        if (o.t === "a") {
          vivas("analistas").forEach(apagar);
          o.lista.forEach(a => nova("analistas", { ID: a.id, Nome: a.nome, Email: a.email, Cor: a.cor, Participa: simNao(a.ativo) }));
          const por = Object.fromEntries(o.lista.map(a => [a.id, a])), hoje = chave(new Date());
          vivas("escala").forEach(l => { const a = por[get("escala", l, "AnalistaID")];
            if (a && normData(get("escala", l, "Data")) >= hoje) { set("escala", l, "Plantonista", a.nome); set("escala", l, "Email", a.email); } });
          vivas("indisp").forEach(l => { const a = por[get("indisp", l, "AnalistaID")]; if (a) set("indisp", l, "Analista", a.nome); });
        }
        if (o.t === "f") {
          const ls = achar("feriados", l => normData(get("feriados", l, "Data")) === o.k && String(get("feriados", l, "Tipo")).trim() === o.tipo);
          if (o.on) { const l = ls[0] || nova("feriados", { Data: o.k, Tipo: o.tipo }); set("feriados", l, "Nome", o.nome || ""); ls.slice(1).forEach(apagar); }
          else ls.forEach(apagar);
        }
        if (o.t === "c") {
          const c = o.conf, l = vivas("conf")[0] || nova("conf", {});
          set("conf", l, "Inicio", c.inicio); set("conf", l, "Fim", c.fim); set("conf", l, "Outlook", simNao(c.outlook));
          set("conf", l, "AvisoIncompleto", simNao(c.avisoIncompleto)); set("conf", l, "AvisoDias", String(c.avisoDias));
          set("conf", l, "AvisoEmail", c.avisoEmail || ""); set("conf", l, "TravarPassado", simNao(c.travarPassado));
          vivas("conf").slice(1).forEach(apagar);
        }
      }

      /* grava: reaproveita linhas apagadas/vazias para as novas, depois apaga (de baixo pra cima) e acrescenta */
      for (const k of precisa) {
        const m = M[k], t = T[k], corpo = t.getDataBodyRange(), fmt = m.cab.map(() => "@");
        const novas = m.novas.filter(l => !l.del);
        const vagas = m.linhas.filter(l => l.del || (!l.mud && l.v.every(x => String(x).trim() === "")));
        while (novas.length && vagas.length) { const vg = vagas.shift(), nv = novas.shift(); vg.v = nv.v; vg.del = false; vg.mud = true; }
        if (m.linhas.length && m.linhas.every(l => l.del)) { const l0 = m.linhas[0]; l0.del = false; l0.v = m.cab.map(() => ""); l0.mud = true; }
        m.linhas.filter(l => l.mud && !l.del).forEach(l => {
          const r = corpo.getRow(l.i); r.numberFormat = [fmt]; r.values = [l.v.map(x => String(x ?? ""))];
        });
        m.linhas.filter(l => l.del).map(l => l.i).sort((a, b) => b - a).forEach(i => t.rows.getItemAt(i).delete());
        novas.forEach(l => { const r = t.rows.add(null, [l.v.map(x => String(x ?? ""))]).getRange(); r.numberFormat = [fmt]; r.values = [l.v.map(x => String(x ?? ""))]; });
      }
      await ctx.sync();
      return {};
    });
  },

  /* cria as abas e tabelas que faltam, com cabeçalhos e colunas em formato texto */
  async preparar(){
    return Excel.run(async ctx => {
      const t = {};
      for (const k in TB) { t[k] = ctx.workbook.tables.getItemOrNullObject(TB[k]); t[k].load("isNullObject"); }
      await ctx.sync();
      for (const k in TB) {
        if (!t[k].isNullObject) continue;
        let ws = ctx.workbook.worksheets.getItemOrNullObject(ABA[k]); ws.load("isNullObject"); await ctx.sync();
        if (ws.isNullObject) ws = ctx.workbook.worksheets.add(ABA[k]);
        const n = CAB[k].length, L = colLetra(n);
        ws.getRange(`A2:${L}2000`).numberFormat = Array.from({ length: 1999 }, () => CAB[k].map(() => "@"));
        ws.getRange(`A1:${L}1`).values = [CAB[k]];
        if (k === "conf") ws.getRange(`A2:${L}2`).values = [["17:00","08:00","Sim","Sim","5","","Sim"]];
        const tab = ws.tables.add(`A1:${L}2`, true);
        tab.name = TB[k];
        ws.getRange(`A1:${L}1`).format.columnWidth = 110;
      }
      await ctx.sync();
    });
  },

  async assinarMudancas(aoMudar){
    try {
      await Excel.run(async ctx => {
        Object.values(TB).forEach(n => ctx.workbook.tables.getItem(n).onChanged.add(async () => { aoMudar(); }));
        await ctx.sync();
      });
      return true;
    } catch (e) { return false; }
  },

  async criarPasta(base64){ await Excel.createWorkbook(base64); return {}; }
};

/* ---------------- fonte: janela de tela cheia (conversa com o painel) ---------------- */
const Mensageiro = {
  pendentes: {}, seq: 0, partes: {},
  enviar(alvo, obj){
    const s = JSON.stringify(obj), n = 24000, id = Math.random().toString(36).slice(2), total = Math.ceil(s.length / n) || 1;
    for (let k = 0; k < total; k++) alvo(JSON.stringify({ p: id, k, total, d: s.slice(k * n, (k + 1) * n) }));
  },
  receber(texto, cb){
    let m; try { m = JSON.parse(texto); } catch (e) { return; }
    if (!m || !m.p) return;
    const g = (this.partes[m.p] = this.partes[m.p] || []);
    g[m.k] = m.d;
    if (g.filter(x => x != null).length === m.total) { delete this.partes[m.p]; cb(JSON.parse(g.join(""))); }
  }
};
const FonteDialogo = {
  chamar(acao, arg){
    return new Promise((ok, falha) => {
      const id = ++Mensageiro.seq;
      Mensageiro.pendentes[id] = { ok, falha };
      Mensageiro.enviar(s => Office.context.ui.messageParent(s), { t: "rpc", id, acao, arg });
    });
  },
  carregar(){ return this.chamar("carregar"); },
  aplicar(ops){ return this.chamar("aplicar", ops); },
  preparar(){ return this.chamar("preparar"); },
  criarPasta(b64){ return this.chamar("criarPasta", b64); },
  assinarMudancas(){ return Promise.resolve(true); }
};
let fonte = FonteExcel;

/* ---------------- estado vindo da planilha ---------------- */
function aplicarDados(d){
  ANALISTAS = d.analistas.filter(a => String(a.ID || "").trim()).map(a => ({
    id: String(a.ID).trim(), nome: limpa(a.Nome).trim(), email: String(a.Email || "").trim(),
    cor: /^#[0-9a-f]{6}$/i.test(String(a.Cor).trim()) ? String(a.Cor).trim() : "#5F6670", ativo: ehSim(a.Participa || "Sim")
  }));
  [escala, indisp, obs, ferExtras].forEach(o => Object.keys(o).forEach(k => delete o[k]));
  ferRemovidos.clear();
  d.escala.forEach(l => { const k = normData(l.Data); if (!k) return;
    const id = String(l.AnalistaID || "").trim(); if (id) escala[k] = id;
    const t = String(l.Observacao || "").trim(); if (t) obs[k] = t; });
  d.indisp.forEach(l => { const k = normData(l.Data), id = String(l.AnalistaID || "").trim(); if (!k || !id) return;
    (indisp[k] = indisp[k] || []); if (!indisp[k].includes(id)) indisp[k].push(id); });
  d.feriados.forEach(l => { const k = normData(l.Data); if (!k) return;
    if (/remov/i.test(l.Tipo)) ferRemovidos.add(k); else ferExtras[k] = limpa(l.Nome) || "Feriado"; });
  const c = d.conf[0] || {};
  Object.assign(CONF, {
    inicio: String(c.Inicio || "17:00").slice(0, 5), fim: String(c.Fim || "08:00").slice(0, 5),
    outlook: ehSim(c.Outlook ?? "Sim"), avisoIncompleto: ehSim(c.AvisoIncompleto ?? "Sim"),
    avisoDias: +c.AvisoDias || 5, avisoEmail: String(c.AvisoEmail || "").trim(), travarPassado: ehSim(c.TravarPassado ?? "Sim")
  });
}
function redesenhar(){
  render(); renderSel();
  if ($("#vCfg").classList.contains("on")) {
    const digitando = document.activeElement && $("#vCfg").contains(document.activeElement);
    if (!rascunho) renderCfg();
    if (!digitando) { opcoesMes(); renderConf(); renderFer(); }
  }
  if ($("#veu").classList.contains("on") && diaAberto && document.activeElement !== $("#cxObs")) abrirDia(diaAberto);
}

/* ---------------- telas de entrada ---------------- */
function telaEntrada(html){ $("#entradaCx").innerHTML = html; $("#entrada").classList.remove("oculto"); }
function fecharEntrada(){ $("#entrada").classList.add("oculto"); }
function telaPreparar(faltando){
  const lista = faltando.map(k => `<b>${TB[k]}</b>`).join(", ");
  const tudo = faltando.length === Object.keys(TB).length;
  telaEntrada(`<h1>${tudo ? "Planilha ainda não preparada" : "Faltam tabelas na planilha"}</h1>
    <p>${tudo ? "Esta pasta de trabalho ainda não tem a estrutura da escala. O suplemento cria as abas Escala, Indisponibilidade, Analistas, Feriados e Configuracoes, com as tabelas que o Power Automate vai ler."
              : `Não encontrei: ${lista}. O suplemento recria só o que falta, sem mexer no resto.`}</p>
    <button class="btn p" id="btnPreparar">Preparar esta planilha</button>
    <small>Use na planilha Escala_Plantao.xlsx, não na de chamados.</small>`);
  $("#btnPreparar").onclick = async () => {
    telaEntrada(`<div class="gira"></div><p>Criando as tabelas…</p>`);
    try { await fonte.preparar(); await iniciarDados(true); }
    catch (e) { telaEntrada(`<h1>Não foi possível preparar</h1><p>${limpa(e.message)}</p><button class="btn p" onclick="location.reload()">Tentar de novo</button>`); }
  };
}

/* ---------------- salvar / recarregar ---------------- */
let salvando = 0, recargaTimer = null, ultimaGravacao = 0;
function mostrarStatus(txt, erro){ const s = $("#status"); s.textContent = txt; s.classList.toggle("erro", !!erro); }
async function salvar(ops){
  ops = ops.filter(Boolean); if (!ops.length) return;
  salvando++; mostrarStatus("Salvando…");
  try { await fonte.aplicar(ops); ultimaGravacao = Date.now(); mostrarStatus("Salvo na planilha"); }
  catch (e) {
    mostrarStatus("Erro ao salvar", true);
    toast("Não foi possível salvar na planilha: " + limpa(e.message || e));
    agendarRecarga(0);
  } finally { salvando--; }
}
async function recarregar(){
  if (salvando) { agendarRecarga(1500); return; }
  try {
    const d = await fonte.carregar();
    if (d.faltando) { telaPreparar(d.faltando); return; }
    aplicarDados(d); redesenhar(); avisarDialogo();
  } catch (e) { mostrarStatus("Sem conexão com a planilha", true); }
}
function agendarRecarga(ms = 800){ clearTimeout(recargaTimer); recargaTimer = setTimeout(recarregar, ms); }

/* exportação: abre o arquivo como nova pasta no Excel (ou baixa, se não der) */
function paraBase64(u8){ let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
async function entregarArquivo(bytes, nome, rotulo){
  const podeCriar = DIALOGO || (window.Office && Office.context && Office.context.requirements && Office.context.requirements.isSetSupported("ExcelApi", "1.8"));
  if (podeCriar) {
    try { await fonte.criarPasta(paraBase64(bytes)); toast(`Escala de ${rotulo} aberta numa nova pasta do Excel. Salve com Arquivo › Salvar como.`); return; }
    catch (e) { /* cai para o download */ }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`Escala de ${rotulo} exportada`);
}

/* ---------------- janela de tela cheia ---------------- */
let dialogo = null;
function avisarDialogo(){ if (dialogo) { try { Mensageiro.enviar(s => dialogo.messageChild(s), { t: "mudou" }); } catch (e) { /* fechada */ } } }
function abrirTelaCheia(){
  const url = location.origin + location.pathname + "?dialogo=1";
  Office.context.ui.displayDialogAsync(url, { height: 100, width: 100, displayInIframe: true }, r => {
    if (r.status !== Office.AsyncResultStatus.Succeeded) { toast("Não foi possível abrir a tela cheia: " + (r.error && r.error.message)); return; }
    dialogo = r.value;
    dialogo.addEventHandler(Office.EventType.DialogMessageReceived, arg => Mensageiro.receber(arg.message, async m => {
      if (m.t !== "rpc") return;
      let resp;
      try { resp = { ok: true, res: await FonteExcel[m.acao](m.arg) }; }
      catch (e) { resp = { ok: false, erro: e.message || String(e) }; }
      Mensageiro.enviar(s => dialogo.messageChild(s), Object.assign({ t: "rpc-resp", id: m.id }, resp));
      if (m.acao === "aplicar" || m.acao === "preparar") agendarRecarga(300);
    }));
    dialogo.addEventHandler(Office.EventType.DialogEventReceived, () => { dialogo = null; agendarRecarga(0); });
  });
}
$("#btnTelaCheia").onclick = abrirTelaCheia;

/* ---------------- início ---------------- */
async function iniciarDados(primeiraVez){
  const d = await fonte.carregar();
  if (d.faltando) { telaPreparar(d.faltando); return false; }
  aplicarDados(d); fecharEntrada(); redesenhar();
  if (!DIALOGO && !eventosLigados) {
    eventosLigados = true;
    const comEventos = await FonteExcel.assinarMudancas(() => agendarRecarga(Date.now() - ultimaGravacao > 1500 ? 800 : 1500));
    setInterval(() => { if (!document.hidden) recarregar(); }, (comEventos ? 60 : 20) * 1000);
  }
  if (primeiraVez && !ANALISTAS.length) {
    document.querySelector('#abas [data-v="cfg"]').click();
    toast("Comece cadastrando os analistas");
  }
  return true;
}
async function iniciarPainel(){
  try { await iniciarDados(true); }
  catch (e) { telaEntrada(`<h1>Não consegui ler a planilha</h1><p>${limpa(e.message || e)}</p><button class="btn p" onclick="location.reload()">Tentar de novo</button>`); return; }
  if (Office.context.requirements.isSetSupported("DialogApi", "1.2")) $("#btnTelaCheia").classList.remove("oculto");
}
let eventosLigados = false;
function iniciarDialogo(){
  fonte = FonteDialogo;
  Office.context.ui.addHandlerAsync(Office.EventType.DialogParentMessageReceived, arg => Mensageiro.receber(arg.message, m => {
    if (m.t === "mudou") agendarRecarga(200);
    if (m.t === "rpc-resp") {
      const p = Mensageiro.pendentes[m.id]; if (!p) return; delete Mensageiro.pendentes[m.id];
      m.ok ? p.ok(m.res) : p.falha(new Error(m.erro));
    }
  }), async () => {
    try { await iniciarDados(false); }
    catch (e) { telaEntrada(`<h1>Não consegui ler a planilha</h1><p>${limpa(e.message || e)}</p>`); }
  });
}
if (window.Office && Office.onReady) {
  Office.onReady(info => {
    if (info.host !== Office.HostType.Excel) {
      telaEntrada(`<h1>Abra pelo Excel</h1><p>Esta tela funciona dentro do Excel, na planilha <b>Escala_Plantao.xlsx</b>: guia <b>Página Inicial › Escala de Plantão</b>.</p>`);
      return;
    }
    DIALOGO ? iniciarDialogo() : iniciarPainel();
  });
} else {
  telaEntrada(`<h1>Abra pelo Excel</h1><p>Esta tela funciona dentro do Excel, na planilha <b>Escala_Plantao.xlsx</b>.</p>`);
}
window.__escala = { escala, indisp, obs, CONF, get ANALISTAS(){ return ANALISTAS; }, recarregar };
