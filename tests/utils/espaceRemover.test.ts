import { spaceRemover } from 'lib/utils/helpers/espaceRemover';

describe('spaceRemover', () => {
  it('should remove spaces from a string array', () => {
    const input = ['hello world'];
    const result = spaceRemover(input);
    expect(result).toBe('helloworld');
  });

  it('should handle strings with multiple spaces', () => {
    const input = ['hello   world   test'];
    const result = spaceRemover(input);
    expect(result).toBe('helloworldtest');
  });

  it('should handle strings with leading and trailing spaces', () => {
    const input = ['  hello world  '];
    const result = spaceRemover(input);
    expect(result).toBe('helloworld');
  });

  it('should handle strings with tabs and newlines', () => {
    const input = ['hello\tworld\ntest'];
    const result = spaceRemover(input);
    expect(result).toBe('helloworldtest');
  });

  it('should return empty string when input is undefined', () => {
    const result = spaceRemover(undefined);
    expect(result).toBe('');
  });

  it('should return empty string when input is empty array', () => {
    const result = spaceRemover([]);
    expect(result).toBe('');
  });

  it('should return empty string when first element is empty string', () => {
    const result = spaceRemover(['']);
    expect(result).toBe('');
  });

  it('should handle strings with only spaces', () => {
    const input = ['   '];
    const result = spaceRemover(input);
    expect(result).toBe('');
  });

  it('should preserve non-space characters', () => {
    const input = ['a1b2c3'];
    const result = spaceRemover(input);
    expect(result).toBe('a1b2c3');
  });

  it('should handle strings with special characters', () => {
    const input = ['hello!@#$%world'];
    const result = spaceRemover(input);
    expect(result).toBe('hello!@#$%world');
  });

  it('should only process first element of array', () => {
    const input = ['first string', 'second string'];
    const result = spaceRemover(input);
    expect(result).toBe('firststring');
  });
});
