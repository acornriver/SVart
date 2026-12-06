(() => {
  if (window.__au) return;
  const A = window.__au = { active: new Set(), peak: 0, peakTag: {}, late: {}, past: {}, jumps: {}, starts: {}, stopsNow: {}, created: {}, log: [] };
  const RT = () => (typeof getAudioContext === 'function' ? getAudioContext() : null);
  const isRT = (ctx) => ctx && !(ctx instanceof OfflineAudioContext);
  const tag = () => {
    const lines = (new Error().stack || '').split('\n').slice(2);
    const out = [];
    for (const l of lines) {
      const m = l.match(/at (?:async )?([\w$.<>]+)? ?\(?.*\/([\w.-]+\.js):(\d+)/);
      if (!m || /instrument/.test(l) || /\/lib\//.test(l)) continue;
      out.push(m[2] + ':' + (m[1] || 'anon')); if (out.length >= 2) break;
    }
    return out.join('<') || '?';
  };
  const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  const stageNow = () => window.GlobalState?.currentStage || '?';
  // tag params with owning context and birth time
  const B = BaseAudioContext.prototype;
  for (const name of Object.getOwnPropertyNames(B)) {
    if (!/^create/.test(name) || typeof B[name] !== 'function' || name === 'createBuffer' || name === 'createPeriodicWave') continue;
    const orig = B[name];
    B[name] = function (...args) {
      const node = orig.apply(this, args);
      if (isRT(this)) {
        inc(A.created, stageNow() + ' ' + name.slice(6));
        const now = this.currentTime;
        for (const k in node) { try { const p = node[k]; if (p instanceof AudioParam) { p.__ctx = this; p.__born = now; p.__name = name.slice(6) + '.' + k; } } catch (e) {} }
        node.__born = now;
      }
      return node;
    };
  }
  const S = AudioScheduledSourceNode.prototype, sp = S.stop;
  const wrapStart = (proto) => { if (!Object.prototype.hasOwnProperty.call(proto, 'start')) return; const st = proto.start; proto.start = function (when = 0, ...r) {
    const ctx = this.context;
    if (isRT(ctx)) {
      const t = tag(); inc(A.starts, t); this.__t = t;
      if (when && when < ctx.currentTime - 0.003) { inc(A.late, t); A.log.push(['late', stageNow(), t, +(ctx.currentTime - when).toFixed(3)]); }
      A.active.add(this); if (A.active.size > A.peak) { A.peak = A.active.size; A.peakStage = stageNow(); const m = {}; for (const s of A.active) inc(m, s.__t); A.peakTag = m; }
      this.addEventListener('ended', () => A.active.delete(this));
    }
    return st.call(this, when, ...r);
  }; };
  wrapStart(S); wrapStart(AudioBufferSourceNode.prototype); if (window.ConstantSourceNode) wrapStart(ConstantSourceNode.prototype);
  S.stop = function (when = 0, ...r) {
    const ctx = this.context;
    if (isRT(ctx) && (!when || when <= ctx.currentTime + 0.002)) inc(A.stopsNow, (this.__t || '?') + ' by ' + tag());
    return sp.call(this, when, ...r);
  };
  const P = AudioParam.prototype;
  for (const fn of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'setValueCurveAtTime']) {
    const orig = P[fn];
    P[fn] = function (...args) {
      const ctx = this.__ctx; const time = fn === 'setValueCurveAtTime' ? args[1] : args[1];
      if (isRT(ctx) && typeof time === 'number' && time < ctx.currentTime - 0.01 && ctx.currentTime - this.__born > 0.05) {
        const t = tag(); inc(A.past, fn + ' ' + this.__name + ' ' + t); A.log.push(['past', stageNow(), fn, this.__name, t, +(ctx.currentTime - time).toFixed(3)]);
      }
      return orig.apply(this, args);
    };
  }
  const desc = Object.getOwnPropertyDescriptor(P, 'value');
  Object.defineProperty(P, 'value', {
    get() { return desc.get.call(this); },
    set(v) {
      const ctx = this.__ctx;
      if (isRT(ctx) && ctx.currentTime - this.__born > 0.1 && /Gain\.gain|Panner\.pan|Oscillator\.frequency|BiquadFilter\.gain/.test(this.__name || '')) {
        const old = desc.get.call(this); const d = Math.abs(v - old);
        const big = /BiquadFilter\.gain/.test(this.__name) ? d > 1 : /gain/.test(this.__name) ? d > 0.05 : /pan/.test(this.__name) ? d > 0.1 : d / Math.max(1, Math.abs(old)) > 0.2;
        if (big) { const t = tag(); inc(A.jumps, this.__name + ' ' + t); A.log.push(['jump', stageNow(), this.__name, t, +old.toFixed(3), +(+v).toFixed(3)]); }
      }
      desc.set.call(this, v);
    }, configurable: true,
  });
})();
