import { describe, expect, it } from 'vitest';
import { layoutLayeredGraph } from './graphLayout';

const node = (id: string) => ({ id, position: { x: 0, y: 0 }, data: { label: id } });

describe('layoutLayeredGraph', () => {
  it('lays out chains from left to right without changing node data', () => {
    const nodes = [node('a'), node('b'), node('c')];
    const result = layoutLayeredGraph(nodes, [
      { source: 'a', target: 'b' },
      { source: 'b', target: 'c' },
    ]);

    expect(result[0].position.x).toBeLessThan(result[1].position.x);
    expect(result[1].position.x).toBeLessThan(result[2].position.x);
    expect(result.map((item) => item.data)).toEqual(nodes.map((item) => item.data));
  });

  it('stacks branches in a shared layer with stable ordering', () => {
    const nodes = [node('root'), node('first'), node('second')];
    const result = layoutLayeredGraph(nodes, [
      { source: 'root', target: 'first' },
      { source: 'root', target: 'second' },
    ]);

    expect(result[1].position.x).toBe(result[2].position.x);
    expect(result[1].position.y).toBeLessThan(result[2].position.y);
    expect(layoutLayeredGraph(nodes, [
      { source: 'root', target: 'first' },
      { source: 'root', target: 'second' },
    ])).toEqual(result);
  });

  it('places disconnected nodes and cycles deterministically', () => {
    const nodes = [node('a'), node('b'), node('orphan')];
    const result = layoutLayeredGraph(nodes, [
      { source: 'a', target: 'b' },
      { source: 'b', target: 'a' },
    ]);

    expect(new Set(result.map((item) => `${item.position.x}:${item.position.y}`)).size).toBe(3);
    expect(result.every((item) => Number.isFinite(item.position.x) && Number.isFinite(item.position.y))).toBe(true);
  });
});
