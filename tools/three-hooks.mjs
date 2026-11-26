// Node module hooks so the game's own modules (which import the bare specifier 'three', mapped by
// game/index.html's import map in the browser) also load under Node for the flight self-test.
const THREE_URL = new URL('../game/vendor/three/three.module.min.js', import.meta.url).href;

export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: THREE_URL, shortCircuit: true };
  return next(specifier, context);
}
