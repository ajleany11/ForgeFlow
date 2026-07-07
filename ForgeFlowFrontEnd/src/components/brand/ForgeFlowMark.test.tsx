import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ForgeFlowMark } from './ForgeFlowMark';

describe('ForgeFlowMark', () => {
  it('uses the default accessible label, size, transparent background, and animation state', () => {
    render(<ForgeFlowMark />);

    const mark = screen.getByRole('img', { name: 'ForgeFlow logo mark' });
    expect(mark).toHaveClass('forgeflow-mark', 'forgeflow-mark--animated');
    expect(mark).toHaveStyle({ width: '128px', height: '128px' });
    expect(mark.querySelector('svg')).toHaveAttribute('viewBox', '0 0 128 128');
    expect(mark.querySelector('.forgeflow-mark__background')).toBeNull();
  });

  it('supports custom sizing and class names', () => {
    render(<ForgeFlowMark size={40} className="custom-brand-mark" />);

    const mark = screen.getByRole('img', { name: 'ForgeFlow logo mark' });
    expect(mark).toHaveClass('forgeflow-mark', 'custom-brand-mark');
    expect(mark).toHaveStyle({ width: '40px', height: '40px' });
  });

  it('can disable its background and animations', () => {
    render(<ForgeFlowMark animated={false} showBackground={false} />);

    const mark = screen.getByRole('img', { name: 'ForgeFlow logo mark' });
    expect(mark).not.toHaveClass('forgeflow-mark--animated');
    expect(mark.querySelector('.forgeflow-mark__background')).toBeNull();
    expect(mark.querySelector('.forgeflow-mark__flow')).not.toBeNull();
    expect(mark.querySelector('.forgeflow-mark__impact')).not.toBeNull();
    expect(mark.querySelector('.forgeflow-mark__sparks')).not.toBeNull();
    expect(mark.querySelector('.forgeflow-mark__anvil')).not.toBeNull();
    expect(mark.querySelector('.forgeflow-mark__hammer')).not.toBeNull();
    expect(mark.querySelector('.ff-water-body')).not.toBeNull();
    expect(mark.querySelectorAll('.ff-water-ribbon')).toHaveLength(2);
    expect(mark.querySelectorAll('.ff-water-highlight')).toHaveLength(2);
    expect(mark.querySelectorAll('.ff-water-droplet')).toHaveLength(5);
    expect(mark.querySelector('.ff-impact-burst')).not.toBeNull();
    expect(mark.querySelectorAll('.ff-spark')).toHaveLength(5);
  });

  it('can render its optional background', () => {
    render(<ForgeFlowMark showBackground />);

    const mark = screen.getByRole('img', { name: 'ForgeFlow logo mark' });
    expect(mark.querySelector('.forgeflow-mark__background')).not.toBeNull();
  });

  it('uses unique SVG definition identifiers for multiple instances', () => {
    render(
      <>
        <ForgeFlowMark />
        <ForgeFlowMark />
      </>,
    );

    const definitionIds = Array.from(document.querySelectorAll('defs [id]'), (element) => element.id);
    expect(new Set(definitionIds).size).toBe(definitionIds.length);
  });
});
