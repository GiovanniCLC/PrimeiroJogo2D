// Serviços de plataforma (input, áudio) injetados pelo app (apps/web/src/main.js).
// O core e os renderers importam os proxies abaixo e nunca tocam em DOM/WebAudio diretamente.
// Sem implementação registrada (ex.: testes Node), tudo vira no-op seguro.
const registry = { input: null, audio: null };

export function registerServices(impls) { Object.assign(registry, impls); }

function proxy(name, fallback) {
  return new Proxy({}, {
    get(_, key) {
      const impl = registry[name];
      if (impl && key in impl) {
        const v = impl[key];
        return typeof v === 'function' ? v.bind(impl) : v;
      }
      return fallback(key);
    },
  });
}

const noop = () => undefined;
export const input = proxy('input', (k) => (k === 'isDown' || k === 'justPressed' || k === 'justReleased' ? () => false : noop));
export const audio = proxy('audio', (k) => (k === 'muted' ? false : noop));
