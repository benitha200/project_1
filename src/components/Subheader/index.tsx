'use client';

import React, { ReactNode } from 'react';

interface Props {
  children: ReactNode | ReactNode[];
  title?: string | ReactNode;
  className?: string;
  actionsClassName?: string;
  style?: React.CSSProperties;
}

const SubHeader = ({
  children,
  title,
  className = '',
  actionsClassName = '',
  style,
}: Props) => {
  return (
    <div className={`subheader ${className}`}>
      {title && (
        <span className="text-md font-bold" style={{ marginTop: 4 }}>
          {title}
        </span>
      )}
      <div className={`subheader-actions ${actionsClassName}`} style={style}>
        {children}
      </div>
    </div>
  );
};

export default SubHeader;

