import { contextBridge, ipcRenderer } from 'electron';
import { CHANNELS, type HollowApi } from '../shared/api';

// Exposes exactly the functions in HollowApi, each a plain IPC call. Nothing else.
const api = Object.fromEntries(
  CHANNELS.map((name) => [
    name,
    (...args: unknown[]) => ipcRenderer.invoke(`hollow:${name}`, ...args),
  ]),
) as unknown as HollowApi;

contextBridge.exposeInMainWorld('hollow', api);
