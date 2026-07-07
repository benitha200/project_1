import React from 'react';
import { Card } from 'antd';

const ServerDown = () => {
  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Card style={{ borderRadius: '20px', marginTop: '6rem' }}>
        <h1>Ongoing maintenance</h1>
        <p>
          We are having technical difficulties and working on fixing
          the issue.
        </p>
        <p>We are sorry for inconvenience.</p>
      </Card>
    </div>
  );
};

export default ServerDown;
