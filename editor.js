'use strict';
const el = id => document.getElementById(id);
const limits = {profile:[1000,350000],about:[1200,400000],records:[1600,500000],institutions:[512,180000]};
let prepared = null, state = null;
function download(blob, filename) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
const canvas = el('preview');
const encode = (type, quality) => new Promise(resolve => canvas.toBlob(resolve,type,quality));
el('photo').addEventListener('change', clearImage);
el('category').addEventListener('change', clearImage);
function clearImage() { prepared = null; el('download-image').disabled = true; canvas.hidden = true; el('image-status').textContent = ''; }
el('prepare').addEventListener('click', async () => {
  clearImage();
  const file = el('photo').files[0], category = el('category').value;
  if (!file || file.size > 25_000_000 || !['image/jpeg','image/png','image/webp'].includes(file.type)) {
    el('image-status').textContent = 'Escolha uma imagem JPEG, PNG ou WebP de até 25 MB.'; return;
  }
  const [maxDimension,maxBytes] = limits[category];
  el('prepare').disabled = true; el('photo').disabled = true; el('category').disabled = true;
  el('image-status').textContent = 'Preparando…';
  let bitmap;
  try {
    bitmap = await createImageBitmap(file,{imageOrientation:'from-image'});
    if (bitmap.width * bitmap.height > 50_000_000) throw new Error('Imagem muito grande; use uma versão com menos de 50 megapixels.');
    let scale = Math.min(1,maxDimension/Math.max(bitmap.width,bitmap.height));
    const mime = category === 'institutions' ? 'image/png' : 'image/jpeg';
    let blob;
    for(let i=0;i<12;i++){
      canvas.width = Math.max(1,Math.round(bitmap.width * scale));
      canvas.height = Math.max(1,Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if(mime==='image/jpeg'){ctx.fillStyle='#faf8f3';ctx.fillRect(0,0,canvas.width,canvas.height);}
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [.88,.82,.76,.70,.64]){
        blob = await encode(mime,quality);
        if(blob && blob.size<=maxBytes)break;
        if(mime==='image/png')break;
      }
      if(blob && blob.size<=maxBytes)break;
      scale *= .8;
    }
    if(!blob || blob.size>maxBytes || blob.type!==mime)throw new Error('Não foi possível gerar uma imagem dentro do limite.');
    const basename = file.name.replace(/\.[^.]+$/,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,75) || 'foto';
    const filename = basename+(mime==='image/png'?'.png':'.jpg');
    prepared = {blob,filename};
    canvas.hidden=false;el('download-image').disabled=false;
    el('image-status').textContent = 'Pronta: '+canvas.width+' × '+canvas.height+' px, '+Math.ceil(blob.size/1000)+' KB. Envie ao GitHub como images/'+category+'/'+filename;
  } catch(e) {el('image-status').textContent='Não foi possível preparar: '+e.message;}
  finally { if(bitmap)bitmap.close();el('prepare').disabled=false;el('photo').disabled=false;el('category').disabled=false; }
});
el('download-image').addEventListener('click',()=>{if(prepared)download(prepared.blob,prepared.filename);});

