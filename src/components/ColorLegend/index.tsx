'use client'

import React from 'react';

interface ColorLegendProps {
  className?: string;
}

const ColorLegend = ({ className = '' }:ColorLegendProps) => {
  const legendItems = [
    { color: '#ef4444', label: 'Critical' },
    { color: '#fb923c', label: 'Low' },
    { color: '#10b981', label: 'Good' }
  ];

  return (
    <div
      className={`color-legend ${className} text-gray-700 dark:text-gray-200`}
      style={{ maxWidth: '300px' }}
    >
      <div className="legend-title font-medium">Color Legend for Days Coverage</div>
      <div className="legend-items">
        {legendItems.map((item, index) => (
          <div key={index} className="legend-item">
            <div
              className="legend-color"
              style={{ backgroundColor: item.color }}
            />
            <span className="legend-label">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ColorLegend;
