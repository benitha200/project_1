const isDev =
  typeof process !== 'undefined' &&
  process.env &&
  process.env.NODE_ENV !== 'production';

export const devLog = (...args: unknown[]) => {
  if (!isDev) return;
  // eslint-disable-next-line no-console
  console.log(...args);
};

export const devError = (...args: unknown[]) => {
  if (!isDev) return;
  // eslint-disable-next-line no-console
  console.error(...args);
};

