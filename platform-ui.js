// Rios敖丙 · platform capabilities are explicit.
if(window.desktop.platform==='darwin'){
 for(const name of ['lighting','panels'])document.querySelector('[data-view="'+name+'"]').hidden=true;
 const pause=document.getElementById('fullscreenPause');pause.disabled=true;pause.closest('label').title='Mac 版暂不支持检测其他应用全屏状态';
 const info=document.querySelector('#settingsView .settings-card');
 info.querySelectorAll('p').forEach(p=>{if(p.textContent.includes('Windows 版'))p.textContent=p.textContent.replace('Windows 版','Mac Intel 测试版');if(p.textContent.includes('Windows 资源管理器'))p.textContent='使用 macOS 桌面窗口播放。支持普通外接显示器；休眠恢复和多桌面行为需真机验证。';if(p.textContent.includes('Windows 桌面'))p.textContent='遇到问题可导出本地诊断。Mac 版暂不包含乔思伯专用副屏与 Windows 灯控。';});
 const version=document.querySelector('.aside-bottom small');
 version.textContent='MAC INTEL · '+version.textContent;
}
