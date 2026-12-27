// A stub canvas for art tests: accepts every 2D call, counts drawImage, tracks save/restore depth and NaN arguments.
export function stubCanvas() {
  const calls = { nan: 0, canvases: 0 };
  const ctx = () => {
    const g = { count: { drawImage: 0 }, depth: 0 };
    return new Proxy(g, {
      get(o, k) {
        if (k in o) return o[k];
        return (...a) => {
          if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) calls.nan++;
          if (k === 'drawImage') { o.count.drawImage++; if (!a[0] || !(a[0].width > 0)) throw new Error('drawImage of an empty canvas'); }
          if (k === 'save') o.depth++; if (k === 'restore') o.depth--;
          if ((k === 'arc' && a[2] < 0) || (k === 'ellipse' && (a[2] < 0 || a[3] < 0))) throw new Error(`${k}: negative radius`);
          if (k === 'measureText') return { width: String(a[0]).length * (parseFloat(/([\d.]+)px/.exec(o.font || '10px')[1]) * 0.58) };
          if (k === 'getImageData') return { data: new Uint8ClampedArray(a[2] * a[3] * 4) };
          if (k.startsWith('create')) return { addColorStop() {} };
          return undefined;
        };
      },
    });
  };
  globalThis.document = { createElement: () => { calls.canvases++; const g = ctx(); return { width: 0, height: 0, getContext: () => g }; } };
  return { calls, ctx, reset: () => { calls.nan = 0; } };
}
