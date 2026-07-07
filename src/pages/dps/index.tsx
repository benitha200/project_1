'use client'

import React, { useState, useEffect } from 'react';
import Scaffold from 'components/Scaffold';
import SubHeader from 'components/Subheader';
import EmptyState from 'components/EmptyState';

const DetailsProductionSchedulingPage = () => {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) return null;

    return (
        <Scaffold
            subHeader={
                <SubHeader
                    title="DETAILS PRODUCTION SCHEDULING"
                    actionsClassName="flex flex-row items-center gap-1"
                    style={{ paddingTop: 8 }}
                >
                    {null}
                </SubHeader>
            }
        >
            {/* <div className="flex-1 flex items-center justify-center p-8"> */}
                <EmptyState
                    className='flex-1 flex items-center justify-center p-8'
                    title="Details Production Scheduling"
                    description="DPS content will be available here in a future release."
                />
            {/* </div> */}
        </Scaffold>
    );
};

export default DetailsProductionSchedulingPage;
