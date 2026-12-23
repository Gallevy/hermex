import { describe, test, expect } from 'vitest';
import {
  analyzeVariableDeclaration,
  analyzeDestructuringPattern,
  analyzeMemberExpression,
} from '../../../src/analyzer/patterns/variables';
import { createState } from '../../../src/analyzer/core/state';

describe('variables - analyzeVariableDeclaration', () => {
  test('does nothing for a declaration node with no declarator list', () => {
    const state = createState();

    analyzeVariableDeclaration({}, state);

    expect(state.componentNames.size).toBe(0);
  });

  test('ignores a declarator with no initialiser', () => {
    const state = createState();

    analyzeVariableDeclaration(
      { declarations: [{ id: { type: 'Identifier', name: 'Alias' } }] },
      state,
    );

    expect(state.componentNames.size).toBe(0);
  });

  test('resolves a member expression initialiser to a dotted assignment', () => {
    const state = createState();
    state.componentNames.add('Foundation.Button');

    analyzeVariableDeclaration(
      {
        start: 6,
        declarations: [
          {
            id: { type: 'Identifier', name: 'Alias' },
            init: {
              type: 'MemberExpression',
              object: { type: 'Identifier', name: 'Foundation' },
              property: { type: 'Identifier', name: 'Button' },
            },
          },
        ],
      },
      state,
    );

    expect(state.componentNames.has('Alias')).toBe(true);
  });
});

describe('variables - analyzeDestructuringPattern', () => {
  test('does nothing for a pattern with no properties', () => {
    const state = createState();

    analyzeDestructuringPattern({}, null, state);

    expect(state.componentNames.size).toBe(0);
  });

  test('skips rest elements and properties whose source is not a known namespace', () => {
    const state = createState();

    analyzeDestructuringPattern(
      {
        properties: [
          { type: 'RestElement' },
          {
            type: 'Property',
            shorthand: true,
            key: { type: 'Identifier', name: 'Button' },
          },
        ],
      },
      null,
      state,
    );

    expect(state.componentNames.size).toBe(0);
  });

  test('records a property destructured off a known namespace', () => {
    const state = createState();
    state.allIdentifiers.add('Foundation');

    analyzeDestructuringPattern(
      {
        start: 2,
        properties: [
          {
            type: 'Property',
            shorthand: true,
            key: { type: 'Identifier', name: 'Button' },
          },
        ],
      },
      { type: 'Identifier', name: 'Foundation' },
      state,
    );

    expect([...state.componentNames]).toEqual(['Button']);
  });
});

describe('variables - analyzeMemberExpression', () => {
  test('registers the property of a namespace access as a component', () => {
    const state = createState();
    state.allIdentifiers.add('Foundation');

    analyzeMemberExpression(
      {
        object: { type: 'Identifier', name: 'Foundation' },
        property: { type: 'Identifier', name: 'Button' },
      },
      state,
    );

    expect(state.componentNames.has('Button')).toBe(true);
  });

  test('registers nothing when the namespace property has no name', () => {
    const state = createState();
    state.allIdentifiers.add('Foundation');

    analyzeMemberExpression(
      { object: { type: 'Identifier', name: 'Foundation' }, property: {} },
      state,
    );

    expect(state.componentNames.size).toBe(0);
  });

  test('ignores member access on an unknown object', () => {
    const state = createState();

    analyzeMemberExpression(
      {
        object: { type: 'Identifier', name: 'lodash' },
        property: { type: 'Identifier', name: 'map' },
      },
      state,
    );

    expect(state.componentNames.size).toBe(0);
  });
});
