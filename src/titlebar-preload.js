const { contextBridge, ipcRenderer } = require('electron');

const SEND = ['win:minimize', 'win:toggle-maximize', 'win:close', 'theme:click', 'hl:set-mode'];
const INVOKE = ['win:is-maximized', 'win:is-pinned', 'win:toggle-pin', 'hl:get-mode', 'hl:get-detected', 'theme:get'];
const ON = ['win:maximized', 'theme:state', 'theme:icon', 'hl:detected'];

contextBridge.exposeInMainWorld('dc', {
  send: (channel, ...args) => { if (SEND.includes(channel)) ipcRenderer.send(channel, ...args); },
  invoke: (channel, ...args) =>
    INVOKE.includes(channel) ? ipcRenderer.invoke(channel, ...args) : Promise.reject(new Error('blocked channel')),
  on: (channel, fn) => { if (ON.includes(channel)) ipcRenderer.on(channel, (_e, ...args) => fn(...args)); },
});