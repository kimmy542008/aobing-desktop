const panelDrafts=new Map();let panelState;
const panelStyles=document.createElement('link');panelStyles.rel='stylesheet';panelStyles.href='panel-ui.css';document.head.append(panelStyles);
const cropStyles=document.createElement('link');cropStyles.rel='stylesheet';cropStyles.href='panel-crop.css';document.head.append(cropStyles);
function panelControl(label,options,value){const wrap=document.createElement('label');wrap.append(document.createTextNode(label));const select=document.createElement('select');for(const [key,text]of options){const option=document.createElement('option');option.value=key;option.textContent=text;select.append(option);}select.value=value;wrap.append(select);return {wrap,select};}
function drawPanels(data){
 panelState=data;const host=document.getElementById('panelDevices');
 document.getElementById('panelNotice').textContent=data.vendorRunning?'检测到原厂软件正在运行，请先从托盘退出 JONSBO-AIO，再应用副屏。':'本地直连模式 · 每块屏幕可设置不同的素材';
 // Keep focused controls stable while device status changes.
 if(host.children.length&&data.devices.length===host.children.length){for(const device of data.devices){const row=host.querySelector('[data-panel="'+device.id+'"]');if(row){row.querySelector('.device-state').textContent=device.error?device.error:device.busy?'正在连接或切换…':device.running?'正在播放':device.connected?'已连接 · 等待应用':'未连接';const size=row.querySelector('.device-size');if(device.details)size.textContent=device.details.width+' × '+device.details.height;row.querySelector('.panel-apply').disabled=!device.connected||device.busy;}}return;}
 host.replaceChildren();for(const device of data.devices){
  const draft=panelDrafts.get(device.id)||{fit:'contain',rotation:device.transport==='serial'?90:0,...data.configs?.[device.id]};panelDrafts.set(device.id,draft);
  const card=document.createElement('article');card.className='device-card';card.dataset.panel=device.id;
  const heading=document.createElement('div');heading.className='device-heading';const title=document.createElement('h2');title.textContent=device.label;const dimensions=document.createElement('span');dimensions.className='device-size';dimensions.textContent=device.details?device.details.width+' × '+device.details.height:device.transport==='serial'?'462 × 1920':'480 × 480';heading.append(title,dimensions);
  const visual=document.createElement('div');visual.className='device-visual '+(device.transport==='serial'?'strip':'square');const silhouette=document.createElement('div');silhouette.textContent=device.transport==='serial'?'长条屏':'方形屏';visual.append(silhouette);
  const status=document.createElement('p');status.className='device-state';status.textContent=device.connected?'已连接 · 等待应用':'未连接';
  const source=document.createElement('p');source.className='device-source';source.textContent=draft.sourceId?'映射窗口 · '+draft.sourceName:draft.path||'尚未选择素材';source.title=draft.path||'';
  const cropSummary=document.createElement('p');cropSummary.className='device-crop-summary';const updateCrop=()=>cropSummary.textContent=draft.crop?'已选择显示区域 · 可重新调整':'显示范围：完整素材';updateCrop();
  const mediaActions=document.createElement('div');mediaActions.className='device-media-actions';
  const choose=document.createElement('button');choose.textContent='选择图片 / 视频';choose.onclick=async()=>{try{const file=await call('panel-file');if(file){if(file!==draft.path)draft.crop=null;draft.path=file;delete draft.sourceId;delete draft.sourceName;source.textContent=file;source.title=file;updateCrop();}}catch(error){toast(error.message);}};
  const selectArea=document.createElement('button');selectArea.className='panel-select-area';selectArea.textContent='选择显示区域';selectArea.onclick=async()=>{try{if(draft.sourceId)throw Error('窗口映射可调整画面方向与适配方式；素材区域裁切请切回图片或视频。');const crop=await openPanelCrop(device,draft);if(crop){draft.crop=crop;updateCrop();}}catch(error){toast(error.message);}};
  const resetArea=document.createElement('button');resetArea.textContent='重置区域';resetArea.onclick=()=>{draft.crop=null;updateCrop();};const mapping=document.createElement('button');mapping.textContent='映射软件窗口';
  mapping.onclick=async()=>{try{
   const sources=await call('panel-sources');
   const dialog=document.createElement('dialog');const title=document.createElement('h3');title.textContent='选择要映射的软件窗口';
   const list=document.createElement('select');list.size=10;list.style.maxWidth='650px';
   for(const entry of sources){const option=document.createElement('option');option.value=entry.id;option.textContent=entry.name;list.append(option);}
   const confirm=document.createElement('button');confirm.textContent='选择此窗口';
   const cancel=document.createElement('button');cancel.textContent='取消';
   const hint=document.createElement('p');hint.textContent='先打开播放器并保持窗口展开。选择后点击“应用到此副屏”。关闭窗口后需重新选择，受保护的视频可能无法采集。';
   confirm.onclick=()=>{const selected=sources.find(entry=>entry.id===list.value);if(!selected)return;draft.sourceId=selected.id;draft.sourceName=selected.name;draft.crop=null;source.textContent='映射窗口 · '+selected.name;updateCrop();dialog.close();};
   cancel.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.append(title,list,hint,confirm,cancel);document.body.append(dialog);dialog.showModal();
  }catch(error){toast(error.message);}};
  mediaActions.append(choose,mapping,selectArea,resetArea);
  const controls=document.createElement('div');controls.className='device-controls';
  const rotation=panelControl('画面方向',[['0','原始方向'],['90','顺时针 90°'],['180','旋转 180°'],['270','逆时针 90°']],String(draft.rotation));
  const fit=panelControl('画面适配',[['contain','完整显示'],['cover','填充屏幕'],['fill','拉伸铺满']],draft.fit);
  rotation.select.onchange=()=>draft.rotation=Number(rotation.select.value);fit.select.onchange=()=>draft.fit=fit.select.value;controls.append(rotation.wrap,fit.wrap);
  const actions=document.createElement('div');actions.className='device-actions';const apply=document.createElement('button');apply.className='primary panel-apply';apply.textContent='▷ 应用到此副屏';apply.disabled=!device.connected;apply.onclick=async()=>{apply.disabled=true;status.textContent='正在连接并发送画面…';try{const result=await call('panel-start',{id:device.id,config:{...draft}});drawPanels(result);toast(device.label+'已开始播放。');}catch(error){status.textContent=error.message;toast(error.message);}finally{apply.disabled=false;}};
  const stop=document.createElement('button');stop.textContent='停止';stop.onclick=async()=>{try{drawPanels(await call('panel-stop',device.id));toast('已停止副屏，下次启动不再自动恢复。');}catch(error){toast(error.message);}};actions.append(apply,stop);
  card.append(heading,visual,status,source,mediaActions,cropSummary,controls,actions);host.append(card);
 }
}
async function scanPanels(){document.getElementById('refreshPanels').disabled=true;try{drawPanels(await call('panel-status'));}catch(error){document.getElementById('panelNotice').textContent=error.message;}finally{document.getElementById('refreshPanels').disabled=false;}}
document.getElementById('refreshPanels').onclick=scanPanels;document.querySelector('[data-view="panels"]').addEventListener('click',()=>{scanPanels();});window.desktop.onPanels(drawPanels);
