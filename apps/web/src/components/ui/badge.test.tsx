import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Badge } from './badge';

describe('Badge', () => {
  it('renders its children', () => {
    render(<Badge>Active</Badge>);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('applies the warning variant classes', () => {
    render(<Badge variant="warning">Pending</Badge>);
    const el = screen.getByText('Pending');
    expect(el.className).toContain('text-amber-500');
  });

  it('merges custom className', () => {
    render(<Badge className="custom-x">Tag</Badge>);
    expect(screen.getByText('Tag').className).toContain('custom-x');
  });
});
