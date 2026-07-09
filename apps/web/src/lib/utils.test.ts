import { describe, it, expect } from 'vitest';
import { cn, formatCurrency, getInitials, truncate } from './utils';

describe('cn', () => {
  it('merges class names', () => {
    expect(cn('a', 'b')).toBe('a b');
  });

  it('resolves conflicting tailwind classes (last wins)', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4');
  });

  it('drops falsy values', () => {
    expect(cn('a', false, undefined, null, 'b')).toBe('a b');
  });
});

describe('formatCurrency', () => {
  it('formats AED by default with no decimals', () => {
    const out = formatCurrency(1000);
    expect(out).toMatch(/1,000/);
    expect(out).toMatch(/AED/);
  });
});

describe('getInitials', () => {
  it('returns up to two uppercased initials', () => {
    expect(getInitials('Ahmed Al Mansouri')).toBe('AA');
    expect(getInitials('sarah')).toBe('S');
  });
});

describe('truncate', () => {
  it('leaves short strings untouched', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });
  it('truncates long strings with ellipsis', () => {
    expect(truncate('hello world', 5)).toBe('hello...');
  });
});
