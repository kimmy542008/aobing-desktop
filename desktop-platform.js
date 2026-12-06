// Rios敖丙 · native desktop-window capabilities.
function windowOptions(platform=process.platform){return platform==='darwin'?{type:'desktop'}:{};}

// CGWindowLevelKey values from CoreGraphics/CGWindowLevel.h.
const desktopWindowKey = 2;
const normalWindowKey = 4;
const desktopIconWindowKey = 18;

function configureMacDesktop(window, koffi = require('koffi')) {
 const coreGraphics = koffi.load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics');
 const objc = koffi.load('/usr/lib/libobjc.A.dylib');
 const windowLevelForKey = coreGraphics.func('int32_t CGWindowLevelForKey(int32_t key)');
 const registerSelector = objc.func('void *sel_registerName(const char *name)');
 const getWindow = objc.func('void *objc_msgSend(void *receiver, void *selector)');
 const setLevel = objc.func('void objc_msgSend(void *receiver, void *selector, intptr_t level)');
 const getLevel = objc.func('intptr_t objc_msgSend(void *receiver, void *selector)');

 const level = windowLevelForKey(desktopWindowKey) + 1;
 if (level >= Math.min(windowLevelForKey(desktopIconWindowKey), windowLevelForKey(normalWindowKey))) {
  throw Error('无法确定安全的 macOS 桌面壁纸层级');
 }
 // Electron returns the NSView pointer bytes on macOS.
 const view = koffi.decode(window.getNativeWindowHandle(), 'void *');
 const nativeWindow = view && getWindow(view, registerSelector('window'));
 if (!nativeWindow) throw Error('无法取得 macOS 壁纸窗口');

 window.setVisibleOnAllWorkspaces(true, {visibleOnFullScreen:false, skipTransformProcessType:true});
 setLevel(nativeWindow, registerSelector('setLevel:'), level);
 if (Number(getLevel(nativeWindow, registerSelector('level'))) !== level) {
  throw Error('macOS 壁纸窗口层级设置失败');
 }
}
module.exports={windowOptions,configureMacDesktop};
