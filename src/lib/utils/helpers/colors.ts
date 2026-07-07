export const graphColors = [
  '#004688',
  '#9DC3E7',
  '#04abd3',
  '#dc3545',
  '#ffc107',
  '#17a2b8',
  '#007bff',
  '#343a40',
  '#990099',
  '#8c7a99',
  '#483d8b',
  '#004730',
  '#344611',
  '#800000',
  '#008080',
  '#00E096',
  '#F69DAF',
  '#ff7f50',
  '#ff4500',
  '#BDBD00',
  '#34282c',
  '#4863a0',
  '#15317e',
  '#2418CD',
  '#82caff',
  '#b7ceec',
  '#566d7e',
  '#9EC200',
  '#9dc209',
  '#28a745',
  '#4158d0',
];

/**
 * Get coverage color based on coverage value and thresholds
 * @param coverage - The coverage value to evaluate
 * @param min - The minimum threshold (critical max). Values <= min will be red
 * @param max - The maximum threshold (healthy min exclusive). Values > max will be green, values between min and max will be yellow
 * @returns Color hex code: '#ef4444' (red) for <= min, '#fbbf24' (yellow) for min < value <= max, '#10b981' (green) for > max
 */
export const getCoverageColor = (coverage: number, min: number = 0.0, max: number = 2.0): string | undefined => {
  // FIRST: Check if coverage <= min - this is critical (red)
  if (coverage <= min) {
    return '#ef4444'; // Red
  } else if (coverage > min && coverage <= max) {
    return '#fbbf24'; // Yellow
  } else if (coverage > max) {
    return '#10b981'; // Green
  }
};
