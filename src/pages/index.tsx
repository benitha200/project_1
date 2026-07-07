'use client';

import { Spin } from 'antd';
import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useRecoilValue } from 'recoil';
import { AuthState } from 'lib/bloc/atoms';
import paths from 'lib/routes/paths';

const SplashPage = () => {
    const authState = useRecoilValue(AuthState);
    const router = useRouter();

    useEffect(() => {
        // Wait for auth check to complete
        if (!authState.loading) {
            if (authState.isAuthenticated) {
                // User is authenticated, redirect to analytics
                router.replace(paths.REPORT_ANALYTICS);
            } else {
                // User is not authenticated, redirect to login
                router.replace(paths.LOGIN);
            }
        }
    }, [authState.loading, authState.isAuthenticated, router]);

    // Show loading spinner while checking authentication
    return (
        <section className="h-screen flex flex-row items-center justify-center ant-layout">
            <div className="text-center">
                <Spin 
                    size="small" 
                    style={{ 
                        display: 'inline-block',
                        width: '24px',
                        height: '24px',
                    }}
                />
            </div>
        </section>
    );
};

export default SplashPage;
