import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
  type MockInstance,
} from 'vitest';
import { renderBarChart } from '../../src/utils/chart-renderer';

let consoleSpy: MockInstance<typeof console.log>;

beforeEach(() => {
  consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  consoleSpy.mockRestore();
});

describe('renderBarChart', () => {
  it('prints a placeholder and returns early when data is empty', () => {
    renderBarChart([]);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('No data to display');
  });

  it('prints a placeholder and returns early when every value is zero', () => {
    renderBarChart([{ label: 'a', value: 0 }]);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('All values are zero');
  });

  it('renders bars with values', () => {
    renderBarChart([{ label: 'react', value: 10 }]);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('react');
    expect(output).toContain('10');
  });
});
