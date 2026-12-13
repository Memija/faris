/** Binary min-heap keyed by numeric priority. Values are integers (tile indices). */
export class MinHeap {
  private values: number[] = [];
  private priorities: number[] = [];

  get size() {
    return this.values.length;
  }

  push(value: number, priority: number) {
    this.values.push(value);
    this.priorities.push(priority);
    let i = this.values.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.priorities[parent] <= this.priorities[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number | undefined {
    if (this.values.length === 0) return undefined;
    const top = this.values[0];
    const lastValue = this.values.pop()!;
    const lastPriority = this.priorities.pop()!;
    if (this.values.length > 0) {
      this.values[0] = lastValue;
      this.priorities[0] = lastPriority;
      this.sinkDown(0);
    }
    return top;
  }

  private sinkDown(start: number) {
    let i = start;
    const n = this.values.length;
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let smallest = i;
      if (l < n && this.priorities[l] < this.priorities[smallest]) smallest = l;
      if (r < n && this.priorities[r] < this.priorities[smallest]) smallest = r;
      if (smallest === i) return;
      this.swap(i, smallest);
      i = smallest;
    }
  }

  private swap(a: number, b: number) {
    [this.values[a], this.values[b]] = [this.values[b], this.values[a]];
    [this.priorities[a], this.priorities[b]] = [this.priorities[b], this.priorities[a]];
  }
}
