const drainingKey = Symbol.for("crafty.runtime.draining");

type RuntimeGlobal = typeof globalThis & {
  [drainingKey]?: boolean;
};

const runtimeGlobal = globalThis as RuntimeGlobal;

export function markRuntimeDraining(): void {
  runtimeGlobal[drainingKey] = true;
}

export function isRuntimeDraining(): boolean {
  return runtimeGlobal[drainingKey] === true;
}
