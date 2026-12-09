/**
 * 极简状态机：状态 + 事件 -> 新状态。
 * 所有状态迁移必须声明，禁止在各处散落 if (status === ...) 判断。
 */
export interface TransitionDef<S extends string, E extends string> {
  from: S;
  event: E;
  to: S;
}

export class StateMachine<S extends string, E extends string> {
  private readonly map = new Map<string, S>();

  constructor(transitions: TransitionDef<S, E>[]) {
    for (const t of transitions) {
      const key = this.key(t.from, t.event);
      if (this.map.has(key)) throw new Error(`duplicate transition: ${key}`);
      this.map.set(key, t.to);
    }
  }

  can(from: S, event: E): boolean {
    return this.map.has(this.key(from, event));
  }

  /** 非法迁移抛错，调用方统一转成 400 */
  transition(from: S, event: E): S {
    const to = this.map.get(this.key(from, event));
    if (!to) throw new Error(`illegal transition: ${from} + ${event}`);
    return to;
  }

  private key(from: string, event: string): string {
    return `${from}::${event}`;
  }
}
