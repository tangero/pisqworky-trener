/* Web Worker s enginem Rapfi (WebAssembly, jedno vlákno).
 * Příkazy protokolu Piskvork se posílají jako text. Jednovláknový engine počítá
 * synchronně uvnitř sendCommand, takže po jeho návratu je odpověď kompletní
 * a můžeme poslat zprávu „done“ s id úlohy. */
/* eslint-disable no-undef */
let engine = null;

self.onmessage = async (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    try {
      const base = msg.base;
      importScripts(base + 'rapfi-single-simd128.js');
      engine = await Rapfi({
        arguments: [], // bez argumentů engine načte /config.toml a neuronovou síť
        locateFile: (path) => base + path,
        onReceiveStdout: (line) => self.postMessage({ type: 'out', line }),
        onReceiveStderr: (line) => self.postMessage({ type: 'err', line }),
        onExit: (code) => self.postMessage({ type: 'exit', code }),
        setStatus: (status) => self.postMessage({ type: 'status', status }),
      });
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({ type: 'fatal', error: String(err && err.message ? err.message : err) });
    }
    return;
  }
  if (msg.type === 'job') {
    if (!engine) {
      self.postMessage({ type: 'done', id: msg.id, error: 'engine není načtený' });
      return;
    }
    try {
      for (const cmd of msg.commands) engine.sendCommand(cmd);
      self.postMessage({ type: 'done', id: msg.id });
    } catch (err) {
      self.postMessage({ type: 'done', id: msg.id, error: String(err) });
    }
  }
};
