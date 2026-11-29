// Rios敖丙 · native desktop-window capabilities.
function windowOptions(platform=process.platform){return platform==='darwin'?{type:'desktop'}:{};}
function configureMacDesktop(window){
 // kCGDesktopWindowLevel + 1: above the wallpaper, below desktop icons.
 window.setAlwaysOnTop(true,'desktop',1);
 window.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:false,skipTransformProcessType:true});
}
module.exports={windowOptions,configureMacDesktop};