const labels = {
  name:'Nome',photo:'Caminho da foto principal',aboutPhotos:'Fotos do Sobre (caminhos)',email:'E-mail',lattes:'Link do Lattes',lattesId:'ID Lattes',orcid:'Link ORCID',github:'Link GitHub',
  affiliations:'Vínculos institucionais',role:'Função',lab:'Instituição',labShort:'Sigla',period:'Período',logo:'Caminho do logo',url:'Link',education:'Formação (dados auxiliares)',
  degree:'Curso',institution:'Instituição',detail:'Detalhes',researchAgenda:'Agenda de pesquisa',focus:'Tema (dado auxiliar)',approach:'Abordagem (dado auxiliar)',keywords:'Palavras-chave',
  trajectory:'Trajetória acadêmica',projects:'Projetos',methods:'Métodos',tools:'Ferramentas',publications:'Produção acadêmica',paragraphs:'Parágrafos do Sobre',
  text:'Texto',title:'Título',desc:'Descrição',tags:'Marcadores',image:'Caminho da imagem',year:'Ano',context:'Evento / Instituição',caption:'Legenda',alt:'Descrição da foto para acessibilidade',
  link:'Link do evento (opcional)',venue:'Periódico / evento',authors:'Autores'
};
const schemas = {
  aboutPhotos:'', affiliations:{role:'',lab:'',labShort:'',period:'',logo:'',url:''}, keywords:{text:''},
  trajectory:{period:'',title:'',institution:'',desc:''}, projects:{period:'',title:'',desc:'',tags:[]},
  methods:{text:''},tools:{text:''},publications:{year:'',venue:'',title:'',authors:'',url:''},
  records:{image:'',title:'',year:'',context:'',caption:'',alt:'',link:''},paragraphs:{text:''},tags:{text:''}
};
const optionalKeys = { records:['link'], publications:['url','venue','authors'], affiliations:['logo','url'] };
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,action){const b=node('button',text,'secondary');b.type='button';b.addEventListener('click',action);return b;}
function group(title,inside){const d=node('details');d.append(node('summary',title),inside);return d;}
function uid(){return 'item-'+Array.from(crypto.getRandomValues(new Uint8Array(8))).map(n=>n.toString(16).padStart(2,'0')).join('');}
function field(parent,key,groupName){
  const value=parent[key], title=labels[key]||key;
  if(Array.isArray(value)){
    const box=node('div');
    function rebuild(){
      box.replaceChildren();
      value.forEach((item,i)=>{
        const f=node('fieldset');f.append(node('legend',String(i+1)+'. '+(item?.title||item?.role||item?.text||'Item').slice(0,70)));
        if(typeof item==='object'&&item!==null) f.append(fields(item,key));
        else f.append(input(value,i,'Caminho / texto'));
        const actions=node('div');
        if(i>0)actions.append(button('Subir',()=>{[value[i-1],value[i]]=[value[i],value[i-1]];rebuild();}));
        if(i<value.length-1)actions.append(button('Descer',()=>{[value[i+1],value[i]]=[value[i],value[i+1]];rebuild();}));
        actions.append(button('Remover',()=>{if(confirm('Remover este item da sua edição? As mudanças só valem após a publicação.')){value.splice(i,1);rebuild();}}));
        f.append(actions);box.append(f);
      });
      box.append(button('Adicionar item',()=>{
        const template=schemas[key];
        if(template===undefined)return;
        value.push(typeof template==='object'?{id:uid(),...structuredClone(template)}:template);
        rebuild();
      }));
    }
    rebuild();return group(title,box);
  }
  if(value&&typeof value==='object')return group(title,fields(value,key));
  return input(parent,key,title);
}
function input(parent,key,title){
  const label=node('label',title);
  const value=String(parent[key]??'');
  const control=node(value.length>80||['text','desc','caption','alt'].includes(key)?'textarea':'input');
  if(control.tagName==='INPUT')control.type='text';
  control.value=value;control.maxLength=20000;
  control.addEventListener('input',()=>{parent[key]=control.value;});
  label.append(control);return label;
}
function fields(obj,groupName){
  const box=node('div');
  if(optionalKeys[groupName])for(const k of optionalKeys[groupName])if(!(k in obj))obj[k]='';
  Object.keys(obj).filter(k=>!['id','languages','lattesSync'].includes(k)).forEach(k=>box.append(field(obj,k,groupName)));
  return box;
}
function render(data){
  if(!data||!data.config||!data.content||!Array.isArray(data.records)||!Array.isArray(data.about?.paragraphs)||!data.texts)throw new Error('Arquivo site.json inválido.');
  state=data;
  const wrapper=el('editor');
  wrapper.replaceChildren(
    group('Dados pessoais, fotos e vínculos',fields(data.config,'config')),
    group('Sobre mim — parágrafos',fields(data.about,'about')),
    group('Trajetória, projetos, métodos e publicações',fields(data.content,'content')),
    group('Registros acadêmicos',field(data,'records','records')),
    group('Títulos e textos fixos (avançado)',fields(data.texts,'texts'))
  );
  el('content-status').textContent='Conteúdo disponível. Edite e baixe o arquivo quando terminar.';
  el('download-content').disabled=false;
}
fetch('data/site.json').then(r=>{if(!r.ok)throw new Error('Arquivo indisponível');return r.json();}).then(render).catch(e=>{el('content-status').textContent=e.message;});
el('load-file').addEventListener('change',async()=>{
  const file=el('load-file').files[0];if(!file||file.size>1_000_000)return;
  try{render(JSON.parse(await file.text()));}catch(e){el('content-status').textContent='Não foi possível carregar: '+e.message;}
});
el('download-content').addEventListener('click',()=>{
  if(state)download(new Blob([JSON.stringify(state,null,2)+'\n'],{type:'application/json'}),'site.json');
});
