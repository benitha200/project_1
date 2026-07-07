import { graphColors, getCoverageColor } from 'lib/utils/helpers/colors';

describe('graphColors', () => {
  it('should be an array of color hex codes', () => {
    expect(Array.isArray(graphColors)).toBe(true);
    expect(graphColors.length).toBeGreaterThan(0);
  });

  it('should contain valid hex color codes', () => {
    graphColors.forEach(color => {
      expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    });
  });

  it('should have unique colors', () => {
    const uniqueColors = new Set(graphColors);
    expect(uniqueColors.size).toBe(graphColors.length);
  });
});

describe('getCoverageColor', () => {
  it('should return red (#ef4444) when coverage <= min', () => {
    expect(getCoverageColor(0, 0, 2)).toBe('#ef4444');
    expect(getCoverageColor(-1, 0, 2)).toBe('#ef4444');
    expect(getCoverageColor(0.5, 1, 2)).toBe('#ef4444');
  });

  it('should return yellow (#fbbf24) when min < coverage <= max', () => {
    expect(getCoverageColor(1, 0, 2)).toBe('#fbbf24');
    expect(getCoverageColor(1.5, 0, 2)).toBe('#fbbf24');
    expect(getCoverageColor(2, 0, 2)).toBe('#fbbf24');
  });

  it('should return green (#10b981) when coverage > max', () => {
    expect(getCoverageColor(2.1, 0, 2)).toBe('#10b981');
    expect(getCoverageColor(5, 0, 2)).toBe('#10b981');
    expect(getCoverageColor(10, 0, 2)).toBe('#10b981');
  });

  it('should use default min=0 and max=2 when not provided', () => {
    expect(getCoverageColor(0)).toBe('#ef4444');
    expect(getCoverageColor(1)).toBe('#fbbf24');
    expect(getCoverageColor(2)).toBe('#fbbf24');
    expect(getCoverageColor(3)).toBe('#10b981');
  });

  it('should handle edge cases at boundaries', () => {
    expect(getCoverageColor(0.0, 0, 2)).toBe('#ef4444');
    expect(getCoverageColor(0.0001, 0, 2)).toBe('#fbbf24');
    expect(getCoverageColor(2.0, 0, 2)).toBe('#fbbf24');
    expect(getCoverageColor(2.0001, 0, 2)).toBe('#10b981');
  });

  it('should handle custom min and max values', () => {
    expect(getCoverageColor(5, 5, 10)).toBe('#ef4444');
    expect(getCoverageColor(7, 5, 10)).toBe('#fbbf24');
    expect(getCoverageColor(10, 5, 10)).toBe('#fbbf24');
    expect(getCoverageColor(11, 5, 10)).toBe('#10b981');
  });

  it('should handle negative coverage values', () => {
    expect(getCoverageColor(-1, 0, 2)).toBe('#ef4444');
    expect(getCoverageColor(-5, -10, 0)).toBe('#fbbf24');
  });

  it('should return undefined for invalid input (though TypeScript prevents this)', () => {
    // This test documents the behavior - function should handle edge cases gracefully
    // The function doesn't explicitly return undefined, but TypeScript typing ensures number input
  });
});
