const {test} = require('node:test');
const assert = require('node:assert/strict');
const {windowOptions, configureMacDesktop} = require('./desktop-platform');

test('macOS uses desktop window while Windows keeps native attachment', () => {
 assert.deepEqual(windowOptions('darwin'), {type:'desktop'});
 assert.deepEqual(windowOptions('win32'), {});
});

test('Mac video uses a native level between the wallpaper and desktop icons', () => {
 const handle = Buffer.alloc(8);
 const view = Symbol('NSView');
 const nativeWindow = Symbol('NSWindow');
 const calls = [];
 const functions = new Map([
  ['int32_t CGWindowLevelForKey(int32_t key)', key => ({2:-100, 4:0, 18:-80})[key]],
  ['void *sel_registerName(const char *name)', name => name],
  ['void *objc_msgSend(void *receiver, void *selector)', (receiver, selector) => {
   assert.equal(receiver, view);
   assert.equal(selector, 'window');
   return nativeWindow;
  }],
  ['void objc_msgSend(void *receiver, void *selector, intptr_t level)', (...args) => calls.push(args)],
  ['intptr_t objc_msgSend(void *receiver, void *selector)', (receiver, selector) => {
   assert.equal(receiver, nativeWindow);
   assert.equal(selector, 'level');
   return -99;
  }]
 ]);
 configureMacDesktop({
  getNativeWindowHandle: () => handle,
  setVisibleOnAllWorkspaces: (...args) => calls.push(args)
 }, {
  load: () => ({func: signature => functions.get(signature)}),
  decode: (data, type) => {
   assert.equal(data, handle);
   assert.equal(type, 'void *');
   return view;
  }
 });
 assert.deepEqual(calls, [
  [true, {visibleOnFullScreen:false, skipTransformProcessType:true}],
  [nativeWindow, 'setLevel:', -99]
 ]);
});
