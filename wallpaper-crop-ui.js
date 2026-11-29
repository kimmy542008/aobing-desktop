// Desktop wallpapers share the same source-region editor as USB panels.
const wallpaperCropActions=document.createElement('div');wallpaperCropActions.className='wallpaper-crop-actions';
const wallpaperCropButton=document.createElement('button');wallpaperCropButton.id='wallpaperCrop';wallpaperCropButton.textContent='选择显示区域';
const wallpaperCropReset=document.createElement('button');wallpaperCropReset.id='wallpaperCropReset';wallpaperCropReset.textContent='重置区域';
const wallpaperCropSummary=document.createElement('small');wallpaperCropSummary.id='wallpaperCropSummary';wallpaperCropSummary.className='hint';
wallpaperCropActions.append(wallpaperCropButton,wallpaperCropReset,wallpaperCropSummary);document.querySelector('.panel-actions').before(wallpaperCropActions);
function selectedWallpaperCrop(){return state?.wallpaperCrops?.[$('display').value]?.[selected?.id]||null;}
window.refreshWallpaperCrop=()=>{
 wallpaperCropButton.disabled=wallpaperCropReset.disabled=!selected;
 wallpaperCropSummary.textContent=selectedWallpaperCrop()?'已选择显示区域 · 应用到桌面后生效':'显示范围：完整素材';
};
wallpaperCropButton.onclick=async()=>{
 if(!selected)return;const item=selected,displayId=$('display').value,display=state.displays.find(d=>String(d.id)===String(displayId));
 if(!display){toast('请选择有效的显示器。');return;}
 try{
  const draft={path:item.path,crop:selectedWallpaperCrop(),rotation:0,fit:state.settings.fit};
  const crop=await openPanelCrop({kind:'wallpaper',details:{width:display.width||1920,height:display.height||1080}},draft);
  if(crop){state=await call('wallpaper-crop',{id:item.id,displayId,crop});refreshWallpaperCrop();toast('区域已保存，点击“应用到桌面”生效。');}
 }catch(error){toast(error.message);}
};
wallpaperCropReset.onclick=async()=>{if(!selected)return;try{state=await call('wallpaper-crop',{id:selected.id,displayId:$('display').value,crop:null});refreshWallpaperCrop();toast('已重置显示区域，重新应用到桌面后生效。');}catch(error){toast(error.message);}};
refreshWallpaperCrop();
$('display').addEventListener('change',refreshWallpaperCrop);
